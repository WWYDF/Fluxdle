import { serve } from "bun";
import index from "./index.html";
import { cronPlugin } from "./core/plugins/cron";
import { appLogger } from "./core/plugins/logger";

const logger = appLogger('Server');


async function main() {
  const server = serve({
    port: 12626,
    routes: {
      // Serve index.html for all unmatched routes.
      "/*": index,

    },

    development: process.env.NODE_ENV !== "production" && {
      // Enable browser hot reloading in development
      hmr: true,

      // Echo console logs from the browser to the server
      console: true,
    },
  });

  await cronPlugin(); // start cronjob plugin


  logger.info(`[+] Server running at ${server.url}`);
}

main();