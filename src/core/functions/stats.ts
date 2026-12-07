import { Prisma } from "../../../prisma/client";
import { prisma } from "../plugins/prisma";
import { MAX_GUESSES } from "../wordle";

export type Stats = {
  played: number,
  wins: number,
  currentStreak: number,
  maxStreak: number,
  distribution: number[], // index i = wins in i + 1 guesses
}

export type GlobalStats = {
  gamesPlayed: number,
  winRate: number, // percent, 0-100
  daysPlayed: number,
  streak: number,
  bestStreak: number,
  lastPlayed: string | null, // ISO date; null before anyone has finished a game
  today: DayDistribution,
}

export type Completion = {
  guesses: string[],
  finished: boolean,
  won: boolean | null, // null until finished
}

export type DayDistribution = {
  distribution: number[], // index i = wins in i + 1 guesses
  lost: number,
}

// GlobalStats is a single row.
const ID = 1;

export async function getGlobalStats(today: number): Promise<GlobalStats> {
  const [row, todayDistribution] = await Promise.all([
    await prisma.globalStats.findUnique({ where: { id: ID } }),
    getDayDistribution(today),
  ]);
  return {
    gamesPlayed: row?.gamesPlayed ?? 0,
    winRate: row?.winRate ?? 0,
    daysPlayed: row?.daysPlayed ?? 0,
    streak: row?.streak ?? 0,
    bestStreak: row?.bestStreak ?? 0,
    lastPlayed: row && row.gamesPlayed > 0 ? row.lastPlayed.toISOString() : null,
    today: todayDistribution,
  };
}

/** Counts one finished game. Returned unawaited so it can join the completion's transaction. */
export function incrementGamesPlayed() {
  const now = new Date();
  return prisma.globalStats.upsert({
    where: { id: ID },
    create: { id: ID, gamesPlayed: 1, lastPlayed: now },
    update: { gamesPlayed: { increment: 1 }, lastPlayed: now },
  });
}

/** Recounted rather than nudged, so rounding never drifts. */
export async function refreshWinRate() {
  const [finished, won] = await Promise.all([
    prisma.completions.count({ where: { finished: true } }),
    prisma.completions.count({ where: { finished: true, won: true } }),
  ]);

  await prisma.globalStats.update({
    where: { id: ID },
    data: { winRate: finished ? Math.round((won / finished) * 100) : 0 },
  });
}

/** Streaks over a sorted list of distinct days. The current streak only counts if the latest day is today or yesterday. */
function dayStreaks(days: number[], today: number) {
  let run = 0;
  let bestStreak = 0;
  let prev: number | undefined;
  for (const day of days) {
    run = prev !== undefined && day === prev + 1 ? run + 1 : 1;
    bestStreak = Math.max(bestStreak, run);
    prev = day;
  }
  const last = days.at(-1);
  return { streak: last !== undefined && today - last <= 1 ? run : 0, bestStreak };
}

/**
 * Runs when a new day's word is first fetched.
 * Day-based stats are recomputed from every past day with at least one finished game,
 * so a day nobody visited the site is still handled correctly, and running twice is harmless.
 */
export async function rolloverGlobalStats(today: number) {
  const days = (
    await prisma.completions.findMany({
      where: { finished: true, day: { lt: today } },
      distinct: ["day"],
      select: { day: true },
      orderBy: { day: "asc" },
    })
  ).map((c) => c.day);

  const { streak, bestStreak } = dayStreaks(days, today);

  const data = { daysPlayed: days.length, streak, bestStreak };
  await prisma.globalStats.upsert({
    where: { id: ID },
    create: { id: ID, ...data },
    update: data,
  });
}

export async function getUserStats(userId: string, today: number) {
  const [user, completions] = await Promise.all([
    prisma.user.findUnique({
      where: { fluxerId: userId },
      select: { currentStreak: true, bestStreak: true }
    }),
    prisma.completions.findMany({
      // in progress games don't count until finished
      where: { userId, finished: true },
      select: { day: true, guesses: true, won: true },
      orderBy: { day: 'desc' },
    }),
  ]);

  const distribution = Array(MAX_GUESSES).fill(0);
  for (const c of completions) {
    if (c.won) distribution[c.guesses.length - 1]++;
  }

  // The stored streak only counts if the last finished puzzle was today's or yesterday's
  const lastDay = completions[0]?.day;
  const streakAlive = lastDay !== undefined && today - lastDay <= 1;

  return {
    played: completions.length,
    wins: completions.filter((c) => c.won).length,
    currentStreak: streakAlive ? (user?.currentStreak ?? 0) : 0,
    maxStreak: user?.bestStreak ?? 0,
    distribution,
  }
}

/** Same shape as GlobalStats, but counted live from one server's finished games. */
export async function getServerStats(serverId: string, today: number): Promise<GlobalStats> {
  const where = { serverId, finished: true };

  const [gamesPlayed, wins, latest, dayRows, todayDistribution] = await Promise.all([
    prisma.completions.count({ where }),
    prisma.completions.count({ where: { ...where, won: true } }),
    prisma.completions.aggregate({ where, _max: { finishedAt: true } }),
    // One row per day anyone in the server finished: at most one per day, however many members
    prisma.completions.findMany({ where, distinct: ["day"], select: { day: true }, orderBy: { day: "asc" } }),
    getDayDistribution(today, serverId),
  ]);

  const days = dayRows.map((row) => row.day);

  return {
    gamesPlayed,
    winRate: gamesPlayed ? Math.round((wins / gamesPlayed) * 100) : 0,
    daysPlayed: days.length,
    ...dayStreaks(days, today),
    lastPlayed: latest._max.finishedAt?.toISOString() ?? null,
    today: todayDistribution,
  };
}

/** How everyone (or one server) did on `day`. The database does the counting, so only a handful of rows come back. */
async function getDayDistribution(day: number, serverId?: string): Promise<DayDistribution> {
  const rows = await prisma.$queryRaw<{ guesses: number; won: boolean; count: bigint }[]>`
    SELECT cardinality("guesses") AS "guesses", "won", COUNT(*) AS "count"
    FROM "Completions"
    WHERE "day" = ${day} AND "finished" = true
    ${serverId ? Prisma.sql`AND "serverId" = ${serverId}` : Prisma.empty}
    GROUP BY 1, 2
  `;

  const distribution: number[] = Array(MAX_GUESSES).fill(0);
  let lost = 0;
  for (const row of rows) {
    // COUNT(*) comes back as a bigint
    if (row.won) distribution[row.guesses - 1] = (distribution[row.guesses - 1] ?? 0) + Number(row.count)
      else lost += Number(row.count);
  }

  return { distribution, lost }
}