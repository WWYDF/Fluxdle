import { Client, GatewayIntents } from "fluxer.ts";
import { appLogger } from "../plugins/logger";
import { onMessage } from "./message";

const logger = appLogger("Bot");

// `bun --hot` re-runs modules on save; without this guard each reload opens another gateway connection.
const g = globalThis as { fluxerBot?: Client };

export async function fluxerBot() {
  if (g.fluxerBot) return g.fluxerBot;

  const client = new Client({
    intents: GatewayIntents.Guilds | GatewayIntents.GuildMessages | GatewayIntents.MessageContent,
  });
  g.fluxerBot = client;

  client.on("ready", (user, guilds) => logger.info(`Connected as ${user.username} in ${guilds.length} servers!`));

  // Servers are added with "@bot register" (see message.ts), which records who registered them.
  client.on("messageCreate", (message) => {
    onMessage(client, message).catch((e) => logger.error("Message handler failed", e));
  });

  await client.login(Bun.env.FLUXER_BOT_TOKEN!);
  return client;
}