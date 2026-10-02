import { prisma } from "@/core/prisma";
import { MAX_GUESSES } from "@/core/wordle";
import { Stats } from "@/types/game";

export async function getStats(userId: string, today: number): Promise<Stats> {
  const [user, completions] = await Promise.all([
    prisma.user.findUnique({
      where: { fluxerId: userId },
      select: { currentStreak: true, bestStreak: true },
    }),
    prisma.completions.findMany({
      // In-progress games don't count until they're finished.
      where: { userId, finished: true },
      select: { day: true, guesses: true, won: true },
      orderBy: { day: "desc" },
    }),
  ]);

  const distribution = Array(MAX_GUESSES).fill(0);
  for (const c of completions) {
    if (c.won) distribution[c.guesses.length - 1]++;
  }

  // The stored streak only counts if the last finished puzzle was today's or yesterday's.
  const lastDay = completions[0]?.day;
  const streakAlive = lastDay !== undefined && today - lastDay <= 1;

  return {
    played: completions.length,
    wins: completions.filter((c) => c.won).length,
    currentStreak: streakAlive ? (user?.currentStreak ?? 0) : 0,
    maxStreak: user?.bestStreak ?? 0,
    distribution,
  };
}
