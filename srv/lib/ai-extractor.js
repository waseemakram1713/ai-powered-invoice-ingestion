'use strict';

const cds = require('@sap/cds');
const LOG = cds.log('ai-extractor');

// ── DIEx helpers ──────────────────────────────────────────────────────────────

function getDoxCredentials() {
  const vcap = process.env.VCAP_SERVICES;
  if (!vcap) return null;
  const services = JSON.parse(vcap);
  const instances = services['document-information-extraction'] || services['document-information-extraction-trial'];
  if (!instances || instances.length === 0) return null;
  return instances[0].credentials;
}

async function getAccessToken(uaa) {
  const basic = Buffer.from(`${uaa.clientid}:${uaa.clientsecret}`).toString('base64');
  const res = await fetch(`${uaa.url}/oauth/token`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'Authorization': `Basic ${basic}`
    },
    body: 'grant_type=client_credentials'
  });
  if (!res.ok) throw new Error(`DIEx token request failed: ${res.status} ${res.statusText}`);
  return (await res.json()).access_token;
}

// ── Main export ───────────────────────────────────────────────────────────────

async function extractFromPdf(pdfContent, fileName) {
  const credentials = getDoxCredentials();

  if (!credentials) {
    LOG.warn('DIEx service not bound — using mock data');
    return generateMockInvoiceData(fileName);
  }

  LOG.info(`Extracting ${fileName} via SAP Document Information Extraction`);

  const token = await getAccessToken(credentials.uaa);
  // credentials.url is the host; credentials.resturl is the API path (e.g. /document-information-extraction/v1/)
  const baseUrl = (credentials.url + (credentials.resturl || '/document-information-extraction/v1/')).replace(/\/+$/, '');

  // ── Submit extraction job ─────────────────────────────────────────────────
  const form = new FormData();
  form.append('file', new Blob([pdfContent], { type: 'application/pdf' }), fileName);
  form.append('options', JSON.stringify({
    extraction: {
      headerFields: [
        'documentNumber', 'taxId', 'purchaseOrderNumber',
        'grossAmount', 'currencyCode', 'senderName', 'documentDate'
      ],
      lineItemFields: ['description', 'quantity', 'unitPrice', 'netAmount']
    },
    documentType: 'invoice',
    clientId: 'default'
  }));

  const jobRes = await fetch(`${baseUrl}/document/jobs`, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${token}` },
    body: form
  });
  if (!jobRes.ok) {
    const errBody = await jobRes.text().catch(() => '');
    throw new Error(`DIEx job creation failed: ${jobRes.status} ${jobRes.statusText} — ${errBody}`);
  }
  const { id: jobId } = await jobRes.json();
  LOG.info(`DIEx job created: ${jobId}`);

  // ── Poll until DONE (max 60 s) ────────────────────────────────────────────
  let extraction;
  for (let i = 0; i < 30; i++) {
    await new Promise(r => setTimeout(r, 2000));
    const statusRes = await fetch(`${baseUrl}/document/jobs/${jobId}`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    const job = await statusRes.json();
    LOG.info(`DIEx job ${jobId} status: ${job.status}`);
    if (job.status === 'DONE') { extraction = job.extraction; break; }
    if (job.status === 'FAILED') throw new Error(`DIEx extraction failed for ${fileName}`);
  }
  if (!extraction) throw new Error(`DIEx job timed out for ${fileName}`);

  // Clean up asynchronously — don't block the response
  fetch(`${baseUrl}/document/jobs/${jobId}`, {
    method: 'DELETE',
    headers: { 'Authorization': `Bearer ${token}` }
  }).catch(() => {});

  return parseExtractionResult(extraction, fileName);
}

// ── Result parser ─────────────────────────────────────────────────────────────

function parseExtractionResult(extraction, fileName) {
  const getField = (fields, name) => {
    const f = (fields || []).find(f => f.name === name);
    return f ? f.value : null;
  };

  const headers = extraction.headerFields || [];

  // lineItemFields is an array-of-arrays: each inner array is one line item
  let items = (extraction.lineItemFields || []).map((lineFields, index) => ({
    lineNumber: (index + 1) * 10,
    description: getField(lineFields, 'description') || `Item ${index + 1}`,
    quantity:    parseFloat(getField(lineFields, 'quantity')  || '1'),
    unitPrice:   parseFloat(getField(lineFields, 'unitPrice') || '0'),
    netAmount:   parseFloat(getField(lineFields, 'netAmount') || '0')
  }));

  // Fallback: if DIEx couldn't extract line items, create one summary item from the invoice total
  if (items.length === 0) {
    const total = parseFloat(getField(headers, 'grossAmount') || '0');
    items = [{
      lineNumber: 10,
      description: 'Goods / Services',
      quantity: 1,
      unitPrice: total,
      netAmount: total
    }];
  }

  return {
    invoiceNumber:       getField(headers, 'documentNumber')      || `INV-${Date.now()}`,
    vendorName:          getField(headers, 'senderName')          || 'Unknown Vendor',
    vendorTaxId:         getField(headers, 'taxId')               || '',
    purchaseOrderNumber: getField(headers, 'purchaseOrderNumber') || '',
    invoiceDate:         getField(headers, 'documentDate')        || new Date().toISOString().split('T')[0],
    currency:            getField(headers, 'currencyCode')        || 'USD',
    totalAmount:         parseFloat(getField(headers, 'grossAmount') || '0'),
    pdfFileName: fileName,
    items
  };
}

// ── Mock fallback (used when DIEx not bound) ──────────────────────────────────

function generateMockInvoiceData(fileName) {
  const vendors = [
    { name: 'Acme Industrial Supplies',    taxId: 'US-12345678' },
    { name: 'TechParts Deutschland GmbH',  taxId: 'DE-98765432' },
    { name: 'Global Components Ltd',       taxId: 'GB-55544433' },
    { name: 'Pacific Manufacturing Co',    taxId: 'JP-11122233' },
    { name: 'Nordic Electronics AB',       taxId: 'SE-44455566' }
  ];
  const currencies = ['USD', 'EUR', 'GBP'];
  const products = [
    { desc: 'Industrial Pump Assembly',      price: 1250.00 },
    { desc: 'Electronic Control Unit',       price: 485.50  },
    { desc: 'Stainless Steel Fittings (Set)',price: 125.00  },
    { desc: 'Hydraulic Hose 10m',            price: 89.99   },
    { desc: 'Sensor Module Type-A',          price: 299.00  },
    { desc: 'Service & Installation',        price: 350.00  }
  ];

  const hash = fileName.split('').reduce((a, b) => ((a << 5) - a) + b.charCodeAt(0), 0);
  const vendor = vendors[Math.abs(hash) % vendors.length];
  const currency = currencies[Math.abs(hash) % currencies.length];
  const invoiceNumber = `INV-${new Date().getFullYear()}-${String(Math.abs(hash) % 10000).padStart(4, '0')}`;

  const numItems = (Math.abs(hash) % 3) + 1;
  let totalAmount = 0;
  const items = [];
  for (let i = 0; i < numItems; i++) {
    const product = products[(Math.abs(hash) + i) % products.length];
    const quantity = ((Math.abs(hash) + i) % 10) + 1;
    const netAmount = quantity * product.price;
    totalAmount += netAmount;
    items.push({ lineNumber: (i + 1) * 10, description: product.desc, quantity, unitPrice: product.price, netAmount });
  }

  return { invoiceNumber, vendorName: vendor.name, vendorTaxId: vendor.taxId,
           invoiceDate: new Date().toISOString().split('T')[0], currency,
           totalAmount: Math.round(totalAmount * 100) / 100, pdfFileName: fileName, items };
}

function parseEmailBody(emailBody) {
  const metadata = {};
  const poMatch = emailBody.match(/PO[#:\s]*([\w-]+)/i);
  if (poMatch) metadata.purchaseOrderNumber = poMatch[1];
  const termsMatch = emailBody.match(/net\s*(\d+)/i);
  if (termsMatch) metadata.paymentTerms = `Net ${termsMatch[1]}`;
  return metadata;
}

module.exports = { extractFromPdf, generateMockInvoiceData, parseEmailBody };
