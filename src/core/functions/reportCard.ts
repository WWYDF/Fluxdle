// A daily progress message posted through the Fluxer Bot.
// The first guess of the day posts it, and later guesses edit that same message to point at a fresh board image.

import { evaluateGuess, type LetterState } from "@/core/wordle";
import { prisma } from "../plugins/prisma";
import { appLogger } from "../plugins/logger";
import { renderReportCard } from "../bot/images";
import { fluxerBot } from "../bot/bot";

const logger = appLogger("ReportCard");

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

/** Everyone in `serverId` who has guessed on `day`, finished players first, then by fewest guesses. */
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
  /** Keyed by `${serverId}:${day}` so each server's report is debounced on its own. */
  timers: Map<string, ReturnType<typeof setTimeout>>;
  /** Sends run one at a time so two can't both post a server's first message of the day. */
  chain: Promise<void>;
};

// On globalThis so pending timers survive `bun --hot` reloads.
const g = globalThis as typeof globalThis & { wordleReportCard?: Queue };
const queue = (g.wordleReportCard ??= { timers: new Map(), chain: Promise.resolve() });

/** Schedules a refresh of `serverId`'s progress message for `day`. Safe to call on every guess. */
export function queueReportCard(day: number, serverId: string) {
  const key = `${serverId}:${day}`;
  if (queue.timers.has(key)) return;

  queue.timers.set(
    key,
    setTimeout(() => {
      queue.timers.delete(key);
      queue.chain = queue.chain
        .then(() => sendReportCard(day, serverId))
        .catch((err) => logger.error(`Report card failed for ${key}:`, err));
    }, DEBOUNCE_MS),
  );
}

async function sendReportCard(day: number, serverId: string) {
  const url = Bun.env.BUN_PUBLIC_SITE_URL!;
  const server = await prisma.server.findUnique({ where: { id: serverId }, select: { channelId: true } });
  if (!server) return; // server was removed since the guess was queued

  const players = await getReportCardPlayers(day, serverId);
  const finished = players.filter((p) => p.finished).length;
  const content = `**Day #${day.toLocaleString()}** · ${finished}/${players.length} finished (**[Click to Play](<${url}?serverId=${serverId}>)**)`;
  const files = [{ name: "report.png", data: await renderReportCard(players) }];

  const client = await fluxerBot();
  const existing = await prisma.reportCard.findUnique({ where: { serverId_day: { serverId, day } } });

  // Recent message in the same channel: swap its image in place.
  if (
    existing &&
    existing.channelId === server.channelId &&
    Date.now() - existing.editedAt.getTime() < REPOST_AFTER_MS
  ) {
    try {
      await client.rest.patch(`/channels/${existing.channelId}/messages/${existing.messageId}`, {
        body: { content, attachments: [] }, // drop the old image, the upload below replaces it
        files,
      });
      await prisma.reportCard.update({
        where: { serverId_day: { serverId, day } },
        data: { editedAt: new Date() },
      });
      return;
    } catch (err) {
      // Deleted by someone, or Fluxer won't replace attachments on edit: post a new one instead.
      logger.warn(`Couldn't edit report for ${serverId}:${day}, reposting`, err);
    }
  }

  // Remove the old message so the channel only ever has one current report for the day.
  if (existing) {
    await client.deleteMessage(existing.channelId, existing.messageId).catch(() => {});
  }

  const msg = await client.sendMessage(server.channelId, { content, files });

  await prisma.reportCard.upsert({
    where: { serverId_day: { serverId, day } },
    create: { serverId, day, channelId: server.channelId, messageId: msg.id },
    update: { channelId: server.channelId, messageId: msg.id, editedAt: new Date() },
  });
}