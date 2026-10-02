import { getTodaysWordle } from "@/core/upstream";
import { Game } from "@/components/Game";

// Fetch on every request so the puzzle isn't frozen at build time.
export const dynamic = "force-dynamic";

export default async function Home() {
  const wordle = await getTodaysWordle();

  return <Game wordle={wordle} />;
}
