import { Wordle } from "@/types/nytimes";

export async function getTodaysWordle(): Promise<Wordle> {
  const res = await fetch(`https://www.nytimes.com/svc/wordle/v2/2026-09-30.json`, {
    method: 'GET',
    headers: { "User-Agent": "Wordle-Proxy" }
  });

  const data: Wordle = await res.json();

  return data;
}