using { inv } from '../db/schema';

service IngestionService @(path: '/odata/v4/ingestion') {

  // Invoices with draft support + bound action defined inside the actions block
  @odata.draft.enabled
  entity Invoices as projection on inv.Invoices actions {

    @(
      Common.SideEffects: {
        TargetProperties: ['in/status_code', 'in/s4SalesOrderId', 'in/s4ResponseLog', 'in/postEnabled']
      },
      Core.OperationAvailable: { $Path: 'in/postEnabled' }
    )
    action postToS4() returns Invoices;
  };

  entity InvoiceItems as projection on inv.InvoiceItems;

  @readonly
  entity InvoiceStatus as projection on inv.InvoiceStatus;

  action ingestInvoice(payload: LargeString) returns Invoices;

  @Common.SideEffects: { TargetEntities: ['/IngestionService/Invoices'] }
  action pullFromMailbox() returns String;
}
