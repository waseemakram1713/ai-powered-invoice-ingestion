const cds = require('@sap/cds');
const { extractFromPdf } = require('./lib/ai-extractor');
const { postSalesOrder } = require('./lib/s4-client');
const { pollMailbox } = require('./lib/mail-poller');

module.exports = cds.service.impl(async function () {
  const { Invoices, InvoiceItems } = this.entities;
  const LOG = cds.log('ingestion-service');

  /**
   * Handler for ingestInvoice action
   * Parses the JSON payload from AI extraction and creates a new invoice
   */
  this.on('ingestInvoice', async (req) => {
    LOG.info('Ingesting new invoice from payload');

    try {
      const data = JSON.parse(req.data.payload);

      // Validate required fields
      if (!data.invoiceNumber) {
        return req.error(400, 'Invoice number is required');
      }

      // Prepare invoice entry — pre-generate ID so we don't rely on INSERT result shape
      const invoiceEntry = {
        ID: cds.utils.uuid(),
        invoiceNumber: data.invoiceNumber,
        vendorName: data.vendorName,
        vendorTaxId: data.vendorTaxId,
        invoiceDate: data.invoiceDate,
        currency: data.currency || 'USD',
        totalAmount: data.totalAmount,
        pdfFileName: data.pdfFileName,
        rawPayload: req.data.payload,
        status_code: 'RECEIVED',
        postEnabled: true
      };

      // Insert invoice directly into DB entity (bypasses draft routing, keeps it active)
      const InvDB = cds.entities['inv.Invoices'];
      await INSERT.into(InvDB).entries(invoiceEntry);
      const invoiceId = invoiceEntry.ID;

      // Insert line items directly into the DB entity (bypasses draft routing)
      if (data.items && Array.isArray(data.items)) {
        const InvItemsDB = cds.entities['inv.InvoiceItems'];
        const itemEntries = data.items.map((item, index) => ({
          ID: cds.utils.uuid(),
          parent_ID: invoiceId,
          lineNumber: item.lineNumber || (index + 1) * 10,
          description: item.description,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          netAmount: item.netAmount || (item.quantity * item.unitPrice)
        }));
        await INSERT.into(InvItemsDB).entries(itemEntries);
      }

      LOG.info(`Invoice ${data.invoiceNumber} ingested with ID ${invoiceId}`);

      // Return the created invoice
      return SELECT.one.from(Invoices).where({ ID: invoiceId });

    } catch (err) {
      LOG.error('Failed to ingest invoice:', err);
      return req.error(500, `Failed to ingest invoice: ${err.message}`);
    }
  });

  /**
   * Handler for postToS4 bound action
   * Posts the invoice to S/4HANA Sales Order API
   */
  this.on('postToS4', async (req) => {
    const invoice = req.params[0];

    // Reject calls on draft instances
    if (invoice.IsActiveEntity !== true) {
      return req.error(400, 'Save the invoice before posting to S/4HANA.');
    }

    const invoiceId = invoice.ID;
    LOG.info(`Posting invoice ${invoiceId} to S/4HANA`);

    // Update status to INPROCESS — disable button while processing
    await UPDATE(Invoices).set({ status_code: 'INPROCESS', postEnabled: false }).where({ ID: invoiceId });

    try {
      // Query the underlying DB tables directly — IsActiveEntity is virtual and
      // cannot be used in WHERE clauses at the HANA SQL level
      const InvDB = cds.entities['inv.Invoices'];
      const InvItemsDB = cds.entities['inv.InvoiceItems'];

      const inv = await SELECT.one.from(InvDB).where({ ID: invoiceId });
      if (!inv) {
        await UPDATE(Invoices).set({ status_code: 'FAILED', postEnabled: true }).where({ ID: invoiceId });
        return req.error(404, `Invoice ${invoiceId} not found`);
      }
      inv.items = await SELECT.from(InvItemsDB).where({ parent_ID: invoiceId });

      // Post to S/4HANA
      const result = await postSalesOrder(inv);

      LOG.info(`Invoice ${invoiceId} posted successfully, S/4 Order: ${result.SalesOrder}`);

      // Update status to POSTED with S/4 response
      await UPDATE(Invoices).set({
        status_code: 'POSTED',
        postEnabled: false,
        s4SalesOrderId: result.SalesOrder,
        s4ResponseLog: JSON.stringify(result)
      }).where({ ID: invoiceId });

      return SELECT.one.from(InvDB).where({ ID: invoiceId });

    } catch (err) {
      LOG.error(`Failed to post invoice ${invoiceId} to S/4 — ${err.message}`, err);

      // Update status to FAILED with full error details
      await UPDATE(Invoices).set({
        status_code: 'FAILED',
        postEnabled: true,
        s4ResponseLog: JSON.stringify({
          error: err.message,
          statusCode: err.statusCode || err.status || err.code,
          timestamp: new Date().toISOString()
        })
      }).where({ ID: invoiceId });

      return req.error(500, `S/4HANA posting failed: ${err.message}`);
    }
  });

  /**
   * Handler for pullFromMailbox action
   * Polls the configured IMAP mailbox for new invoice emails
   */
  this.on('pullFromMailbox', async (req) => {
    LOG.info('Starting mailbox polling');

    try {
      const count = await pollMailbox(this);
      const message = count > 0
        ? `Successfully pulled ${count} new invoice(s) from mailbox`
        : 'Mailbox checked — no new invoice emails found';
      LOG.info(message);
      req.notify(200, message);
      return message;
    } catch (err) {
      LOG.error('Mailbox polling failed:', err);
      return req.error(500, `Mailbox polling failed: ${err.message}`);
    }
  });
});
