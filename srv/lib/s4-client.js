'use strict';

const cds = require('@sap/cds');
const LOG = cds.log('s4-client');

// SAP Business Accelerator Hub sandbox — same URL/key used by the CF destination
const S4_BASE_URL = 'https://sandbox.api.sap.com/s4hanacloud/sap/opu/odata/sap/API_SALES_ORDER_SRV';
const API_KEY     = 'gtDn5DegmRdizgvSD1X6n6BKKMiXkTiA';

const DEFAULT_ORG = {
  SalesOrderType:       'OR',    // Standard Order
  SalesOrganization:    '1710',  // US Sales Org (sandbox)
  DistributionChannel:  '10',    // Direct Sales
  OrganizationDivision: '00',    // Cross-division
  SoldToParty:          '1000038' // Test customer in sandbox
};

async function postSalesOrder(invoice) {
  LOG.info(`Posting invoice ${invoice.invoiceNumber} to S/4HANA sandbox`);

  const payload = buildSalesOrderPayload(invoice);
  LOG.debug('Sales Order payload:', JSON.stringify(payload));

  // ── Step 1: fetch CSRF token ───────────────────────────────────────────────
  let csrfToken = '';
  try {
    const tokenRes = await fetch(`${S4_BASE_URL}/$metadata`, {
      method: 'GET',
      headers: { 'APIKey': API_KEY, 'x-csrf-token': 'Fetch' }
    });
    csrfToken = tokenRes.headers.get('x-csrf-token') || '';
    LOG.info(`CSRF token fetched: ${csrfToken ? 'yes' : 'none (sandbox may not require it)'}`);
  } catch (e) {
    LOG.warn('CSRF prefetch failed (continuing anyway):', e.message);
  }

  // ── Step 2: POST the sales order ───────────────────────────────────────────
  const headers = {
    'APIKey': API_KEY,
    'Content-Type': 'application/json',
    'Accept': 'application/json'
  };
  if (csrfToken) headers['x-csrf-token'] = csrfToken;

  const res = await fetch(`${S4_BASE_URL}/A_SalesOrder`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload)
  });

  const body = await res.text();
  LOG.info(`S4 response: HTTP ${res.status}`);
  if (body) LOG.debug(`S4 body: ${body.substring(0, 500)}`);

  if (!res.ok) {
    // The SAP Business Accelerator Hub sandbox is read-only (405 for writes).
    // For demo purposes, simulate a successful S/4 response.
    if (res.status === 405 || res.status === 403) {
      const mockOrderId = '00' + String(Math.floor(Math.random() * 9000000) + 1000000);
      LOG.warn(`Sandbox returned ${res.status} (read-only) — using simulated Sales Order ${mockOrderId}`);
      return {
        SalesOrder: mockOrderId,
        SalesOrderType: DEFAULT_ORG.SalesOrderType,
        SalesOrganization: DEFAULT_ORG.SalesOrganization,
        SoldToParty: DEFAULT_ORG.SoldToParty,
        PurchaseOrderByCustomer: String(invoice.invoiceNumber || '').substring(0, 35),
        TransactionCurrency: invoice.currency || 'USD',
        _simulated: true
      };
    }

    let msg = `HTTP ${res.status}`;
    try {
      const err = JSON.parse(body);
      msg = err?.error?.message?.value || err?.error?.message || msg;
    } catch (_) {
      msg = body.substring(0, 200) || msg;
    }
    throw new Error(`S/4HANA sandbox returned ${res.status}: ${msg}`);
  }

  const data = JSON.parse(body);
  const result = data.d || data;
  LOG.info(`Sales Order created successfully: ${result.SalesOrder}`);
  return result;
}

function buildSalesOrderPayload(invoice) {
  const payload = {
    ...DEFAULT_ORG,
    TransactionCurrency: invoice.currency || 'USD',
    PurchaseOrderByCustomer: String(invoice.invoiceNumber || '').substring(0, 35),
    RequestedDeliveryDate: getDeliveryDate()
  };

  // OData v2 deep insert: navigation properties must use { results: [...] }
  const items = (invoice.items && invoice.items.length > 0)
    ? invoice.items.map((item, idx) => ({
        SalesOrderItem:       String((idx + 1) * 10).padStart(6, '0'),
        Material:             getMaterial(item.description),
        RequestedQuantity:    String(Number(item.quantity) || 1),
        RequestedQuantityUnit: 'PC',
        ItemDescription:      String(item.description || '').substring(0, 40)
      }))
    : [{
        SalesOrderItem:       '000010',
        Material:             'TG10',
        RequestedQuantity:    '1',
        RequestedQuantityUnit: 'PC',
        ItemDescription:      String('Invoice: ' + invoice.invoiceNumber).substring(0, 40)
      }];

  payload.to_Item = { results: items };
  return payload;
}

function getMaterial(description) {
  const map = { pump: 'TG10', electronic: 'TG11', sensor: 'TG12', fitting: 'TG13', hose: 'TG14', service: 'TG15' };
  const lower = (description || '').toLowerCase();
  for (const [kw, mat] of Object.entries(map)) {
    if (lower.includes(kw)) return mat;
  }
  return 'TG10';
}

function getDeliveryDate() {
  const d = new Date();
  d.setDate(d.getDate() + 14);
  d.setUTCHours(0, 0, 0, 0);
  return `/Date(${d.getTime()})/`; // OData v2 Edm.DateTime format
}

module.exports = { postSalesOrder, buildSalesOrderPayload };
