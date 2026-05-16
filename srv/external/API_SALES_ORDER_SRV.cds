/* checksum : 6ca856b832d4484c2b82465e15dc4747 */
@cds.external : true
@m.IsDefaultEntityContainer : 'true'
@sap.supported.formats : 'atom json xlsx'
service API_SALES_ORDER_SRV {
  @cds.external : true
  @cds.persistence.skip : true
  @sap.creatable : 'true'
  @sap.updatable : 'true'
  @sap.deletable : 'true'
  @sap.content.version : '1'
  entity A_SalesOrder {
    @sap.label : 'Sales Order'
    key SalesOrder : String(10) not null;
    @sap.label : 'Sales Order Type'
    SalesOrderType : String(4);
    @sap.label : 'Sales Organization'
    SalesOrganization : String(4);
    @sap.label : 'Distribution Channel'
    DistributionChannel : String(2);
    @sap.label : 'Division'
    OrganizationDivision : String(2);
    @sap.label : 'Sold-to Party'
    SoldToParty : String(10);
    @sap.label : 'Customer Reference'
    PurchaseOrderByCustomer : String(35);
    @sap.label : 'Document Currency'
    TransactionCurrency : String(5);
    @sap.label : 'Order Reason'
    SDDocumentReason : String(3);
    @odata.Type : 'Edm.DateTime'
    @sap.label : 'Requested Delivery Date'
    RequestedDeliveryDate : DateTime;
    @sap.label : 'Shipping Conditions'
    ShippingCondition : String(2);
    @sap.label : 'Complete Delivery'
    CompleteDeliveryIsDefined : Boolean;
    @sap.label : 'Net Amount'
    TotalNetAmount : Decimal(16, 3);
    @sap.label : 'Credit Status'
    TotalCreditCheckStatus : String(1);
    @sap.label : 'Delivery Status'
    OverallDeliveryStatus : String(1);
    @sap.label : 'Overall Block Status'
    TotalBlockStatus : String(1);
    @odata.Type : 'Edm.DateTime'
    @sap.label : 'Created On'
    CreationDate : DateTime;
    @sap.label : 'Created By'
    CreatedByUser : String(12);
    @odata.Type : 'Edm.DateTime'
    @sap.label : 'Changed On'
    LastChangeDate : DateTime;
    @odata.Type : 'Edm.DateTimeOffset'
    @odata.Precision : 7
    @sap.label : 'Last Change Date Time'
    LastChangeDateTime : Timestamp;
    to_Item : Association to many A_SalesOrderItem {  };
    to_Partner : Association to many A_SalesOrderHeaderPartner {  };
  };

  @cds.external : true
  @cds.persistence.skip : true
  @sap.creatable : 'true'
  @sap.updatable : 'true'
  @sap.deletable : 'true'
  @sap.content.version : '1'
  entity A_SalesOrderItem {
    @sap.label : 'Sales Order'
    key SalesOrder : String(10) not null;
    @sap.label : 'Sales Order Item'
    key SalesOrderItem : String(6) not null;
    @sap.label : 'Material'
    Material : String(40);
    @sap.label : 'Item Description'
    ItemDescription : String(40);
    @sap.label : 'Requested Quantity'
    RequestedQuantity : Decimal(15, 3);
    @sap.label : 'Unit of Measure'
    RequestedQuantityUnit : String(3);
    @sap.label : 'Net Amount'
    NetAmount : Decimal(16, 3);
    @sap.label : 'Currency'
    TransactionCurrency : String(5);
    to_SalesOrder : Association to A_SalesOrder {  };
  };

  @cds.external : true
  @cds.persistence.skip : true
  @sap.creatable : 'true'
  @sap.updatable : 'false'
  @sap.deletable : 'false'
  @sap.content.version : '1'
  entity A_SalesOrderHeaderPartner {
    @sap.label : 'Sales Order'
    key SalesOrder : String(10) not null;
    @sap.label : 'Partner Function'
    key PartnerFunction : String(2) not null;
    @sap.label : 'Customer'
    Customer : String(10);
    @sap.label : 'Supplier'
    Supplier : String(10);
    to_SalesOrder : Association to A_SalesOrder {  };
  };
};

