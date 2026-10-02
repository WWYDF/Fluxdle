import { getTodaysWordle } from "@/core/upstream";
import { prisma } from "@/core/prisma";
import { getUserId } from "@/core/session";
import { getStats } from "@/core/stats";
import { Game } from "@/components/Game";

// Fetch on every request so the puzzle isn't frozen at build time.
export const dynamic = "force-dynamic";

export default async function Home() {
  const [wordle, userId] = await Promise.all([getTodaysWordle(), getUserId()]);
  const day = wordle.days_since_launch;

  const [user, completion, stats] = await Promise.all([
    prisma.user.findUnique({ where: { fluxerId: userId }, select: { username: true } }),
    prisma.completions.findUnique({
      where: { userId_day: { userId, day } },
      select: { guesses: true, won: true },
    }),
    getStats(userId, day),
  ]);

  return (
    <Game
      wordle={wordle}
      username={user?.username ?? null}
      completion={completion}
      stats={stats}
    />
  );
}
