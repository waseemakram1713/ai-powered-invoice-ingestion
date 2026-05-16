# Mail Destination Setup Guide

This is the "missing piece" that most BTP demos skip - how to configure an IMAP mailbox connection via BTP Destination Service.

## Overview

The Mail Poller component connects to an IMAP mailbox to fetch invoice emails. In BTP, credentials are securely stored in a **Destination** of type `MAIL`, and retrieved at runtime using `@sap-cloud-sdk/connectivity`.

## Prerequisites

1. BTP Subaccount with Destination Service enabled
2. An email account with IMAP access (Outlook 365, Gmail, or custom mail server)
3. App password (not your regular password) for the email account

## Step 1: Create App Password

### For Microsoft 365 / Outlook

1. Go to https://account.microsoft.com/security
2. Navigate to **Security** > **Advanced security options**
3. Under **App passwords**, click **Create a new app password**
4. Save the generated password securely

### For Gmail

1. Go to https://myaccount.google.com/apppasswords
2. Select app: **Mail**, Select device: **Other** (enter "BTP Invoice Poller")
3. Click **Generate**
4. Save the 16-character password

## Step 2: Create BTP Destination

1. Open **BTP Cockpit** > Your Subaccount
2. Navigate to **Connectivity** > **Destinations**
3. Click **New Destination**

### Basic Configuration

| Property | Value |
|----------|-------|
| Name | `INVOICE_MAILBOX` |
| Type | `MAIL` |
| Proxy Type | `Internet` |
| Authentication | `BasicAuthentication` |
| User | `your.email@domain.com` |
| Password | `<app-password-from-step-1>` |

### Additional Properties

Click **New Property** for each:

| Property | Example Value | Description |
|----------|---------------|-------------|
| `mail.imap.host` | `outlook.office365.com` | IMAP server hostname |
| `mail.imap.port` | `993` | IMAP SSL port |
| `mail.imap.user` | `your.email@domain.com` | Usually same as User |
| `mail.imap.password` | `<app-password>` | Usually same as Password |
| `mail.imap.tls` | `true` | Enable TLS/SSL |
| `mail.imap.folder` | `INBOX` | Folder to monitor |

### Common IMAP Settings

| Provider | Host | Port |
|----------|------|------|
| Microsoft 365 | `outlook.office365.com` | 993 |
| Gmail | `imap.gmail.com` | 993 |
| Yahoo | `imap.mail.yahoo.com` | 993 |

## Step 3: Verify Destination

After saving, use the **Check Connection** button. Note: This only verifies network connectivity, not IMAP authentication.

## How the Code Uses It

```javascript
// srv/lib/mail-poller.js

const { getDestination } = require('@sap-cloud-sdk/connectivity');

async function resolveFromDestination() {
  const dest = await getDestination({
    destinationName: 'INVOICE_MAILBOX'
  });

  const props = dest.originalProperties.destinationConfiguration;

  return {
    host: props['mail.imap.host'],
    port: parseInt(props['mail.imap.port'] || '993', 10),
    tls: props['mail.imap.tls'] !== 'false',
    user: props['mail.imap.user'],
    password: props['mail.imap.password'],
    folder: props['mail.imap.folder'] || 'INBOX'
  };
}
```

## Local Development Fallback

For local development without BTP, the poller reads from `.env`:

```bash
# .env (copy from .env.example)
LOCAL_IMAP_HOST=imap.gmail.com
LOCAL_IMAP_PORT=993
LOCAL_IMAP_USER=your.email@gmail.com
LOCAL_IMAP_PASS=your-app-password
LOCAL_IMAP_TLS=true
LOCAL_IMAP_FOLDER=INBOX
```

The code automatically detects the environment:

```javascript
async function resolveMailConfig() {
  if (process.env.VCAP_SERVICES) {
    return await resolveFromDestination();  // BTP
  }
  return resolveFromEnv();  // Local
}
```

## Scheduled Polling

Enable the mail poller schedule by setting:

```bash
MAIL_POLLER_ENABLED=true
```

The default schedule polls every 5 minutes. Customize with:

```bash
MAIL_POLL_SCHEDULE="*/10 * * * *"  # Every 10 minutes
```

## Manual Polling

Trigger polling manually via the OData action:

```bash
curl -X POST http://localhost:4004/odata/v4/ingestion/pullFromMailbox \
  -H "Authorization: Basic Y2xlcms6cGFzcw=="
```

Or use the Fiori Elements app action button (if configured).

## Troubleshooting

### "Destination not found"

- Verify destination name matches exactly: `INVOICE_MAILBOX`
- Check that Destination Service instance is bound to the app
- Ensure the app has the required scope to read destinations

### "Authentication failed"

- Use app password, not regular password
- For Microsoft 365, ensure IMAP is enabled in admin settings
- For Gmail, enable "Less secure app access" or use app password

### "Connection refused"

- Check firewall rules in BTP
- Verify IMAP host and port are correct
- Ensure TLS setting matches port (993 = TLS, 143 = STARTTLS)

### "No messages found"

- Verify the folder name (case-sensitive)
- Check that emails are marked as unread
- Ensure emails have PDF attachments

## Security Best Practices

1. **Never commit credentials** - Use `.env` for local, Destination for BTP
2. **Use app passwords** - Never use primary account password
3. **Limit permissions** - Create a dedicated mailbox for invoice processing
4. **Monitor access** - Enable logging in mail provider settings
5. **Rotate passwords** - Change app passwords periodically
