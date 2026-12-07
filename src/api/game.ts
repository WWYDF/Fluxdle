import { parseBody } from "@/core/plugins/parser";
import type { BunRequest, Server } from "bun";
import { CastGuessSchema, LiveTypingSchema } from "./schemas";
import { getSession } from "@/core/auth";
import { prisma } from "@/core/plugins/prisma";
import { HttpError } from "@/core/functions/utilities";
import { validGuess } from "@/core/wordlist";
import { MAX_GUESSES } from "@/core/wordle";
import { getTodaysWordle } from "@/core/functions/nytimes";
import { getGlobalStats, getServerStats, getUserStats, incrementGamesPlayed, refreshWinRate } from "@/core/functions/stats";
import { queueReportCard } from "@/core/functions/reportCard";
import { connectLive, disconnectLive, getLivePlayers, publishGuess, publishTyping, subscribeLive, type LiveEvent } from "@/core/functions/live";
import { appLogger } from "@/core/plugins/logger";

const logger = appLogger("GameAPI");

export const gameRoutes = {
  "/api/game/guess": {

    // Record Guess
    // Index is how many guesses the client had before this one (mismatch means guess desync -> reject)
    async POST(req: BunRequest<"/api/game/guess">) {
      const session = await getSession(req);
      if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });

      const { day, index, guess } = await parseBody(req, CastGuessSchema);
      const cached = await prisma.cachedWords.findFirst({ where: { days_since_launch: day } });
      if (!cached) throw new HttpError(400, `No cached word for day ${day}`);

      const solution = cached.solution.toLowerCase();
      if (guess !== solution && !validGuess(guess)) throw new HttpError(400, `${guess} not in word list`);

      const existing = await prisma.completions.findUnique({
        where: { userId_day: { userId: session.userId, day: day } }
      });
      const previous = existing?.guesses ?? [];

      if (existing?.finished) throw new HttpError(409, "Game already completed today");
      if (previous.length !== index) throw new HttpError(400, "Guesses are out of sync. Please refresh.");

      // Checks complete
      const guesses = [...previous, guess];
      const won = guess === solution;
      const finished = won || guesses.length === MAX_GUESSES;

      const saveGuess = prisma.completions.upsert({
        where: { userId_day: { userId: session.userId, day } },
        create: { userId: session.userId, day, word: solution, guesses, finished, won: finished ? won : null, serverId: session.user.serverId },
        update: { guesses, finished, won: finished ? won : null, serverId: session.user.serverId, finishedAt: new Date() },
      });

      // Live Updates
      // After the guess is saved, report to each connected players' live board
      // Also, queue ReportCard change in linked server
      const serverId = session.user.serverId;
      const broadcast = () => {
        if (!serverId) return;
        queueReportCard(day, serverId);
        publishGuess(serverId, day, session.userId, guesses, solution, finished, finished ? won : null)
          .catch((err) => logger.error("Live Publish Failed:", err));
      };

      if (!finished) {
        await saveGuess;
        broadcast();
        return Response.json({ userStats: null, globalStats: null });
      }

      const [user, yesterday] = await Promise.all([
        prisma.user.findUniqueOrThrow({ where: { fluxerId: session.userId } }),
        prisma.completions.findUnique({
          where: { userId_day: { userId: session.userId, day: day - 1 } },
          select: { won: true }
        })
      ]);

      const currentStreak = won ? (yesterday?.won ? user.currentStreak : 0) + 1 : 0;

      await prisma.$transaction([
        saveGuess,
        prisma.user.update({
          where: { fluxerId: session.userId },
          data: { currentStreak, bestStreak: Math.max(user.bestStreak, currentStreak) },
        }),
        incrementGamesPlayed(),
      ]);
      broadcast();
      await refreshWinRate();

      const [userStats, globalStats, serverStats] = await Promise.all([
        getUserStats(session.userId, day),
        getGlobalStats(day),
        serverId ? getServerStats(serverId, day) : null,
      ]);
      
      return Response.json({ userStats, globalStats, serverStats });
    }
  },

  "/api/game": {
    async GET(req: BunRequest<"/api/game">) {
      const tz = new URL(req.url).searchParams.get("tz") ?? undefined;
      const wordle = await getTodaysWordle(tz);
      if (!wordle) return Response.json({ error: "A Wordle for that day has not been not cached yet" });

      const session = await getSession(req);
      const globalStats = await getGlobalStats(wordle.days_since_launch);
      if (!session) return Response.json({ wordle, signedIn: false, serverId: null, completion: null, stats: null, globalStats, serverStats: null, hiddenUserIds: [] });

      const userStats = await getUserStats(session.userId, wordle.days_since_launch);
      const completion = await prisma.completions.findUnique({
        where: { userId_day: { userId: session.userId, day: wordle.days_since_launch } }
      });

      const hidden = await prisma.hiddenUser.findMany({
        where: { hiddenById: session.userId },
        select: { hiddenUserId: true },
      });

      const serverStats = session.user.serverId ? await getServerStats(session.user.serverId, wordle.days_since_launch) : null;

      return Response.json({
        wordle,
        signedIn: true,
        serverId: session.user.serverId,
        completion,
        stats: userStats,
        globalStats,
        serverStats,
        hiddenUserIds: hidden.map((h) => h.hiddenUserId),
      });
    }
  },

  "/api/game/live": {
    async GET(req: BunRequest<"/api/game/live">, server: Server<undefined>) {
      server.timeout(req, 0);

      const session = await getSession(req);
      if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });
      if (!session.user.serverId) return Response.json({ error: "No linked serverId" }, { status: 400 }); // UI should not send if serverId is null
      const serverId = session.user.serverId;
      const userId = session.userId;

      const day = (await getTodaysWordle()).days_since_launch;
      const players = await getLivePlayers(serverId, day, userId);

      const encoder = new TextEncoder();
      let cleanup = () => {};

      const stream = new ReadableStream({
        async start(controller) {
          const send = (event: LiveEvent) => controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
          send({ type: "snapshot", players });

          // Already scoped to this server + day, so only skip your own updates
          const unsubscribe = await subscribeLive(serverId, day, (playerId, player) => {
            if (playerId !== userId) send({ type: "player", player});
          });

          // Comment lines keep proxies from closing an idle connection
          const ping = setInterval(() => controller.enqueue(encoder.encode(": ping\n\n")), 25_000);
          connectLive(serverId, day, userId);

          let closed = false;
          cleanup = () => {
            if (closed) return;
            closed = true;
            unsubscribe();
            clearInterval(ping);
            disconnectLive(serverId, day, userId);
            try {
              controller.close()
            } catch {
              // swallow error, already closed by client
            }
          };
          req.signal.addEventListener("abort", () => cleanup());
        },
        cancel() {
          cleanup();
        },
      });

      return new Response(stream, {
        headers: {
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-cache, no-transform",
          Connection: "keep-alive",
          "X-Accel-Buffering": "no", // stop nginx from buffering the stream
        },
      });
    },

    // Reports how many letters the current user has typed into their row
    async POST(req: BunRequest<"/api/game/live">) {
      const session = await getSession(req);
      if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });
      const serverId = session.user.serverId;
      if (!serverId) return new Response(null, { status: 204 }); // nobody to tell

      const { day, typing } = await parseBody(req, LiveTypingSchema);

      await publishTyping(serverId, day, session.userId, typing);
      return new Response(null, { status: 204 });
    },
  }
}