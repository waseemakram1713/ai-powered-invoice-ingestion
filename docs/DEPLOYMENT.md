# Deployment Guide

This guide covers deploying the AI Invoice Ingestion application to SAP BTP Cloud Foundry.

## Prerequisites

1. **SAP BTP Trial or Enterprise Account**
   - Cloud Foundry environment enabled
   - HANA Cloud instance provisioned

2. **Local Tools Installed**
   - Node.js >= 20
   - Cloud Foundry CLI (`cf`)
   - MBT Build Tool (`mbt`)

3. **Service Entitlements**
   - XSUAA (Application)
   - HANA Cloud (hdi-shared)
   - Destination Service (lite)
   - Connectivity Service (lite)
   - HTML5 Application Repository (app-host, app-runtime)

## Step 1: Configure Cloud Foundry

```bash
# Install CF CLI (if not installed)
# macOS: brew install cloudfoundry/tap/cf-cli@8
# Windows: choco install cloudfoundry-cli

# Login to Cloud Foundry
cf login -a https://api.cf.us10-001.hana.ondemand.com

# Select your org and space
cf target -o <your-org> -s <your-space>
```

## Step 2: Build the MTA Archive

```bash
# Install dependencies
npm install

# Build the MTA
mbt build

# The archive is created at:
# mta_archives/ai-invoice-ingestion_1.0.0.mtar
```

## Step 3: Create HANA Cloud Instance

If you don't have a HANA Cloud instance:

1. Open BTP Cockpit > Subaccount > Cloud Foundry > Spaces
2. Click on your space
3. Go to **SAP HANA Cloud** > **Create Instance**
4. Follow the wizard to create a HANA Cloud instance

## Step 4: Deploy

```bash
# Deploy the MTA
cf deploy mta_archives/ai-invoice-ingestion_1.0.0.mtar

# Monitor deployment progress
cf logs ai-invoice-ingestion-srv --recent
```

## Step 5: Configure Destinations

After deployment, configure the destinations as described in [BTP_DESTINATIONS.md](BTP_DESTINATIONS.md):

1. `INVOICE_MAILBOX` - IMAP mail destination
2. `S4HANA_SANDBOX` - S/4HANA API destination

## Step 6: Assign Role Collections

1. Open BTP Cockpit > Subaccount > Security > Role Collections
2. Find `InvoiceClerk` and `InvoiceAdmin`
3. Assign to users as needed

## Step 7: Access the Application

```bash
# Get the application URL
cf apps

# Look for ai-invoice-ingestion (approuter)
# URL format: https://ai-invoice-ingestion.cfapps.us10-001.hana.ondemand.com
```

Navigate to: `https://<your-app-url>/invoice-monitor/webapp/index.html`

## Deployment Diagram

```
mbt build
    │
    ├── Compiles CDS models
    ├── Builds Node.js service
    ├── Builds HANA DB artifacts
    └── Packages Fiori app
           │
           ▼
cf deploy mta_archives/*.mtar
    │
    ├── Creates service instances
    │   ├── XSUAA
    │   ├── HANA HDI Container
    │   ├── Destination
    │   ├── Connectivity
    │   └── HTML5 Repo
    │
    ├── Deploys modules
    │   ├── db-deployer → HANA
    │   ├── srv → Cloud Foundry
    │   ├── approuter → Cloud Foundry
    │   └── invoice-monitor → HTML5 Repo
    │
    └── Binds services to apps
```

## Troubleshooting

### "No HANA Cloud instance available"

```bash
# Check available services
cf marketplace -e hana

# Verify HANA instance exists
cf services | grep hana
```

### "Deployment failed: missing service"

Ensure all required services are entitled in BTP Cockpit:
- XSUAA
- HANA Cloud
- Destination
- Connectivity
- HTML5 Application Repository

### "App not starting"

```bash
# Check logs
cf logs ai-invoice-ingestion-srv --recent

# Check app status
cf app ai-invoice-ingestion-srv

# Restart app
cf restart ai-invoice-ingestion-srv
```

### "Database deployment failed"

```bash
# Check deployer logs
cf logs ai-invoice-ingestion-db-deployer --recent

# Verify HDI container exists
cf services | grep hdi
```

## Undeploy

```bash
# Remove all MTA modules and services
cf undeploy ai-invoice-ingestion --delete-services
```

## Environment Variables

Set environment variables after deployment:

```bash
# Enable mail polling in production
cf set-env ai-invoice-ingestion-srv MAIL_POLLER_ENABLED true
cf restage ai-invoice-ingestion-srv
```

## Production Considerations

1. **Scaling**: Increase `instances` in mta.yaml for high availability
2. **Memory**: Adjust `memory` parameter based on load
3. **Logging**: Configure log level in CAP for production
4. **Monitoring**: Enable SAP Cloud Logging service
5. **Backup**: Configure HANA backup policies
