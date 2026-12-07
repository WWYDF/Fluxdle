// A daily progress message posted through the Fluxer Bot.
// The first guess of the day posts it, and later guesses edit that same message to point at a fresh board image.

import { evaluateGuess, type LetterState } from "@/core/wordle";
import { prisma } from "../plugins/prisma";

const WEBHOOK_URL = process.env.FLUXER_WEBHOOK_URL?.replace(/\/+$/, "");
// The embed image has to be fetchable by Fluxer, which rejects localhost URLs outright,
// so in dev this needs to be a tunnel. Defaults to the origin of the OAuth redirect.
const PUBLIC_URL = process.env.PUBLIC_URL || process.env.FLUXER_REDIRECT_URI;
const PUBLIC_ORIGIN = PUBLIC_URL && new URL(PUBLIC_URL).origin;

/** Guesses landing within this window collapse into one edit, keeping well under webhook rate limits. */
const DEBOUNCE_MS = 5_000;
/** If the day's message hasn't been touched in this long, post a new one rather than editing it. */
const REPOST_AFTER_MS = 60 * 60 * 1000;

export type ReportCardPlayer = {
  username: string;
  avatarUrl: string | null;
  rows: LetterState[][];
  finished: boolean;
  won: boolean | null;
};

/** Everyone who has guessed on `day`, finished players first, then by fewest guesses. */
export async function getReportCardPlayers(day: number, serverId: string): Promise<ReportCardPlayer[]> {
  const completions = await prisma.completions.findMany({
    where: { day, guesses: { isEmpty: false }, serverId },
    include: { user: { select: { username: true, avatarUrl: true } } },
    orderBy: { createdAt: "asc" },
  });

  return completions
    .map((c) => ({
      username: c.user.username,
      avatarUrl: c.user.avatarUrl,
      rows: c.guesses.map((guess) => evaluateGuess(guess, c.word)),
      finished: c.finished,
      won: c.won,
    }))
    .sort((a, b) => Number(b.finished) - Number(a.finished) || a.rows.length - b.rows.length);
}

type Queue = {
  timers: Map<number, NodeJS.Timeout>;
  /** Sends run one at a time so two can't both post the day's first message. */
  chain: Promise<void>;
};

// On globalThis for the same reasons as the live hub: shared across server actions and dev reloads.
const g = globalThis as typeof globalThis & { wordleReport?: Queue };
const queue = (g.wordleReport ??= { timers: new Map(), chain: Promise.resolve() });

/** Schedules a refresh of `day`'s progress message. Safe to call on every guess. */
export function queueReportCard(day: number, serverId: string) {
  if (!PUBLIC_ORIGIN || queue.timers.has(day)) return;

  queue.timers.set(
    day,
    setTimeout(() => {
      queue.timers.delete(day);
      queue.chain = queue.chain
        .then(() => sendReportCard(day, serverId))
        .catch((err) => console.error("Daily report card failed:", err));
    }, DEBOUNCE_MS),
  );
}

async function sendReportCard(day: number, serverId: string) {
  const players = await getReportCardPlayers(day, serverId);
  const finished = players.filter((p) => p.finished).length;

  const body = JSON.stringify({
    embeds: [
      {
        title: `Wordle ${day.toLocaleString()}`,
        description: `${finished}/${players.length} finished`,
        color: 0x538d4e,
        // A new query string each time makes Fluxer fetch the image again instead of reusing its cached copy.
        image: { url: `${PUBLIC_ORIGIN}/api/report/${day}?v=${Date.now()}` },
        timestamp: new Date().toISOString(),
      },
    ],
  });
  const headers = { "Content-Type": "application/json" };

  const existing = await prisma.dailyReport.findUnique({ where: { day } });
  // After a quiet spell the old message has likely scrolled away, so start a fresh one instead.
  if (existing && Date.now() - existing.editedAt.getTime() < REPOST_AFTER_MS) {
    const res = await fetch(`${WEBHOOK_URL}/messages/${existing.messageId}`, { method: "PATCH", headers, body });
    if (res.ok) {
      await prisma.dailyReport.update({ where: { day }, data: { editedAt: new Date() } });
      return;
    }
    // Someone deleted the message; fall through and post a new one.
    if (res.status !== 404) throw new Error(`Webhook edit failed: ${res.status} ${await res.text()}`);
  }

  const res = await fetch(`${WEBHOOK_URL}?wait=true`, { method: "POST", headers, body });
  if (!res.ok) throw new Error(`Webhook post failed: ${res.status} ${await res.text()}`);
  const { id } = (await res.json()) as { id: string };

  await prisma.dailyReport.upsert({
    where: { day },
    create: { day, messageId: id },
    update: { messageId: id, editedAt: new Date() },
  });
}
