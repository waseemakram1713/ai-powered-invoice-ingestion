/**
 * Mail Poller - IMAP Email Polling for Invoice Ingestion
 *
 * Connects to an IMAP mailbox via BTP Mail Destination to fetch
 * unread emails with PDF invoice attachments.
 */

const cds = require('@sap/cds');
const LOG = cds.log('mail-poller');

// Lazy-load dependencies to avoid issues during testing
let ImapFlow, simpleParser;

/**
 * Initialize IMAP dependencies
 */
function initDependencies() {
  if (!ImapFlow) {
    const imapflow = require('imapflow');
    ImapFlow = imapflow.ImapFlow;
  }
  if (!simpleParser) {
    const mailparser = require('mailparser');
    simpleParser = mailparser.simpleParser;
  }
}

/**
 * Poll the configured mailbox for new invoice emails
 * @param {Object} service - The CDS service instance
 * @returns {number} Number of invoices processed
 */
async function pollMailbox(service) {
  initDependencies();

  LOG.info('Starting mailbox poll');

  // Resolve mail configuration
  const config = await resolveMailConfig();

  if (!config) {
    throw new Error('No mail configuration available');
  }

  LOG.info(`Connecting to IMAP: ${config.host}:${config.port}`);

  // Create IMAP client
  const client = new ImapFlow({
    host: config.host,
    port: config.port,
    secure: config.tls,
    auth: {
      user: config.user,
      pass: config.password
    },
    logger: false
  });

  let processedCount = 0;

  try {
    await client.connect();
    LOG.info('Connected to IMAP server');

    // Open the inbox
    const mailbox = await client.getMailboxLock(config.folder);

    try {
      // Search for unread messages received in the last 7 days, max 20
      const since = new Date();
      since.setDate(since.getDate() - 7);
      const allMessages = await client.search({ seen: false, since });
      const messages = allMessages.slice(-20); // newest 20 only
      LOG.info(`Found ${allMessages.length} unread message(s), processing last ${messages.length}`);

      for (const uid of messages) {
        try {
          processedCount += await processMessage(client, uid, service);
        } catch (err) {
          LOG.error(`Failed to process message ${uid}:`, err);
        }
      }

    } finally {
      mailbox.release();
    }

    await client.logout();
    LOG.info(`Mail poll complete - processed ${processedCount} invoice(s)`);

  } catch (err) {
    LOG.error('IMAP connection error:', err);
    throw new Error(`Mail connection failed: ${err.message}`);
  }

  return processedCount;
}

/**
 * Process a single email message
 * @param {Object} client - IMAP client
 * @param {number} uid - Message UID
 * @param {Object} service - CDS service instance
 * @returns {number} 1 if invoice processed, 0 otherwise
 */
async function processMessage(client, uid, service) {
  LOG.info(`Processing message UID: ${uid}`);

  // Fetch message content
  const message = await client.fetchOne(uid, {
    source: true,
    envelope: true
  });

  // Parse the email
  const parsed = await simpleParser(message.source);

  LOG.info(`Email from: ${parsed.from?.text}, Subject: ${parsed.subject}`);

  // Look for PDF attachments
  const pdfAttachments = (parsed.attachments || []).filter(
    att => att.contentType === 'application/pdf' ||
           att.filename?.toLowerCase().endsWith('.pdf')
  );

  if (pdfAttachments.length === 0) {
    LOG.info('No PDF attachments found - skipping');
    // Mark as seen anyway to avoid reprocessing
    await client.messageFlagsAdd(uid, ['\\Seen']);
    return 0;
  }

  // Process the first PDF attachment
  const pdfAttachment = pdfAttachments[0];
  LOG.info(`Found PDF attachment: ${pdfAttachment.filename}`);

  // Extract invoice data using AI extractor
  const { extractFromPdf, parseEmailBody } = require('./ai-extractor');

  const invoiceData = await extractFromPdf(
    pdfAttachment.content,
    pdfAttachment.filename
  );

  // Merge any metadata from email body
  const emailMetadata = parseEmailBody(parsed.text || '');
  Object.assign(invoiceData, emailMetadata);

  // Ingest the invoice via the service
  await service.send({
    event: 'ingestInvoice',
    data: {
      payload: JSON.stringify(invoiceData)
    }
  });

  // Mark message as read
  await client.messageFlagsAdd(uid, ['\\Seen']);

  LOG.info(`Invoice ${invoiceData.invoiceNumber} ingested from email`);
  return 1;
}

/**
 * Resolve mail configuration from env variables or BTP destination.
 * LOCAL_IMAP_HOST always takes priority so cf set-env can override the destination.
 */
async function resolveMailConfig() {
  // Env vars take priority — works both locally and on BTP via cf set-env
  const envConfig = resolveFromEnv();
  if (envConfig) {
    LOG.info('Using LOCAL_IMAP_* env vars for mail config');
    return envConfig;
  }

  // BTP Destination service
  if (process.env.VCAP_SERVICES) {
    return await resolveFromDestination();
  }

  throw new Error(
    'No mail config found. Either create an INVOICE_MAILBOX destination in BTP cockpit, ' +
    'or set LOCAL_IMAP_HOST / LOCAL_IMAP_USER / LOCAL_IMAP_PASS env vars via cf set-env.'
  );
}

/**
 * Resolve mail config from BTP Destination service.
 * Throws (does NOT return null) so the caller can surface the real error.
 */
async function resolveFromDestination() {
  const { getDestination } = require('@sap-cloud-sdk/connectivity');

  LOG.info('Looking up INVOICE_MAILBOX in BTP Destination service...');

  let dest;
  try {
    dest = await getDestination({ destinationName: 'INVOICE_MAILBOX' });
  } catch (err) {
    throw new Error(`Destination lookup failed: ${err.message}`);
  }

  if (!dest) {
    throw new Error(
      'Destination "INVOICE_MAILBOX" not found. ' +
      'Create it in BTP cockpit > Connectivity > Destinations, or ' +
      'set LOCAL_IMAP_HOST / LOCAL_IMAP_USER / LOCAL_IMAP_PASS via cf set-env.'
    );
  }

  // SDK v2/v3 puts additional properties in different shapes
  const props =
    dest.originalProperties?.destinationConfiguration ||
    dest.originalProperties ||
    dest.properties ||
    {};

  LOG.info(`Destination found. Available property keys: ${Object.keys(props).join(', ')}`);

  const host = props['mail.imap.host'];
  if (!host) {
    throw new Error(
      `Destination "INVOICE_MAILBOX" is missing the "mail.imap.host" additional property. ` +
      `Found keys: ${Object.keys(props).join(', ')}`
    );
  }

  return {
    host,
    port: parseInt(props['mail.imap.port'] || '993', 10),
    tls: props['mail.imap.tls'] !== 'false',
    user: props['mail.imap.user'],
    password: props['mail.imap.password'],
    folder: props['mail.imap.folder'] || 'INBOX'
  };
}

/**
 * Resolve mail config from local environment variables
 * @returns {Object|null} Configuration or null
 */
function resolveFromEnv() {
  const host = process.env.LOCAL_IMAP_HOST;

  if (!host) {
    LOG.info('No local IMAP configuration found');
    return null;
  }

  return {
    host,
    port: parseInt(process.env.LOCAL_IMAP_PORT || '993', 10),
    tls: process.env.LOCAL_IMAP_TLS !== 'false',
    user: process.env.LOCAL_IMAP_USER,
    password: process.env.LOCAL_IMAP_PASS,
    folder: process.env.LOCAL_IMAP_FOLDER || 'INBOX'
  };
}

module.exports = {
  pollMailbox,
  resolveMailConfig,
  processMessage
};
