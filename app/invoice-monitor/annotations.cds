using IngestionService as service from '../../srv/ingestion-service';

/**
 * Invoice Status Annotations
 * Configure text display and criticality coloring
 */
annotate service.InvoiceStatus with {
  code @Common.Text: name @Common.TextArrangement: #TextOnly;
};

/**
 * Invoice Entity Annotations
 * Full Fiori Elements List Report + Object Page configuration
 */
annotate service.Invoices with @(
  // Header Information for Object Page
  UI.HeaderInfo: {
    TypeName: 'Invoice',
    TypeNamePlural: 'Invoices',
    Title: { Value: invoiceNumber },
    Description: { Value: vendorName }
  },

  // Filter Bar Selection Fields
  UI.SelectionFields: [
    status_code,
    vendorName,
    invoiceDate,
    currency
  ],

  // List Report Table Columns
  UI.LineItem: [
    {
      $Type: 'UI.DataField',
      Value: invoiceNumber,
      Label: 'Invoice #',
      @UI.Importance: #High
    },
    {
      $Type: 'UI.DataField',
      Value: vendorName,
      @UI.Importance: #High
    },
    {
      $Type: 'UI.DataField',
      Value: invoiceDate,
      @UI.Importance: #High
    },
    {
      $Type: 'UI.DataField',
      Value: totalAmount,
      @UI.Importance: #High
    },
    {
      $Type: 'UI.DataField',
      Value: currency
    },
    {
      $Type: 'UI.DataField',
      Value: status.name,
      Label: 'Status',
      Criticality: status.criticality,
      @UI.Importance: #High
    },
    {
      $Type: 'UI.DataField',
      Value: s4SalesOrderId,
      Label: 'S/4 Sales Order'
    },
    {
      $Type: 'UI.DataFieldForAction',
      Action: 'IngestionService.postToS4',
      Label: 'Post to SAP',
      @UI.Importance: #High
    },
    // Hidden field — forces postEnabled into $select so Core.OperationAvailable can evaluate it
    { $Type: 'UI.DataField', Value: postEnabled, ![@UI.Hidden]: true },
  ],

  // Object Page Toolbar Actions
  UI.Identification: [
    {
      $Type: 'UI.DataFieldForAction',
      Action: 'IngestionService.postToS4',
      Label: 'Post to SAP',
      @UI.Importance: #High
    }
  ],

  // Object Page Header Facets
  UI.HeaderFacets: [
    {
      $Type: 'UI.ReferenceFacet',
      Target: '@UI.DataPoint#TotalAmount'
    },
    {
      $Type: 'UI.ReferenceFacet',
      Target: '@UI.DataPoint#Status'
    }
  ],

  // Data Points for Header
  UI.DataPoint #TotalAmount: {
    Value: totalAmount,
    Title: 'Total Amount'
  },
  UI.DataPoint #Status: {
    Value: status.name,
    Title: 'Status',
    Criticality: status.criticality
  },

  // Object Page Facets (Sections)
  UI.Facets: [
    {
      $Type: 'UI.ReferenceFacet',
      ID: 'InvoiceDetails',
      Label: 'Invoice Details',
      Target: '@UI.FieldGroup#InvoiceInfo'
    },
    {
      $Type: 'UI.ReferenceFacet',
      ID: 'LineItems',
      Label: 'Line Items',
      Target: 'items/@UI.LineItem'
    },
    {
      $Type: 'UI.ReferenceFacet',
      ID: 'S4Response',
      Label: 'S/4HANA Response',
      Target: '@UI.FieldGroup#S4Info'
    }
  ],

  // Field Groups
  UI.FieldGroup #InvoiceInfo: {
    $Type: 'UI.FieldGroupType',
    Data: [
      { $Type: 'UI.DataField', Value: invoiceNumber, Label: 'Invoice Number' },
      { $Type: 'UI.DataField', Value: vendorName, Label: 'Vendor' },
      { $Type: 'UI.DataField', Value: vendorTaxId, Label: 'Vendor Tax ID' },
      { $Type: 'UI.DataField', Value: invoiceDate, Label: 'Invoice Date' },
      { $Type: 'UI.DataField', Value: currency, Label: 'Currency' },
      { $Type: 'UI.DataField', Value: totalAmount, Label: 'Total Amount' },
      { $Type: 'UI.DataField', Value: pdfFileName, Label: 'PDF File' },
      { $Type: 'UI.DataField', Value: status_code, Label: 'Status', Criticality: status.criticality }
    ]
  },

  UI.FieldGroup #S4Info: {
    $Type: 'UI.FieldGroupType',
    Data: [
      { $Type: 'UI.DataField', Value: s4SalesOrderId, Label: 'Sales Order ID' },
      { $Type: 'UI.DataField', Value: s4ResponseLog, Label: 'Response Log' }
    ]
  }
);

// Semantic Date Filter for invoiceDate
annotate service.Invoices with @Capabilities.FilterRestrictions: {
  FilterExpressionRestrictions: [{
    Property: invoiceDate,
    AllowedExpressions: 'SingleRange'
  }]
};

/**
 * Invoice Items Annotations
 * Line items table in Object Page
 */
annotate service.InvoiceItems with @(
  UI.LineItem: [
    { $Type: 'UI.DataField', Value: lineNumber, Label: 'Line #' },
    { $Type: 'UI.DataField', Value: description, Label: 'Description' },
    { $Type: 'UI.DataField', Value: quantity, Label: 'Quantity' },
    { $Type: 'UI.DataField', Value: unitPrice, Label: 'Unit Price' },
    { $Type: 'UI.DataField', Value: netAmount, Label: 'Net Amount' }
  ]
);

// Value Help for Status Filter
annotate service.Invoices with {
  status @(
    Common.Text: status.name,
    Common.TextArrangement: #TextOnly,
    Common.ValueListWithFixedValues: true,
    Common.ValueList: {
      Label: 'Invoice Status',
      CollectionPath: 'InvoiceStatus',
      Parameters: [
        { $Type: 'Common.ValueListParameterInOut', ValueListProperty: 'code', LocalDataProperty: status_code },
        { $Type: 'Common.ValueListParameterDisplayOnly', ValueListProperty: 'name' }
      ]
    }
  );
};
