"use client";

import { useEffect, useState } from "react";
import { Wordle } from "@/types/nytimes";
import { Completion, GlobalStats, Stats } from "@/types/game";
import { getShareText } from "@/core/wordle";
import { useWordle } from "@/hooks/useWordle";
import { useLivePlayers, useReportTyping } from "@/hooks/useLive";
import { LivePlayers } from "@/components/Live/LivePlayers";
import { Header } from "@/components/Navigation/Header";
import { Board } from "@/components/Game/Board";
import { Keyboard } from "@/components/Game/Keyboard";
import { Toasts } from "@/components/Toasts";
import { HelpModal } from "@/components/Modals/HelpModal";
import { StatsModal } from "@/components/Modals/StatsModal";
import { LoginModal } from "@/components/Modals/LoginModal";

type ModalName = "login" | "help" | "stats" | null;

type GameProps = {
  wordle: Wordle;
  signedIn: boolean;
  completion: Completion | null;
  stats: Stats;
  globalStats: GlobalStats;
};

export function Game({ wordle, signedIn, completion, stats, globalStats }: GameProps) {
  const [modal, setModal] = useState<ModalName>(signedIn ? null : "login");
  const game = useWordle(wordle, {
    completion,
    initialStats: stats,
    initialGlobalStats: globalStats,
    onComplete: () => setModal("stats"),
    inputDisabled: modal !== null,
  });

  const livePlayers = useLivePlayers(signedIn);
  useReportTyping(
    wordle.days_since_launch,
    game.current.length,
    signedIn && game.status === "playing",
  );

  // On first load, greet new players or show results for an already finished game.
  useEffect(() => {
    if (modal === "login") return;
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

  const closeModal = () => setModal(null);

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
      <HelpModal open={modal === "help"} onClose={closeModal} wordle={wordle} />
      <StatsModal
        open={modal === "stats"}
        onClose={closeModal}
        stats={game.stats}
        globalStats={game.globalStats}
        status={game.status}
        guessCount={game.guesses.length}
        onShare={share}
      />
    </div>
  );
}
