# BTP Destinations Configuration

This document describes how to configure the required BTP Destinations for this application.

## Required Destinations

| Name | Type | Purpose |
|------|------|---------|
| `INVOICE_MAILBOX` | MAIL | IMAP connection for invoice email polling |
| `S4HANA_SANDBOX` | HTTP | S/4HANA Cloud Sandbox API |

## Destination 1: INVOICE_MAILBOX

See [MAIL_DESTINATION_SETUP.md](MAIL_DESTINATION_SETUP.md) for detailed instructions.

## Destination 2: S4HANA_SANDBOX

This destination connects to the SAP S/4HANA Cloud Sandbox API on Business Accelerator Hub.

### Step 1: Get API Key

1. Go to https://api.sap.com
2. Log in with your SAP account
3. Navigate to **API Business Hub** > **My Account** > **Settings**
4. Copy your **API Key**

### Step 2: Create Destination

1. Open **BTP Cockpit** > Your Subaccount
2. Navigate to **Connectivity** > **Destinations**
3. Click **New Destination**

### Configuration

| Property | Value |
|----------|-------|
| Name | `S4HANA_SANDBOX` |
| Type | `HTTP` |
| URL | `https://sandbox.api.sap.com/s4hanacloud` |
| Proxy Type | `Internet` |
| Authentication | `NoAuthentication` |

### Additional Properties

| Property | Value |
|----------|-------|
| `URL.headers.APIKey` | `<your-api-key-from-step-1>` |
| `sap-client` | *(leave empty for sandbox)* |

### Screenshot Placeholder

> Screenshot: S4HANA_SANDBOX destination configuration in BTP Cockpit

### Verify Connection

The sandbox API is publicly accessible. You can verify with:

```bash
curl -H "APIKey: <your-key>" \
  "https://sandbox.api.sap.com/s4hanacloud/sap/opu/odata/sap/API_SALES_ORDER_SRV/A_SalesOrder?\$top=1"
```

## Destination Service Binding

The CAP service requires the Destination Service to be bound. This is configured in `mta.yaml`:

```yaml
modules:
  - name: ai-invoice-ingestion-srv
    requires:
      - name: ai-invoice-ingestion-destination

resources:
  - name: ai-invoice-ingestion-destination
    type: org.cloudfoundry.managed-service
    parameters:
      service: destination
      service-plan: lite
```

## CAP Configuration

The S/4HANA destination is configured in `package.json`:

```json
{
  "cds": {
    "requires": {
      "S4HANA_SANDBOX_API": {
        "kind": "odata-v2",
        "model": "srv/external/API_SALES_ORDER_SRV",
        "[production]": {
          "credentials": {
            "destination": "S4HANA_SANDBOX",
            "path": "/sap/opu/odata/sap/API_SALES_ORDER_SRV"
          }
        }
      }
    }
  }
}
```

## Local Development

For local development, the sandbox URL is used directly:

```json
{
  "[development]": {
    "credentials": {
      "url": "https://sandbox.api.sap.com/s4hanacloud/sap/opu/odata/sap/API_SALES_ORDER_SRV"
    }
  }
}
```

Set your API key in `.env`:

```bash
S4HANA_API_KEY=your-api-key-here
```

## Troubleshooting

### "Destination not found"

- Check destination name matches exactly
- Verify Destination Service is bound to the app
- Check destination is in the correct subaccount

### "401 Unauthorized" from S/4HANA

- Verify API key is correct
- Check API key is set in `URL.headers.APIKey`
- Ensure API key has access to Sales Order API

### "CORS errors" in browser

- This is expected for direct browser calls
- The CAP backend proxies requests, so CORS doesn't apply
