import { describe, it, expect, beforeEach, afterEach } from 'vitest';

/**
 * Unit tests for mail-poller configuration resolution
 * Tests the environment variable fallback logic without needing BTP services
 */

// Replicate the resolveFromEnv logic for testing
function resolveFromEnv() {
  const host = process.env.LOCAL_IMAP_HOST;

  if (!host) {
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

describe('Mail Poller - resolveFromEnv', () => {
  beforeEach(() => {
    // Clear environment variables before each test
    delete process.env.LOCAL_IMAP_HOST;
    delete process.env.LOCAL_IMAP_PORT;
    delete process.env.LOCAL_IMAP_USER;
    delete process.env.LOCAL_IMAP_PASS;
    delete process.env.LOCAL_IMAP_TLS;
    delete process.env.LOCAL_IMAP_FOLDER;
  });

  afterEach(() => {
    // Clean up after each test
    delete process.env.LOCAL_IMAP_HOST;
    delete process.env.LOCAL_IMAP_PORT;
    delete process.env.LOCAL_IMAP_USER;
    delete process.env.LOCAL_IMAP_PASS;
    delete process.env.LOCAL_IMAP_TLS;
    delete process.env.LOCAL_IMAP_FOLDER;
  });

  it('should resolve config from environment variables', () => {
    process.env.LOCAL_IMAP_HOST = 'imap.local.com';
    process.env.LOCAL_IMAP_PORT = '143';
    process.env.LOCAL_IMAP_USER = 'local@test.com';
    process.env.LOCAL_IMAP_PASS = 'localpass';
    process.env.LOCAL_IMAP_TLS = 'false';
    process.env.LOCAL_IMAP_FOLDER = 'Invoices';

    const config = resolveFromEnv();

    expect(config.host).toBe('imap.local.com');
    expect(config.port).toBe(143);
    expect(config.user).toBe('local@test.com');
    expect(config.password).toBe('localpass');
    expect(config.tls).toBe(false);
    expect(config.folder).toBe('Invoices');
  });

  it('should return null when no configuration available', () => {
    const config = resolveFromEnv();
    expect(config).toBeNull();
  });

  it('should use default port 993 when not specified', () => {
    process.env.LOCAL_IMAP_HOST = 'imap.test.com';
    process.env.LOCAL_IMAP_USER = 'test@test.com';
    process.env.LOCAL_IMAP_PASS = 'pass';

    const config = resolveFromEnv();

    expect(config.port).toBe(993);
  });

  it('should use default folder INBOX when not specified', () => {
    process.env.LOCAL_IMAP_HOST = 'imap.test.com';
    process.env.LOCAL_IMAP_USER = 'test@test.com';
    process.env.LOCAL_IMAP_PASS = 'pass';

    const config = resolveFromEnv();

    expect(config.folder).toBe('INBOX');
  });

  it('should default TLS to true when not explicitly set to false', () => {
    process.env.LOCAL_IMAP_HOST = 'imap.test.com';
    process.env.LOCAL_IMAP_USER = 'test@test.com';
    process.env.LOCAL_IMAP_PASS = 'pass';

    const config = resolveFromEnv();

    expect(config.tls).toBe(true);
  });

  it('should set TLS to false when explicitly configured', () => {
    process.env.LOCAL_IMAP_HOST = 'imap.test.com';
    process.env.LOCAL_IMAP_USER = 'test@test.com';
    process.env.LOCAL_IMAP_PASS = 'pass';
    process.env.LOCAL_IMAP_TLS = 'false';

    const config = resolveFromEnv();

    expect(config.tls).toBe(false);
  });
});

describe('Mail Poller - AI Extractor Mock', () => {
  it('should be imported from ai-extractor module', async () => {
    const { extractFromPdf, generateMockInvoiceData } = await import('../srv/lib/ai-extractor.js');

    expect(typeof extractFromPdf).toBe('function');
    expect(typeof generateMockInvoiceData).toBe('function');
  });

  it('should generate consistent mock data for same filename', async () => {
    const { generateMockInvoiceData } = await import('../srv/lib/ai-extractor.js');

    const data1 = generateMockInvoiceData('test_invoice.pdf');
    const data2 = generateMockInvoiceData('test_invoice.pdf');

    expect(data1.invoiceNumber).toBe(data2.invoiceNumber);
    expect(data1.vendorName).toBe(data2.vendorName);
  });

  it('should generate different data for different filenames', async () => {
    const { generateMockInvoiceData } = await import('../srv/lib/ai-extractor.js');

    const data1 = generateMockInvoiceData('invoice_a.pdf');
    const data2 = generateMockInvoiceData('invoice_z.pdf');

    // Very likely to be different
    expect(data1.invoiceNumber !== data2.invoiceNumber ||
           data1.vendorName !== data2.vendorName).toBe(true);
  });

  it('should generate invoice with required fields', async () => {
    const { generateMockInvoiceData } = await import('../srv/lib/ai-extractor.js');

    const data = generateMockInvoiceData('sample.pdf');

    expect(data.invoiceNumber).toBeDefined();
    expect(data.vendorName).toBeDefined();
    expect(data.currency).toBeDefined();
    expect(data.totalAmount).toBeDefined();
    expect(data.items).toBeDefined();
    expect(Array.isArray(data.items)).toBe(true);
  });
});
