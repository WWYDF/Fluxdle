"use server";

import { prisma } from "@/core/prisma";
import { requireUserId } from "@/core/session";
import { getStats } from "@/core/stats";
import { MAX_GUESSES } from "@/core/wordle";
import { WORDS } from "@/core/words";
import { Stats } from "@/types/game";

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
 * Saves a finished game and updates the streak. The result is worked out here
 * from the cached solution rather than trusted from the client.
 */
export async function recordCompletion(day: number, guesses: string[]): Promise<Stats> {
  const userId = await requireUserId();

  const cached = await prisma.cachedWords.findFirst({ where: { days_since_launch: day } });
  if (!cached) throw new Error(`No cached word for day ${day}`);
  const solution = cached.solution.toLowerCase();

  const solvedAt = guesses.indexOf(solution);
  const won = solvedAt !== -1;
  const isValid =
    guesses.length > 0 &&
    guesses.length <= MAX_GUESSES &&
    guesses.every((g) => g === solution || WORDS.has(g)) &&
    // A win must end on the solution; a loss must use every guess.
    (won ? solvedAt === guesses.length - 1 : guesses.length === MAX_GUESSES);
  if (!isValid) throw new Error("Invalid or unfinished game");

  const existing = await prisma.completions.findUnique({
    where: { userId_day: { userId, day } },
  });

  if (!existing) {
    const [user, yesterday] = await Promise.all([
      prisma.user.findUniqueOrThrow({ where: { fluxerId: userId } }),
      prisma.completions.findUnique({
        where: { userId_day: { userId, day: day - 1 } },
        select: { won: true },
      }),
    ]);

    const currentStreak = won ? (yesterday?.won ? user.currentStreak : 0) + 1 : 0;

    await prisma.$transaction([
      prisma.completions.create({
        data: { userId, day, word: solution, guesses, won },
      }),
      prisma.user.update({
        where: { fluxerId: userId },
        data: { currentStreak, bestStreak: Math.max(user.bestStreak, currentStreak) },
      }),
    ]);
  }

  return getStats(userId, day);
}
