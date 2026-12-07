// Used to import old Wordle data to Bun rework
// Not needed for 99% of installs
// Setup new db in .env and run "bun regen" first

import { SQL } from "bun";
import type { Completions, ReportCard, User } from "../prisma/client";
import { prisma } from "./core/plugins/prisma";
import { input, password } from "@inquirer/prompts";

async function main() {
  console.clear();

  const old_database = await input({
    message: "Old Database Name: ",
    required: true,
  });

  const old_user = await input({
    message: "Old Database Username: ",
    required: true,
  });

  const old_password = await password({
    message: "Old Database Password: "
  });

  console.log('');
  console.log('Right Click the Server Icon, click "Copy community ID"');
  const serverId = await input({
    message: "Server ID: ",
    required: true,
  });

  console.log('');
  console.log('Right Click the Channel, click "Copy channel ID"');
  const channelId = await input({
    message: "Channel ID: ",
    required: true,
  });
  
  console.log('');
  console.log('Right Click your User, click "Copy user ID"');
  const adminID = await input({
    message: "Your User ID: ",
    required: true,
  });


  console.log("Connecting to old readonly database...");
  const oldDb = new SQL({ hostname: "localhost", port: 5432, database: old_database, username: old_user, password: old_password });

  console.log("Copying over data...");

  await doServers(serverId, channelId, adminID);
  await doUsers(oldDb, serverId);
  await doCompletions(oldDb, serverId);
  await doCachedWords(oldDb);
  await doReportCards(oldDb, serverId, channelId);
  await doGlobalStats(oldDb);
  
  console.log("Done!");
  process.exit(0);
}

async function doServers(serverId: string, channelId: string, adminID: string) {
  await prisma.server.create({
    data: {
      id: serverId,
      channelId,
      addedById: adminID
    },
  });
  console.log(`Registered Server with ID ${serverId} to channel ${channelId}.`);
}

async function doUsers(oldDb: SQL, serverId: string) {
  const oldArray = await oldDb`SELECT * FROM "User"` as OldUser[];
  const newArray: User[] = [];

  for (const user of oldArray) {
    console.log(`What is ${user.username}'s descriminator? (#0001)`);
    const descriminator = await input({
      message: `#`,
      required: true,
    });
    const newFmt: User = {
      fluxerId: user.fluxerId,
      username: user.username,
      descriminator,
      avatarUrl: user.avatarUrl,
      serverId,
      currentStreak: user.currentStreak,
      bestStreak: user.bestStreak,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
    newArray.push(newFmt);
  }

  const { count } = await prisma.user.createMany({ data: newArray, skipDuplicates: true });
  if (count < newArray.length) console.warn(`${newArray.length - count} users skipped.`);
  console.log(`Copied over ${count} users out of ${oldArray.length}`);
}

async function doCompletions(oldDb: SQL, serverId: string) {
  const oldArray = await oldDb`SELECT * FROM "Completions"` as OldCompletions[];
  const newArray: Completions[] = oldArray.map((c) => ({
    userId: c.userId,
    day: c.day,
    word: c.word,
    guesses: c.guesses,
    finished: c.finished,
    won: c.won,
    serverId,
    startedAt: c.createdAt,
    finishedAt: null
  }));

  const { count } = await prisma.completions.createMany({ data: newArray, skipDuplicates: true });
  if (count < newArray.length) console.warn(`${newArray.length - count} completions skipped.`);
  console.log(`Copied over ${count} completions out of ${oldArray.length}`);
}

async function doCachedWords(oldDb: SQL) {
  const oldArray = await oldDb`SELECT * FROM "CachedWords"` as OldCachedWords[];

  const { count } = await prisma.cachedWords.createMany({ data: oldArray, skipDuplicates: true });
  console.log(`Copied over ${count} cached words out of ${oldArray.length}`);
}

async function doReportCards(oldDb: SQL, serverId: string, channelId: string) {
  const oldArray = await oldDb`SELECT * FROM "DailyReport"` as OldDailyReport[];
  const newArray: ReportCard[] = oldArray.map((c) => ({
    day: c.day,
    serverId,
    channelId,
    messageId: c.messageId,
    editedAt: c.editedAt,
    createdAt: c.createdAt
  }));

  const { count } = await prisma.reportCard.createMany({ data: newArray, skipDuplicates: true });
  if (count < newArray.length) console.warn(`${newArray.length - count} report cards skipped.`);
  console.log(`Copied over ${count} report cards out of ${oldArray.length}`);
}

async function doGlobalStats(oldDb: SQL) {
  const oldArray = await oldDb`SELECT * FROM "GlobalStats"` as OldGlobalStats[];

  const { count } = await prisma.globalStats.createMany({ data: oldArray, skipDuplicates: true });
  console.log(`Copied over ${count} global stats out of ${oldArray.length} (should be 1)`);
}

// Legacy types:
type OldCompletions = {
  userId: string,
  day: number,
  word: string,
  guesses: string[],
  finished: boolean,
  won: boolean | null,
  createdAt: Date,
}

type OldUser = {
  fluxerId: string,
  username: string,
  avatarUrl: string | null,
  wordles: OldCompletions[],
  currentStreak: number,
  bestStreak: number,
  createdAt: Date,
  updatedAt: Date,
}

type OldCachedWords = {
  id: number,
  solution: string,
  print_date: string,
  days_since_launch: number,
  editor: string,
  createdAt: Date,
}

type OldDailyReport = {
  day: number,
  messageId: string,
  editedAt: Date,
  createdAt: Date,
}

type OldGlobalStats = {
  id: number,
  streak: number,
  bestStreak: number,
  lastPlayed: Date,
  daysPlayed: number,
  gamesPlayed: number,
  winRate: number,
}

main();