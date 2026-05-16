# AI Invoice Ingestion Demo

A production-grade SAP CAP application demonstrating end-to-end invoice processing: from email ingestion through AI extraction to S/4HANA posting, visualized in a Fiori Elements UI.

## What This Is

This demo proves an automated invoice processing flow where invoices arrive via email, are extracted using AI (mocked in this demo), persisted in a CAP service, posted to SAP S/4HANA Cloud via the Sales Order API, and monitored through a Fiori Elements List Report with real-time status updates.

## Architecture

```mermaid
flowchart LR
    subgraph Email
        MB[Mailbox<br/>IMAP via BTP<br/>Mail Destination]
    end

    subgraph CAP["CAP Service (Node.js)"]
        MP[Mail Poller<br/>imapflow]
        AI[AI Extractor<br/>mocked]
        IS[IngestionService]
        DB[(SQLite/HANA)]
    end

    subgraph S4["S/4HANA Cloud"]
        API[Sales Order API<br/>Sandbox]
    end

    subgraph UI["Fiori Elements"]
        LR[List Report]
        OP[Object Page]
    end

    MB -->|pull| MP
    MP -->|PDF| AI
    AI -->|JSON| IS
    IS -->|persist| DB
    IS -->|POST| API
    API -->|response| IS
    DB -->|OData v4| LR
    LR -->|navigate| OP
```

## Live Demo

> Screenshot placeholder: List Report showing invoices with colored status indicators

The List Report displays all ingested invoices with status coloring:
- Blue (Received) - Invoice ingested, awaiting processing
- Yellow (In Process) - Currently posting to S/4HANA
- Green (Posted) - Successfully created as Sales Order
- Red (Failed) - S/4HANA rejected the document

## End-to-End Flow in 60 Seconds

1. **[0:00]** Email with PDF invoice arrives in configured mailbox
2. **[0:05]** Mail poller detects new email, extracts PDF attachment
3. **[0:10]** AI extractor (mocked) parses invoice data into JSON
4. **[0:15]** Invoice record created with status `RECEIVED`
5. **[0:20]** User sees invoice in Fiori Elements List Report
6. **[0:25]** User clicks "Post to SAP" button
7. **[0:30]** Status changes to `INPROCESS` (yellow)
8. **[0:40]** CAP service posts to S/4HANA Sandbox API
9. **[0:50]** On success: status `POSTED` (green), Sales Order ID displayed
10. **[1:00]** Full audit trail available in Object Page

## The Mail Destination Piece

The "missing piece" that most demos skip - connecting to an IMAP mailbox via BTP Destination.

See **[docs/MAIL_DESTINATION_SETUP.md](docs/MAIL_DESTINATION_SETUP.md)** for detailed setup guide.

Key points:
- Uses BTP Destination of type `MAIL` with IMAP properties
- Reads credentials securely via `@sap-cloud-sdk/connectivity`
- Falls back to `.env` for local development
- Works with any IMAP server (Outlook, Gmail, custom)

## How I Built It

This demo was built using SAP's MCP (Model Context Protocol) servers:

| MCP Server | Contribution |
|------------|--------------|
| **CAP MCP** | Project scaffolding, CDS validation, model exploration |
| **Fiori MCP** | Generated List Report + Object Page template |
| **UI5 MCP** | UI5 LTS version (1.136.17), manifest validation |
| **Apify MCP** | Researched S/4HANA Sales Order API payload structure |

See [docs/MCP_USAGE.md](docs/MCP_USAGE.md) for detailed MCP usage log.

## Run Locally

```bash
# Install dependencies
npm install

# Start the CAP server (SQLite, mock auth)
npm run watch

# Or use the specific watch script for the Fiori app
npm run watch-invoice-monitor
```

Open http://localhost:4004/invoice-monitor/webapp/index.html

**Mock Users:**
- `clerk` / `pass` - InvoiceClerk role
- `admin` / `pass` - InvoiceClerk + InvoiceAdmin roles

## Deploy to BTP Trial

```bash
# Build the MTA archive
mbt build

# Login to Cloud Foundry
cf login

# Deploy
cf deploy mta_archives/ai-invoice-ingestion_1.0.0.mtar
```

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for full deployment guide.

## Tests

```bash
# Run all tests
npm test

# Run with coverage
npx vitest run --coverage
```

Tests cover:
- `ingestInvoice` action - payload parsing, validation
- `postToS4` action - S/4HANA API integration, retry logic
- `pollMailbox` action - configuration resolution, IMAP connection

## What's Mocked vs. What's Real

| Component | Status |
|-----------|--------|
| **IMAP Mail Polling** | Real - Works with any IMAP server |
| **AI Invoice Extraction** | Mocked - Returns deterministic data based on filename |
| **S/4HANA Sales Order API** | Real - Calls the public sandbox at api.sap.com |
| **Fiori Elements UI** | Real - Full List Report + Object Page |
| **BTP Destinations** | Real - Proper destination binding when deployed |
| **XSUAA Authentication** | Real - Mock users locally, XSUAA in production |

## Project Structure

```
ai-invoice-ingestion/
├── db/
│   ├── schema.cds              # Data model (Invoices, Items, Status)
│   └── data/*.csv              # Seed data
├── srv/
│   ├── ingestion-service.cds   # OData service definition
│   ├── ingestion-service.js    # Service handlers
│   ├── lib/
│   │   ├── mail-poller.js      # IMAP integration
│   │   ├── ai-extractor.js     # AI mock
│   │   └── s4-client.js        # S/4HANA API client
│   ├── external/               # S/4HANA EDMX/CDS
│   └── server.js               # Cron scheduling
├── app/
│   └── invoice-monitor/        # Fiori Elements app
│       ├── annotations.cds     # UI annotations
│       └── webapp/             # UI5 web app
├── test/                       # Vitest tests
├── docs/                       # Documentation
└── mta.yaml                    # Deployment descriptor
```

## License

UNLICENSED - Demo purposes only

---

Built with SAP CAP, Fiori Elements, and Claude Code
