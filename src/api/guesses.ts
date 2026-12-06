import { parseBody } from "@/core/plugins/parser";
import type { BunRequest } from "bun";
import { CastGuessSchema } from "./schemas";
import { getSession } from "@/core/auth";
import { prisma } from "@/core/plugins/prisma";
import { HttpError } from "@/core/functions/utilities";
import { validGuess } from "@/core/wordlist";
import { MAX_GUESSES } from "@/core/wordle";
import { getGlobalStats, getUserStats, incrementGamesPlayed, refreshWinRate } from "@/core/functions/stats";


export const guessRoutes = {
  "/api/guess": {

    // Record Guess
    // Index is how many guesses the client had before this one (mismatch means guess desync -> reject)
    async POST(req: BunRequest<"/api/guess">) {
      const session = await getSession(req);
      if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });

      const { day, index, guess } = await parseBody(req, CastGuessSchema);
      const cached = await prisma.cachedWords.findFirst({ where: { days_since_launch: day } });
      if (!cached) throw new HttpError(400, `No cached word for day ${day}`);

      const solution = cached.solution.toLowerCase();
      if (guess !== solution && validGuess(guess)) throw new HttpError(400, `${guess} not in word list`);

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
        create: { userId: session.userId, day, word: solution, guesses, finished, won: finished ? won : null },
        update: { guesses, finished, won: finished ? won : null },
      });

      // (live updates section)
      //
      // (live updates section)

      if (!finished) {
        await saveGuess;
        // void broadcast();
        return { stats: null, global: null }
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
      // void broadcast();
      await refreshWinRate();

      // add server to this later
      const [userStats, globalStats] = await Promise.all([
        getUserStats(session.userId, day),
        getGlobalStats(),
      ]);
      
      return { userStats, globalStats }
    }
  }
}