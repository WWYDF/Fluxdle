import { getTodaysWordle } from "@/core/upstream";
import { prisma } from "@/core/prisma";
import { getUserId } from "@/core/session";
import { getStats } from "@/core/stats";
import { getGlobalStats } from "@/core/globalStats";
import { MAX_GUESSES } from "@/core/wordle";
import { Game } from "@/components/Game/Game";

// Fetch on every request so the puzzle isn't frozen at build time.
export const dynamic = "force-dynamic";

export default async function Home() {
  const [wordle, userId] = await Promise.all([getTodaysWordle(), getUserId()]);
  const day = wordle.days_since_launch;

  if (!userId) {
    const stats = { played: 0, wins: 0, currentStreak: 0, maxStreak: 0, distribution: Array(MAX_GUESSES).fill(0) };
    const globalStats = await getGlobalStats();
    return <Game wordle={wordle} signedIn={false} completion={null} stats={stats} globalStats={globalStats} />;
  }

  const [completion, stats, globalStats] = await Promise.all([
    prisma.completions.findUnique({
      where: { userId_day: { userId, day } },
      select: { guesses: true, finished: true, won: true },
    }),
    getStats(userId, day),
    getGlobalStats(),
  ]);

  return <Game wordle={wordle} signedIn completion={completion} stats={stats} globalStats={globalStats} />;
}
