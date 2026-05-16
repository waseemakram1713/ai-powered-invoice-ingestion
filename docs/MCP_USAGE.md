# MCP Server Usage Log

This document records how each MCP (Model Context Protocol) server was used during the development of this application.

## MCP Servers Used

| Server | Package | Purpose |
|--------|---------|---------|
| CAP MCP | `@cap-js/mcp-server` | CDS model search, documentation |
| Fiori MCP | `@sap-ux/fiori-mcp-server` | Fiori Elements app generation |
| UI5 MCP | `@ui5/mcp-server` | UI5 version info, guidelines |
| Apify MCP | Apify MCP | Web research for API documentation |

## CAP MCP Usage

### 1. Documentation Search

**Purpose**: Find latest @sap/cds version and CDS CLI commands

```
Tool: mcp__cap-mcp__search_docs
Query: "@sap/cds version latest stable package.json"
Result: Found version 9.8.5 as latest stable
```

### 2. Model Search

**Purpose**: Discover service definitions for Fiori app generation

```
Tool: mcp__cap-mcp__search_model
Parameters:
  projectPath: "D:\ai-invoice-ingestion"
  kind: "service"
Result:
  - IngestionService at /odata/v4/ingestion
  - Entities: Invoices, InvoiceItems, InvoiceStatus
```

## UI5 MCP Usage

### 1. Version Information

**Purpose**: Determine which UI5 version to use

```
Tool: mcp__ui5-mcp__get_version_info
Parameters:
  frameworkName: "SAPUI5"
Result:
  - Latest: 1.147.2
  - LTS: 1.136.17 (chosen for stability)
```

## Fiori MCP Usage

### 1. Functionality Discovery

**Purpose**: Find available Fiori generation capabilities

```
Tool: mcp__fiori-mcp__list_functionality
Parameters:
  appPath: "D:\ai-invoice-ingestion"
Result:
  - generate-fiori-ui-application-cap
  - add-page
  - delete-page
  - create-controller-extension
```

### 2. Functionality Details

**Purpose**: Get parameters for app generation

```
Tool: mcp__fiori-mcp__get_functionality_details
Parameters:
  appPath: "D:\ai-invoice-ingestion"
  functionalityId: "generate-fiori-ui-application-cap"
Result:
  - Required: entityConfig, floorplan, project, service
  - Floorplan options: FE_LROP, FE_OVP, etc.
```

### 3. App Generation

**Purpose**: Generate List Report + Object Page

```
Tool: mcp__fiori-mcp__execute_functionality
Parameters:
  functionalityId: "generate-fiori-ui-application-cap"
  parameters:
    entityConfig:
      mainEntity: { entityName: "Invoices" }
      generateFormAnnotations: true
      generateLROPAnnotations: true
    floorplan: "FE_LROP"
    project:
      name: "invoice-monitor"
      title: "Invoice Monitor"
      ui5Version: "1.136.17"
    service:
      servicePath: "/odata/v4/ingestion/"
      capService:
        serviceName: "IngestionService"
        serviceCdsPath: "srv/ingestion-service.cds"
Result: app/invoice-monitor created successfully
```

## Apify MCP Usage

### 1. Sales Order API Research

**Purpose**: Get S/4HANA Sales Order API payload structure

```
Tool: mcp__apify__search
Query: "SAP API_SALES_ORDER_SRV A_SalesOrder POST request body"
Result:
  - Required fields: SalesOrderType, SalesOrganization, DistributionChannel
  - Optional fields: TransactionCurrency, PurchaseOrderByCustomer
  - Nested: to_Item, to_Partner
```

Note: Direct API hub access required login, so web search was used as fallback.

## MCP-Driven Decisions

### Version Pinning

Based on MCP results, the following versions were pinned:

| Package | Version | Source |
|---------|---------|--------|
| @sap/cds | ^9.8.5 | CAP MCP docs search |
| SAPUI5 | 1.136.17 | UI5 MCP get_version_info |

### Fiori Template Selection

Chose `FE_LROP` (List Report + Object Page) based on:
- Project requirement for list view with detail navigation
- Need for draft support
- Status column with criticality coloring

### External API Integration

Used Apify MCP research to build the correct S/4HANA payload:

```json
{
  "SalesOrderType": "OR",
  "SalesOrganization": "1710",
  "DistributionChannel": "10",
  "OrganizationDivision": "00",
  "SoldToParty": "1000038",
  "TransactionCurrency": "...",
  "to_Item": [...]
}
```

## Benefits of MCP Usage

1. **Accuracy**: Used official CAP/UI5 documentation via MCP instead of guessing
2. **Automation**: Fiori app generated with correct manifest.json configuration
3. **Consistency**: Versions pinned based on MCP-provided LTS recommendations
4. **Speed**: Reduced trial-and-error by using structured MCP queries

## Fallback Scenarios

| Scenario | Fallback Used |
|----------|---------------|
| API Hub required login | Used Apify web search instead |
| EDMX not publicly available | Created minimal EDMX based on research |

## Conclusion

The MCP servers proved valuable for:
- Discovering correct API versions and configurations
- Generating boilerplate code with proper settings
- Researching external API requirements

This toolchain integration is reproducible for future SAP development projects.
