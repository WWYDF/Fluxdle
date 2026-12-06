import cron from 'node-cron';
import { appLogger } from './logger';

const logger = appLogger('Cron');

export async function cronPlugin() {

  // [Job] Every 7 days at 4:00 am
  // cron.schedule('0 4 */7 * *', async () => {
  //   await function();
  // });

  // Only enables the rest in production.
  if (Bun.env.MODE === 'PRODUCTION') {

  }

  logger.info('[+] Cronjobs Initialized!');
}