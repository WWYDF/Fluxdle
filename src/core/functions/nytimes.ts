import { appLogger } from "../plugins/logger";
import { prisma } from "../plugins/prisma";
import { HttpError } from "@/core/functions/utilities";

const logger = appLogger('NYTimes');

type Wordle = {
  id: number,
  solution: string, // the word
  print_date: string, // "YYYY-MM-DD"
  days_since_launch: number,
  editor: string,
}

/** Today's date in the configured time zone, as YYYY-MM-DD (the format NYT's endpoint expects). */
function todayInTz(timeZone = process.env.TZ ?? "America/New_York") {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" })
      .formatToParts(new Date())
      .map((p) => [p.type, p.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export async function refreshWordle() {
  try {
    const today = todayInTz();

    const res = await fetch(`https://www.nytimes.com/svc/wordle/v2/${today}.json`, {
      method: 'GET',
      headers: { "User-Agent": "Wordle-Fluxer" }
    });
    if (!res.ok) throw new HttpError(res.status, { error: res.statusText, hint: "Failed to reach NYTimes" });

    const data: Wordle = await res.json();
    const word = {
      solution: data.solution,
      print_date: data.print_date,
      days_since_launch: data.days_since_launch,
      editor: data.editor,
    };

    // If already exists, just throw
    await prisma.cachedWords.create({
      data: { id: data.id, ...word }
    });

    logger.success(`Successfully refreshed Wordle for ${today}`);
    return;
  } catch (e) {
    logger.error("Failed to reach NYTimes or add to the Database:", e);
    return;
  }
}