import { useEffect, useState } from "react";
import { useWordle } from "@/core/hooks/useWordle";
import { getShareText } from "@/core/wordle";
import type { Wordle } from "@/core/functions/nytimes";
import type { Completion, GlobalStats, Stats } from "@/core/functions/stats";
import { Header } from "@/components/Navigation/Header";
import { Board } from "@/components/Game/Board";
import { Keyboard } from "@/components/Game/Keyboard";
import { Toasts } from "@/components/UI/Toasts";
import { HelpModal } from "@/components/Modals/HelpModal";
import { StatsModal } from "@/components/Modals/StatsModal";
import { LoginModal } from "@/components/Modals/LoginModal";
import { useLivePlayers, useReportTyping } from "@/core/hooks/useLive";
import { LivePlayers } from "@/components/Live/LivePlayers";

/** Shape of GET /api/game. The server reads the session cookie and fills in the user's parts. */
export type GameData = {
  wordle: Wordle,
  signedIn: boolean,
  serverId: string | null,
  completion: Completion | null,
  stats: Stats | null,
  globalStats: GlobalStats,
};

type ModalName = "login" | "help" | "stats" | null;

/** Loads today's puzzle plus the user's session-dependent state, then hands off to the game. */
export function Game() {
  const [data, setData] = useState<GameData | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    fetch(`/api/game?tz=${encodeURIComponent(tz)}`)
      .then((res) => {
        if (!res.ok) throw new Error(`GET /api/game ${res.status}`);
        return res.json() as Promise<GameData>;
      })
      .then(setData)
      .catch(() => setError(true));
  }, []);

  if (error) {
    return (
      <div className="flex h-dvh items-center justify-center p-4 text-center">
        Couldn't load today's puzzle. Try refreshing.
      </div>
    );
  }

  if (!data) return <div className="h-dvh" aria-busy="true" />;

  // useWordle seeds its state from these on mount, so it only renders once the data is here.
  return <GameView {...data} />;
}

function GameView({ wordle, signedIn, serverId, completion, stats, globalStats }: GameData) {
  const [modal, setModal] = useState<ModalName>(signedIn ? null : "login");

  const game = useWordle(wordle, {
    completion,
    initialStats: stats,
    initialGlobalStats: globalStats,
    onComplete: () => setModal("stats"),
    inputDisabled: modal !== null,
  });

  // Live boards are per server, so there's nothing to show or report without one.
  const live = signedIn && serverId !== null;
  const livePlayers = useLivePlayers(live);
  useReportTyping(wordle.days_since_launch, game.current.length, live && game.status === "playing");

  // First visit: show how to play. Coming back to a finished game: show the stats.
  useEffect(() => {
    if (!signedIn) return;
    if (game.isNewPlayer) setModal("help");
    else if (game.status !== "playing") setModal("stats");
  }, []);

  async function share() {
    const text = getShareText(game.guesses, game.solution, wordle.days_since_launch, game.status);
    try {
      await navigator.clipboard.writeText(text);
      game.showToast("Copied results to clipboard");
    } catch {
      game.showToast("Couldn't copy results");
    }
  }

  return (
    <div className="flex h-dvh flex-col">
      <Header signedIn={signedIn} onHelp={() => setModal("help")} onStats={() => setModal("stats")} />

      <main className="flex min-h-0 flex-1 flex-col">
        <LivePlayers players={livePlayers} />
        <Board
          guesses={game.guesses}
          current={game.current}
          solution={game.solution}
          shakeKey={game.shakeKey}
          bounceRow={game.bounceRow}
        />
        <Keyboard onKey={game.pressKey} keyStates={game.keyStates} />
      </main>

      <Toasts toasts={game.toasts} />

      <LoginModal open={modal === "login"} />
      <HelpModal open={modal === "help"} onClose={() => setModal(null)} wordle={wordle} />
      <StatsModal
        open={modal === "stats"}
        onClose={() => setModal(null)}
        stats={game.stats}
        globalStats={game.globalStats}
        status={game.status}
        guessCount={game.guesses.length}
        onShare={share}
      />
    </div>
  );
}

export default Game;
