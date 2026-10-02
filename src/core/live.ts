// In-memory realtime state for today's puzzle. Nothing here needs to survive a
// restart: submitted guesses are re-seeded from the database, and typing is ephemeral.

import { prisma } from "@/core/prisma";
import { evaluateGuess } from "@/core/wordle";
import { LivePlayer } from "@/types/live";

type Listener = (day: number, userId: string, player: LivePlayer) => void;

type Hub = {
  day: number | null;
  /** Keyed by userId. Only players who have typed or guessed today are in here. */
  players: Map<string, LivePlayer>;
  /** Open live connections per userId, so typing can be cleared when someone leaves. */
  connections: Map<string, number>;
  listeners: Set<Listener>;
  seeding: Promise<void> | null;
};

// Kept on globalThis so route handlers and server actions share one hub, and it survives dev hot reloads.
const g = globalThis as typeof globalThis & { wordleLive?: Hub };
const hub = (g.wordleLive ??= {
  day: null,
  players: new Map(),
  connections: new Map(),
  listeners: new Set(),
  seeding: null,
});

/** Resets the hub when the day rolls over and loads that day's boards from the database once. */
function startDay(day: number): Promise<void> {
  if (hub.day === day && hub.seeding) return hub.seeding;

  hub.day = day;
  hub.players = new Map();
  hub.seeding = prisma.completions
    .findMany({
      where: { day },
      include: { user: { select: { username: true, avatarUrl: true } } },
    })
    .then((completions) => {
      for (const c of completions) {
        // Anything that arrived while seeding is newer than the database copy.
        if (hub.players.has(c.userId)) continue;
        hub.players.set(c.userId, {
          username: c.user.username,
          avatarUrl: c.user.avatarUrl,
          rows: c.guesses.map((guess) => evaluateGuess(guess, c.word)),
          typing: 0,
          finished: c.finished,
          won: c.won,
        });
      }
    })
    .catch((err) => {
      hub.seeding = null; // retry on the next call
      throw err;
    });

  return hub.seeding;
}

async function getPlayer(day: number, userId: string): Promise<LivePlayer | null> {
  await startDay(day);
  if (hub.day !== day) return null;

  const existing = hub.players.get(userId);
  if (existing) return existing;

  const user = await prisma.user.findUnique({
    where: { fluxerId: userId },
    select: { username: true, avatarUrl: true },
  });
  if (!user) return null;

  const player: LivePlayer = { ...user, rows: [], typing: 0, finished: false, won: null };
  hub.players.set(userId, hub.players.get(userId) ?? player);
  return hub.players.get(userId)!;
}

/** Merges into the latest copy, since another update may have landed while the caller awaited. */
function update(day: number, userId: string, changes: Partial<LivePlayer>) {
  const current = hub.players.get(userId);
  if (!current) return;
  const next = { ...current, ...changes };
  hub.players.set(userId, next);
  for (const listener of hub.listeners) listener(day, userId, next);
}

export async function getLivePlayers(day: number, exceptUserId: string): Promise<LivePlayer[]> {
  await startDay(day);
  return [...hub.players]
    .filter(([userId, p]) => userId !== exceptUserId && (p.rows.length > 0 || p.typing > 0))
    .map(([, p]) => p);
}

export function subscribeLive(listener: Listener) {
  hub.listeners.add(listener);
  return () => void hub.listeners.delete(listener);
}

export async function publishGuess(
  day: number,
  userId: string,
  guesses: string[],
  solution: string,
  finished: boolean,
  won: boolean | null,
) {
  const player = await getPlayer(day, userId);
  if (!player) return;
  update(day, userId, {
    rows: guesses.map((guess) => evaluateGuess(guess, solution)),
    typing: 0,
    finished,
    won,
  });
}

export async function publishTyping(day: number, userId: string, typing: number) {
  const player = await getPlayer(day, userId);
  if (!player || player.finished || player.typing === typing) return;
  update(day, userId, { typing });
}

export function connectLive(userId: string) {
  hub.connections.set(userId, (hub.connections.get(userId) ?? 0) + 1);
}

/** When someone's last tab closes, drop their half-typed row. */
export function disconnectLive(userId: string) {
  const remaining = (hub.connections.get(userId) ?? 1) - 1;
  if (remaining > 0) {
    hub.connections.set(userId, remaining);
    return;
  }

  hub.connections.delete(userId);
  const player = hub.players.get(userId);
  if (player && player.typing > 0 && hub.day !== null) {
    update(hub.day, userId, { typing: 0 });
  }
}
