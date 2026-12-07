import type { Client, Message } from "fluxer.ts";
import { appLogger } from "../plugins/logger";
import { prisma } from "../plugins/prisma";

const logger = appLogger("Bot");

/** Handles "@bot <command>" messages. Anything that doesn't start by tagging the bot is ignored. */
export async function onMessage(client: Client, message: Message) {
  if (message.author.bot) return;
  if (!message.mentions.some((user) => user.id === client.user.id)) return;

  // Only treat it as a command when the tag comes first: "<@botId> register".
  const tag = new RegExp(`^<@!?${client.user.id}>\\s*`);
  if (!tag.test(message.content)) return;
  const command = message.content.replace(tag, "").trim().toLowerCase();

  switch (command) {
    case "register":
      return register(client, message);
    case "play":
      return play(client, message);
  }
}

async function register(client: Client, message: Message) {
  // fluxer.ts passes the raw gateway payload, which carries guild_id even though its Message type doesn't declare it.
  const guildId =
    (message as Message & { guild_id?: string | null }).guild_id ??
    client.channels.get(message.channel_id)?.guild_id;

  if (!guildId) {
    await client.replyTo(message, "Run this in a server, not a DM.");
    return;
  }

  const existing = await prisma.server.findUnique({ where: { id: guildId }, select: { id: true } });
  if (existing) {
    await client.replyTo(message, "This server is already registered.");
    return;
  }

  await prisma.server.create({ data: { id: guildId, addedById: message.author.id, channelId: message.channel_id } });
  logger.info(`Registered server ${guildId} (by ${message.author.id})`);
  await client.replyTo(message, `Registered! Members can now play and their results will count for this server. Just type "<@${client.user.id}> play" to play.`);
}

async function play(client: Client, message: Message) {
  const url = Bun.env.BUN_PUBLIC_SITE_URL!;
  // fluxer.ts passes the raw gateway payload, which carries guild_id even though its Message type doesn't declare it.
  const guildId =
    (message as Message & { guild_id?: string | null }).guild_id ??
    client.channels.get(message.channel_id)?.guild_id;

  if (!guildId) {
    await client.replyTo(message, "This server isn't registered yet. Tag me with `register` in a channel to register it to this server.");
    return;
  }

  const existing = await prisma.server.findUnique({ where: { id: guildId }, select: { id: true } });
  if (!existing) {
    await client.replyTo(message, "This server isn't registered yet. Tag me with `register` in a channel to register it to this server.");
    return;
  }

  await client.replyTo(message, `You can play anytime online here: [Open Link](${url}?serverId=${guildId})`);
}