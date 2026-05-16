namespace inv;

using { cuid, managed, sap.common.CodeList } from '@sap/cds/common';

/**
 * Invoice entity - stores ingested invoices from email/AI extraction
 */
entity Invoices : cuid, managed {
  invoiceNumber   : String(40)    @title: 'Invoice Number';
  vendorName      : String(120)   @title: 'Vendor';
  vendorTaxId     : String(40)    @title: 'Vendor Tax ID';
  invoiceDate     : Date          @title: 'Invoice Date';
  currency        : String(3)     @title: 'Currency';
  totalAmount     : Decimal(15,2) @title: 'Total';
  pdfFileName     : String(255)   @title: 'PDF File Name';
  rawPayload      : LargeString   @title: 'Raw AI Payload';  // The original AI JSON
  s4SalesOrderId  : String(20)    @title: 'S/4 Sales Order';
  s4ResponseLog   : LargeString   @title: 'S/4 Response Log';
  status          : Association to InvoiceStatus default 'RECEIVED';
  postEnabled     : Boolean default true;   // stored so Fiori Elements always has it in $select
  items           : Composition of many InvoiceItems on items.parent = $self;
}

/**
 * Invoice line items
 */
entity InvoiceItems : cuid {
  parent       : Association to Invoices;
  lineNumber   : Integer       @title: 'Line #';
  description  : String(200)   @title: 'Description';
  quantity     : Decimal(13,3) @title: 'Quantity';
  unitPrice    : Decimal(15,2) @title: 'Unit Price';
  netAmount    : Decimal(15,2) @title: 'Net Amount';
}

/**
 * Invoice status code list with criticality for Fiori Elements coloring
 * criticality: 1=red (negative), 2=yellow (critical), 3=green (positive), 5=blue (information)
 */
entity InvoiceStatus : CodeList {
  key code        : String(20);
  criticality : Integer @title: 'Criticality';
}
