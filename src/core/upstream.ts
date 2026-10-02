import { Wordle } from "@/types/nytimes";
import { prisma } from "@/core/prisma";
import { rolloverGlobalStats } from "@/core/globalStats";

/** Today's date in the configured time zone, as YYYY-MM-DD (the format NYT's endpoint expects). */
function todayInTz(timeZone = process.env.TZ ?? "America/New_York") {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" })
      .formatToParts(new Date())
      .map((p) => [p.type, p.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export async function getTodaysWordle(): Promise<Wordle> {
  const today = todayInTz();

  const cached = await prisma.cachedWords.findFirst({ where: { print_date: today } });
  if (cached) return cached as Wordle;

  const res = await fetch(`https://www.nytimes.com/svc/wordle/v2/${today}.json`, {
    method: 'GET',
    headers: { "User-Agent": "Wordle-Proxy" }
  });
  if (!res.ok) throw new Error(`NYT Wordle request for ${today} failed: ${res.status}`);

  const data: Wordle = await res.json();
  const word = {
    solution: data.solution,
    print_date: data.print_date,
    days_since_launch: data.days_since_launch,
    editor: data.editor
  };

  // Upsert so two requests racing at midnight don't collide on the primary key.
  await prisma.cachedWords.upsert({
    where: { id: data.id },
    create: { id: data.id, ...word },
    update: word,
  });

  // First request of a new day: roll the day-based global stats over. It recomputes from
  // scratch, so a racing duplicate run is harmless. Not worth failing the page for.
  await rolloverGlobalStats(data.days_since_launch).catch((err) =>
    console.error("Global stats rollover failed", err),
  );

  return data;
}
