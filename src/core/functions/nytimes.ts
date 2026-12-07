import { appLogger } from "../plugins/logger";
import { prisma } from "../plugins/prisma";
import { HttpError, todayInTz, tomorrowInTz } from "@/core/functions/utilities";

const logger = appLogger('NYTimes');

export type Wordle = {
  id: number,
  solution: string, // the word
  print_date: string, // "YYYY-MM-DD"
  days_since_launch: number,
  editor: string,
}

export async function refreshWordle(date: string) {
  try {
    const res = await fetch(`https://www.nytimes.com/svc/wordle/v2/${date}.json`, {
      method: 'GET',
      headers: { "User-Agent": "Wordle-Fluxer" }
    });
    if (!res.ok) throw new HttpError(res.status, "Failed to reach NYTimes");

    const data: Wordle = await res.json();
    const word = {
      solution: data.solution,
      print_date: data.print_date,
      days_since_launch: data.days_since_launch,
      editor: data.editor,
    };

    // If already exists, just "update"
    await prisma.cachedWords.upsert({
      where: { id: data.id },
      create: { id: data.id, ...word },
      update: word,
    });

    logger.success(`Successfully refreshed Wordle for ${date}`);
    return;
  } catch (e) {
    logger.error("Failed to reach NYTimes or add to the Database:", e);
    return;
  }
}

/** In order to be compatible with timezones, we cache today and tomrrow */
export async function ensureTodayAndTmrw() {
  const today = todayInTz();
  const tomorrow = tomorrowInTz();

  const dbToday = await prisma.cachedWords.findFirst({ where: { print_date: today } });
  const dbTmrw = await prisma.cachedWords.findFirst({ where: { print_date: tomorrow } });

  if (!dbToday) await refreshWordle(today);
  if (!dbTmrw) await refreshWordle(tomorrow);
}

/** Passes TZ from the Browser to get the USER's current wordle (just like how NYT works) - **CALL FROM API, NOT CSR** */
export async function getTodaysWordle(timezone?: string) {
  const today = todayInTz(timezone);

  const wordle = await prisma.cachedWords.findFirst({ where: { print_date: today } });
  return wordle!;
}