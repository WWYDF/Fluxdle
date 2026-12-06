import { serve } from "bun";
import index from "./index.html";
import { cronPlugin } from "./core/plugins/cron";
import { appLogger } from "./core/plugins/logger";
import { authRoutes } from "./api/auth";
import { gameRoutes } from "./api/game";
import { HttpError } from "./core/functions/utilities";
import { ensureTodayAndTmrw } from "./core/functions/nytimes";

const logger = appLogger('Server');


async function main() {
  const server = serve({
    port: 12626,
    routes: {
      // Serve index.html for all unmatched routes.
      "/*": index,
      ...authRoutes,
      ...gameRoutes
    },

    error(err) {
      if (err instanceof HttpError) {
        return Response.json({ error: err.message }, { status: err.status });
      }
      logger.error("Unhandled error", err);
      return Response.json({ error: "Internal Server Error" }, { status: 500 });
    },

    development: process.env.NODE_ENV !== "production" && {
      // Enable browser hot reloading in development
      hmr: true,

      // Echo console logs from the browser to the server
      console: true,
    },
  });

  await cronPlugin(); // start cronjob plugin

  // Make sure today and tomorrow's wordle exists
  await ensureTodayAndTmrw();

  logger.info(`Server running at ${server.url}`);
}

main();