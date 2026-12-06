import cron from 'node-cron';
import { appLogger } from './logger';
import { refreshWordle } from '../functions/nytimes';

const logger = appLogger('Cron');

export async function cronPlugin() {

  // [Rollover] Every day at midnight
  cron.schedule('0 0 * * *', async () => {
    logger.info("Refreshing word & global stats...");

    await refreshWordle();
    // await rolloverGlobalStats();
  });

  // Only enables the rest in production.
  if (Bun.env.MODE === 'PRODUCTION') {
  }

  // Pre-fill
  // await refreshWordle();

  logger.info('Cronjobs Initialized!');
}