"use server";

import { prisma } from "@/core/prisma";
import { requireUserId } from "@/core/session";
import { getStats } from "@/core/stats";
import { publishGuess } from "@/core/live";
import { queueReport } from "@/core/report";
import { getGlobalStats, incrementGamesPlayed, refreshWinRate } from "@/core/globalStats";
import { MAX_GUESSES } from "@/core/wordle";
import { WORDS } from "@/core/words";
import { GlobalStats, Stats } from "@/types/game";

export async function createUser(username: string): Promise<{ username?: string; error?: string }> {
  const userId = await requireUserId();
  const name = username.trim();

  if (!/^[a-zA-Z0-9_]{3,20}$/.test(name)) {
    return { error: "Use 3–20 letters, numbers, or underscores." };
  }

  const taken = await prisma.user.findUnique({ where: { username: name } });
  if (taken && taken.fluxerId !== userId) {
    return { error: "That username is taken." };
  }

  const user = await prisma.user.upsert({
    where: { fluxerId: userId },
    update: {},
    create: { fluxerId: userId, username: name },
  });

  return { username: user.username };
}

/**
 * Appends one guess to today's game so progress syncs across devices. The
 * result is worked out here from the cached solution rather than trusted from
 * the client. Returns fresh stats once the guess finishes the game.
 *
 * `index` is how many guesses the client had before this one; a mismatch means
 * another device (or a retried request) got there first, so the guess is rejected.
 */
export async function recordGuess(
  day: number,
  index: number,
  guess: string,
): Promise<{ stats: Stats | null; global: GlobalStats | null }> {
  const userId = await requireUserId();

  const cached = await prisma.cachedWords.findFirst({ where: { days_since_launch: day } });
  if (!cached) throw new Error(`No cached word for day ${day}`);
  const solution = cached.solution.toLowerCase();

  if (guess !== solution && !WORDS.has(guess)) throw new Error("Not in word list");

  const existing = await prisma.completions.findUnique({
    where: { userId_day: { userId, day } },
  });
  const previous = existing?.guesses ?? [];

  if (existing?.finished) throw new Error("Game already finished");
  if (previous.length !== index) throw new Error("Guesses out of sync");

  const guesses = [...previous, guess];
  const won = guess === solution;
  const finished = won || guesses.length === MAX_GUESSES;

  const saveGuess = prisma.completions.upsert({
    where: { userId_day: { userId, day } },
    create: { userId, day, word: solution, guesses, finished, won: finished ? won : null },
    update: { guesses, finished, won: finished ? won : null },
  });

  // Live updates are best-effort; a failure there shouldn't fail the guess.
  const broadcast = () => {
    queueReport(day);
    return publishGuess(day, userId, guesses, solution, finished, finished ? won : null).catch(() => {});
  };

  if (!finished) {
    await saveGuess;
    void broadcast();
    return { stats: null, global: null };
  }

  const [user, yesterday] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { fluxerId: userId } }),
    prisma.completions.findUnique({
      where: { userId_day: { userId, day: day - 1 } },
      select: { won: true },
    }),
  ]);

  const currentStreak = won ? (yesterday?.won ? user.currentStreak : 0) + 1 : 0;

  await prisma.$transaction([
    saveGuess,
    prisma.user.update({
      where: { fluxerId: userId },
      data: { currentStreak, bestStreak: Math.max(user.bestStreak, currentStreak) },
    }),
    incrementGamesPlayed(),
  ]);
  void broadcast();
  await refreshWinRate();

  const [stats, global] = await Promise.all([getStats(userId, day), getGlobalStats()]);
  return { stats, global };
}
