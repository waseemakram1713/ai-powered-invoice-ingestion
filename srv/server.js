/**
 * Custom server bootstrap for AI Invoice Ingestion
 *
 * Sets up scheduled mail polling when MAIL_POLLER_ENABLED=true
 */

const cds = require('@sap/cds');
const cron = require('node-cron');

const LOG = cds.log('server');

// Schedule mail polling on server bootstrap
cds.on('bootstrap', (app) => {
  LOG.info('Server bootstrapping...');

  // Set up mail polling schedule
  if (process.env.MAIL_POLLER_ENABLED === 'true') {
    setupMailPollingSchedule();
  } else {
    LOG.info('Mail polling disabled (set MAIL_POLLER_ENABLED=true to enable)');
  }
});

/**
 * Set up scheduled mail polling using node-cron
 * Runs every 5 minutes by default
 */
function setupMailPollingSchedule() {
  const schedule = process.env.MAIL_POLL_SCHEDULE || '*/5 * * * *';  // Every 5 minutes

  LOG.info(`Setting up mail polling schedule: ${schedule}`);

  cron.schedule(schedule, async () => {
    LOG.info('Scheduled mail poll starting...');

    try {
      // Get the IngestionService instance
      const service = await cds.connect.to('IngestionService');

      // Call the pullFromMailbox action
      const result = await service.send({
        event: 'pullFromMailbox',
        data: {}
      });

      LOG.info(`Scheduled mail poll completed: ${result}`);

    } catch (err) {
      LOG.error('Scheduled mail poll failed:', err);
    }
  });

  LOG.info('Mail polling schedule activated');
}

// Export for testing
module.exports = {
  setupMailPollingSchedule
};
