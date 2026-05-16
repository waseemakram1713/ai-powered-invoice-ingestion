# Architecture Documentation

## Overview

This document describes the technical architecture of the AI Invoice Ingestion demo application.

## System Components

```mermaid
graph TB
    subgraph "External Systems"
        MAIL[Email Server<br/>IMAP]
        S4[S/4HANA Cloud<br/>Sandbox API]
    end

    subgraph "BTP Platform Services"
        DEST[Destination Service]
        XSUAA[XSUAA Service]
        HANA[HANA Cloud]
        HTML5[HTML5 App Repo]
    end

    subgraph "Application Layer"
        AR[Approuter]
        SRV[CAP Node.js Service]
        FE[Fiori Elements App]
    end

    MAIL --> DEST
    DEST --> SRV
    SRV --> S4
    SRV --> HANA
    SRV --> XSUAA
    AR --> SRV
    AR --> HTML5
    HTML5 --> FE
    FE --> SRV
```

## Data Flow

### 1. Invoice Ingestion Flow

```mermaid
sequenceDiagram
    participant Mail as IMAP Mailbox
    participant Poller as Mail Poller
    participant AI as AI Extractor
    participant Service as IngestionService
    participant DB as Database

    Poller->>Mail: Fetch unseen messages
    Mail-->>Poller: Email with PDF
    Poller->>AI: Extract invoice data
    AI-->>Poller: JSON payload
    Poller->>Service: ingestInvoice(payload)
    Service->>DB: INSERT Invoice
    Service->>DB: INSERT InvoiceItems
    Service-->>Poller: Invoice record
```

### 2. S/4HANA Posting Flow

```mermaid
sequenceDiagram
    participant User as User (Fiori)
    participant Service as IngestionService
    participant DB as Database
    participant S4 as S/4HANA API

    User->>Service: postToS4(invoiceId)
    Service->>DB: UPDATE status='INPROCESS'
    Service->>S4: POST A_SalesOrder
    alt Success (201)
        S4-->>Service: SalesOrder ID
        Service->>DB: UPDATE status='POSTED', s4SalesOrderId
    else Failure (4xx/5xx)
        S4-->>Service: Error response
        Service->>DB: UPDATE status='FAILED', s4ResponseLog
    end
    Service-->>User: Updated Invoice
```

## Data Model

### Entity Relationship

```mermaid
erDiagram
    Invoices ||--o{ InvoiceItems : contains
    Invoices }o--|| InvoiceStatus : has

    Invoices {
        UUID ID PK
        String invoiceNumber
        String vendorName
        String vendorTaxId
        Date invoiceDate
        String currency
        Decimal totalAmount
        String status_code FK
        String s4SalesOrderId
    }

    InvoiceItems {
        UUID ID PK
        UUID parent_ID FK
        Integer lineNumber
        String description
        Decimal quantity
        Decimal unitPrice
        Decimal netAmount
    }

    InvoiceStatus {
        String code PK
        String name
        String descr
        Integer criticality
    }
```

### Status State Machine

```mermaid
stateDiagram-v2
    [*] --> RECEIVED: ingestInvoice()
    RECEIVED --> INPROCESS: postToS4() start
    INPROCESS --> POSTED: S/4 returns 2xx
    INPROCESS --> FAILED: S/4 returns 4xx/5xx
    FAILED --> INPROCESS: retry postToS4()
    POSTED --> [*]
```

## Security Architecture

### Authentication Flow

```mermaid
sequenceDiagram
    participant User as Browser
    participant AR as Approuter
    participant XSUAA as XSUAA
    participant SRV as CAP Service

    User->>AR: Request /invoice-monitor
    AR->>XSUAA: Redirect to login
    User->>XSUAA: Enter credentials
    XSUAA-->>AR: JWT Token
    AR->>SRV: Request + JWT
    SRV->>SRV: Validate token, check roles
    SRV-->>AR: Response
    AR-->>User: Response
```

### Role-Based Access

| Role | Permissions |
|------|-------------|
| InvoiceClerk | Read all invoices, Post single invoice |
| InvoiceAdmin | All operations including delete |

## Deployment Architecture

### BTP Cloud Foundry

```mermaid
graph LR
    subgraph "MTA Modules"
        SRV[ai-invoice-ingestion-srv<br/>Node.js]
        DB[ai-invoice-ingestion-db-deployer<br/>HDI]
        AR[ai-invoice-ingestion<br/>Approuter]
        APP[ai-invoice-ingestion-invoice-monitor<br/>HTML5]
    end

    subgraph "Service Instances"
        XSUAA[(XSUAA)]
        HANA[(HANA Cloud)]
        DEST[(Destination)]
        CONN[(Connectivity)]
        HTML5R[(HTML5 Runtime)]
    end

    SRV --> XSUAA
    SRV --> HANA
    SRV --> DEST
    SRV --> CONN
    DB --> HANA
    AR --> XSUAA
    AR --> HTML5R
    APP --> HTML5R
```

## Technology Stack

| Layer | Technology |
|-------|------------|
| UI | SAPUI5 1.136.17 (LTS), Fiori Elements V4 |
| Backend | SAP CAP Node.js 9.8.x |
| Database | SQLite (local), HANA Cloud (prod) |
| Mail | imapflow, mailparser |
| External API | OData V2 (S/4HANA Sales Order) |
| Platform | SAP BTP Cloud Foundry |
