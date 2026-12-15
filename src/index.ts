import { serve } from "bun";
import index from "./index.html";
import { cronPlugin } from "./core/plugins/cron";
import { appLogger } from "./core/plugins/logger";
import { authRoutes } from "./api/auth";
import { gameRoutes } from "./api/game";
import { HttpError } from "./core/functions/utilities";
import { ensureTodayAndTmrw } from "./core/functions/nytimes";
import { fluxerBot } from "./core/bot/bot";
import { notesRoutes } from "./api/notes";
import { hiddenRoutes } from "./api/hidden";
import { serveMedia } from "./api/media";
import { feedbackRoutes } from "./api/feedback";

const logger = appLogger('Server');

async function main() {
  if (
    !Bun.env.FLUXER_API_URL ||
    !Bun.env.BUN_PUBLIC_FLUXER_CLIENT_ID ||
    !Bun.env.FLUXER_CLIENT_SECRET ||
    !Bun.env.FLUXER_REDIRECT_URI ||
    !Bun.env.FLUXER_BOT_TOKEN ||
    !Bun.env.FLUXER_MEDIA_URL ||
    !Bun.env.BUN_PUBLIC_SITE_URL ||
    !Bun.env.BUN_PUBLIC_BOT_PERMS ||
    !Bun.env.BUN_PUBLIC_FLUXER_UI_URL ||
    !Bun.env.DATABASE_URL
  ) {
    logger.error(`Some required environment variables are not setup! Please review .env or .env.example!`);
    process.exit(0);
  }

  const server = serve({
    port: 12626,
    routes: {
      // Serve index.html for all unmatched routes.
      "/*": index,
      "/media/*": serveMedia,
      ...authRoutes,
      ...gameRoutes,
      ...notesRoutes,
      ...hiddenRoutes, // for hidden users, not private routes lol
      ...feedbackRoutes,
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

  // Start Fluxer Bot
  await fluxerBot();
}

main();