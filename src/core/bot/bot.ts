import { Client, GatewayIntents } from "fluxer.ts";
import { appLogger } from "../plugins/logger";
import { prisma } from "../plugins/prisma";

const logger = appLogger("Bot");

// `bun --hot` re-runs modules on save; without this guard each reload opens another gateway connection.
const g = globalThis as { fluxerBot?: Client };

export async function fluxerBot() {
  if (g.fluxerBot) return g.fluxerBot;

  const client = new Client({ intents: GatewayIntents.Guilds | GatewayIntents.GuildMessages });
  g.fluxerBot = client;

  client.on("ready", (user, guilds) => logger.info(`Connected as ${user.username} in ${guilds.length} servers!`));

  // Fires when the bot joins a server
  client.on("guildCreate", async (guild) => {
    await prisma.server.upsert({
      where: { id: guild.id },
      create: { id: guild.id, addedById: "?" },
      update: {},
    });
  });

  await client.login(Bun.env.FLUXER_BOT_TOKEN!);
  return client;
}