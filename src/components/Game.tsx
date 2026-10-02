"use client";

import { useEffect, useState } from "react";
import { Wordle } from "@/types/nytimes";
import { Completion, Stats } from "@/types/game";
import { getShareText } from "@/core/wordle";
import { useWordle } from "@/hooks/useWordle";
import { Header } from "@/components/Header";
import { Board } from "@/components/Board";
import { Keyboard } from "@/components/Keyboard";
import { Toasts } from "@/components/Toasts";
import { HelpModal } from "@/components/HelpModal";
import { StatsModal } from "@/components/StatsModal";
import { UsernameModal } from "@/components/UsernameModal";

type ModalName = "username" | "help" | "stats" | null;

type GameProps = {
  wordle: Wordle;
  /** Null until the user has picked one. */
  username: string | null;
  completion: Completion | null;
  stats: Stats;
};

export function Game({ wordle, username, completion, stats }: GameProps) {
  const [modal, setModal] = useState<ModalName>(username ? null : "username");
  const game = useWordle(wordle, {
    completion,
    initialStats: stats,
    onComplete: () => setModal("stats"),
    inputDisabled: modal !== null,
  });

  // Once saved progress is restored, greet new players or show results for a finished game.
  // Deliberately keyed on `loaded` only, so this runs once rather than on every status change.
  useEffect(() => {
    if (!game.loaded || modal === "username") return;
    if (game.isNewPlayer) setModal("help");
    else if (game.status !== "playing") setModal("stats");
  }, [game.loaded]);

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
      <Header onHelp={() => setModal("help")} onStats={() => setModal("stats")} />

      <main className="flex min-h-0 flex-1 flex-col">
        {/* Remount once storage loads so restored rows appear without replaying the flip. */}
        <Board
          key={game.loaded ? "loaded" : "initial"}
          guesses={game.guesses}
          current={game.current}
          solution={game.solution}
          shakeKey={game.shakeKey}
          bounceRow={game.bounceRow}
        />
        <Keyboard onKey={game.pressKey} keyStates={game.keyStates} />
      </main>

      <Toasts toasts={game.toasts} />
      <UsernameModal open={modal === "username"} onCreated={() => setModal("help")} />
      <HelpModal open={modal === "help"} onClose={closeModal} wordle={wordle} />
      <StatsModal
        open={modal === "stats"}
        onClose={closeModal}
        stats={game.stats}
        status={game.status}
        guessCount={game.guesses.length}
        onShare={share}
      />
    </div>
  );
}
