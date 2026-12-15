// In-memory realtime state, one "room" per server per day. Nothing here needs to survive a restart:
// submitted guesses are re-seeded from the database, and typing is ephemeral.

import { prisma } from "../plugins/prisma";
import { evaluateGuess, type LetterState } from "../wordle";

// Only colours and counts are shared (never letters)
export type LivePlayer = {
  id: string, // Fluxer user ID: what hiddenuser stores
  username: string, // unique, so it doubles as the key
  avatarUrl: string | null,
  rows: LetterState[][], // one entry per submitted guess
  typing: number, // letters typed in the next row
  finished: boolean,
  won: boolean | null,
  online: boolean,
}

export type LiveEvent =
  | { type: "snapshot", players: LivePlayer[] }
  | { type: "player", player: LivePlayer };

type Listener = (userId: string, player: LivePlayer) => void;

type Room = {
  /** `${serverId}:${day}`, so a room can find its players' entries in hub.connections. */
  key: string,
  day: number;
  /** Keyed by userId. Only players who have typed or guessed are in here. */
  players: Map<string, LivePlayer>;
  listeners: Set<Listener>;
  seeding: Promise<void>;
};

type Hub = {
  /** Keyed by `${serverId}:${day}`: players only see their own server, and timezones put people on different days. */
  rooms: Map<string, Room>;
  /** Open streams per `${roomKey}|${userId}`, so typing can be cleared when someone's last tab closes. */
  connections: Map<string, number>;
};

// On globalThis so it survives `bun --hot` reloads.
const g = globalThis as typeof globalThis & { wordleLive?: Hub };
const hub = (g.wordleLive ??= { rooms: new Map(), connections: new Map() });

const roomKey = (serverId: string, day: number) => `${serverId}:${day}`;
const isOnline = (room: Room, userId: string) => hub.connections.has(`${room.key}|${userId}`);

/** Gets or creates a room, loading that server's boards for the day from the database once. */
async function getRoom(serverId: string, day: number): Promise<Room> {
  const key = roomKey(serverId, day);
  let room = hub.rooms.get(key);

  if (!room) {
    const created: Room = { key, day, players: new Map(), listeners: new Set(), seeding: Promise.resolve() };
    created.seeding = prisma.completions
      .findMany({
        where: { day, serverId },
        include: { user: { select: { username: true, avatarUrl: true } } },
      })
      .then((completions) => {
        for (const c of completions) {
          // Anything that arrived while seeding is newer than the database copy.
          if (created.players.has(c.userId)) continue;
          created.players.set(c.userId, {
            id: c.userId,
            username: c.user.username,
            avatarUrl: c.user.avatarUrl,
            rows: c.guesses.map((guess) => evaluateGuess(guess, c.word)),
            typing: 0,
            finished: c.finished,
            won: c.won,
            online: isOnline(created, c.userId),
          });
        }
      })
      .catch((err) => {
        hub.rooms.delete(key); // retry on the next call
        throw err;
      });

    room = created;
    hub.rooms.set(key, room);
  }

  await room.seeding;
  return room;
}

async function getPlayer(room: Room, userId: string): Promise<LivePlayer | null> {
  const existing = room.players.get(userId);
  if (existing) return existing;

  const user = await prisma.user.findUnique({
    where: { fluxerId: userId },
    select: { username: true, avatarUrl: true },
  });
  if (!user) return null;

  // Another update may have added them while we awaited.
  if (!room.players.has(userId)) {
    room.players.set(userId, {
      id: userId,
      ...user,
      rows: [],
      typing: 0,
      finished: false,
      won: null,
      online: isOnline(room, userId),
    });
  }
  return room.players.get(userId)!;
}

/** Merges into the latest copy, since another update may have landed while the caller awaited. */
function update(room: Room, userId: string, changes: Partial<LivePlayer>) {
  const current = room.players.get(userId);
  if (!current) return;
  const next = { ...current, ...changes };
  room.players.set(userId, next);
  for (const listener of room.listeners) listener(userId, next);
}

/** Everyone in the room except the asking player. Anyone in here has typed or guessed today, so they stay listed. */
export async function getLivePlayers(serverId: string, day: number, exceptUserId: string): Promise<LivePlayer[]> {
  const room = await getRoom(serverId, day);
  return [...room.players]
    .filter(([userId]) => userId !== exceptUserId)
    .map(([, p]) => p);
}

/** Calls `listener` on every change in that room. Returns the unsubscribe function. */
export async function subscribeLive(serverId: string, day: number, listener: Listener) {
  const room = await getRoom(serverId, day);
  room.listeners.add(listener);
  return () => void room.listeners.delete(listener);
}

/** Call after a guess is saved. */
export async function publishGuess(
  serverId: string,
  day: number,
  userId: string,
  guesses: string[],
  solution: string,
  finished: boolean,
  won: boolean | null,
) {
  const room = await getRoom(serverId, day);
  if (!(await getPlayer(room, userId))) return;
  update(room, userId, {
    rows: guesses.map((guess) => evaluateGuess(guess, solution)),
    typing: 0,
    finished,
    won,
  });
}

export async function publishTyping(serverId: string, day: number, userId: string, typing: number) {
  const room = await getRoom(serverId, day);
  const player = await getPlayer(room, userId);
  if (!player || player.finished || player.typing === typing) return;
  update(room, userId, { typing });
}

/** When someone's first tab opens, mark them online for everyone watching. */
export function connectLive(serverId: string, day: number, userId: string) {
  const key = `${roomKey(serverId, day)}|${userId}`;
  const count = hub.connections.get(key) ?? 0;
  hub.connections.set(key, count + 1);
  if (count > 0) return; // already online in another tab

  const room = hub.rooms.get(roomKey(serverId, day));
  if (room?.players.has(userId)) update(room, userId, { online: true });
}

/** When someone's last tab closes, mark them offline and drop their half-typed row. */
export function disconnectLive(serverId: string, day: number, userId: string) {
  const key = `${roomKey(serverId, day)}|${userId}`;
  const remaining = (hub.connections.get(key) ?? 1) - 1;
  if (remaining > 0) {
    hub.connections.set(key, remaining);
    return;
  }

  hub.connections.delete(key);
  const room = hub.rooms.get(roomKey(serverId, day));
  if (room?.players.has(userId)) update(room, userId, { online: false, typing: 0 });
}

/** For account deletion: forget the user in every room, so newly opened boards no longer list them. */
export function removeLivePlayer(userId: string) {
  for (const room of hub.rooms.values()) room.players.delete(userId);
  for (const key of hub.connections.keys()) {
    if (key.endsWith(`|${userId}`)) hub.connections.delete(key);
  }
}

/** For the midnight cron: forget rooms older than `oldestDay` (timezones keep yesterday's alive a while). */
export function pruneLiveRooms(oldestDay: number) {
  for (const [key, room] of hub.rooms) {
    if (room.day < oldestDay && room.listeners.size === 0) hub.rooms.delete(key);
  }
}