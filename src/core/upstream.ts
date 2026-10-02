import { Wordle } from "@/types/nytimes";
import { prisma } from "@/core/prisma";
import { rolloverGlobalStats } from "@/core/globalStats";

export async function getTodaysWordle(): Promise<Wordle> {

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const latest = await prisma.cachedWords.findFirst({
    where: { createdAt: { gte: startOfToday } },
    orderBy: { createdAt: 'desc' },
  });

  if (!latest) {

    const res = await fetch(`https://www.nytimes.com/svc/wordle/v2/2026-09-30.json`, {
      method: 'GET',
      headers: { "User-Agent": "Wordle-Proxy" }
    });

    const data: Wordle = await res.json();

    await prisma.cachedWords.create({ data: {
      id: data.id,
      solution: data.solution,
      print_date: data.print_date,
      days_since_launch: data.days_since_launch,
      editor: data.editor
    }});

    // First request of a new day: roll the day-based global stats over. Not worth failing the page for.
    await rolloverGlobalStats(data.days_since_launch).catch((err) =>
      console.error("Global stats rollover failed", err),
    );

    return data;
  } else {
    return latest as Wordle;
  }
}