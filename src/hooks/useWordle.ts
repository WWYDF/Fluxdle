"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Wordle } from "@/types/nytimes";
import { Completion, Stats } from "@/types/game";
import { loadGame, saveGame } from "@/core/storage";
import { recordCompletion } from "@/core/actions";
import {
  GameStatus,
  getKeyStates,
  MAX_GUESSES,
  REVEAL_DURATION,
  WIN_MESSAGES,
  WORD_LENGTH,
} from "@/core/wordle";
import { WORDS } from "@/core/words";

export type Toast = { id: number; message: string };

type Options = {
  /** Today's finished game from the database, if there is one. */
  completion: Completion | null;
  initialStats: Stats;
  /** Called once the final row has finished revealing (and bouncing, on a win). */
  onComplete?: () => void;
  /** Stops physical keyboard input, e.g. while a modal is open. */
  inputDisabled?: boolean;
};

export function useWordle(
  wordle: Wordle,
  { completion, initialStats, onComplete, inputDisabled }: Options,
) {
  const solution = wordle.solution.toLowerCase();
  const day = wordle.days_since_launch;

  const [guesses, setGuesses] = useState<string[]>(completion?.guesses ?? []);
  const [current, setCurrent] = useState("");
  const [status, setStatus] = useState<GameStatus>(
    completion ? (completion.won ? "won" : "lost") : "playing",
  );
  const [stats, setStats] = useState<Stats>(initialStats);
  const [loaded, setLoaded] = useState(false);
  const [isNewPlayer, setIsNewPlayer] = useState(false);

  const [revealing, setRevealing] = useState(false);
  const [shakeKey, setShakeKey] = useState(0);
  const [bounceRow, setBounceRow] = useState<number | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastId = useRef(0);

  // A finished game comes from the database; an in-progress one is restored from
  // localStorage, which is only available after mount.
  useEffect(() => {
    const saved = completion ? null : loadGame(wordle.print_date);
    if (saved) setGuesses(saved.guesses);

    setIsNewPlayer(!completion && !saved && initialStats.played === 0);
    setLoaded(true);
  }, [wordle.print_date, completion, initialStats.played]);

  function showToast(message: string, duration: number | null = 1000) {
    const id = ++toastId.current;
    setToasts((t) => [{ id, message }, ...t]);
    if (duration !== null) {
      setTimeout(() => setToasts((t) => t.filter((toast) => toast.id !== id)), duration);
    }
  }

  const canType = loaded && status === "playing" && !revealing;

  function addLetter(letter: string) {
    if (!canType || current.length >= WORD_LENGTH) return;
    setCurrent(current + letter.toLowerCase());
  }

  function removeLetter() {
    if (!canType) return;
    setCurrent(current.slice(0, -1));
  }

  function submitGuess() {
    if (!canType) return;

    if (current.length < WORD_LENGTH) {
      setShakeKey((k) => k + 1);
      showToast("Not enough letters");
      return;
    }

    // Always accept the solution, in case it's newer than the word list.
    if (!WORDS.has(current) && current !== solution) {
      setShakeKey((k) => k + 1);
      showToast("Not in word list");
      return;
    }

    const nextGuesses = [...guesses, current];
    const won = current === solution;
    const nextStatus: GameStatus = won
      ? "won"
      : nextGuesses.length === MAX_GUESSES
        ? "lost"
        : "playing";

    setGuesses(nextGuesses);
    setCurrent("");
    setRevealing(true);
    saveGame({ printDate: wordle.print_date, guesses: nextGuesses });
    if (nextStatus !== "playing") {
      // Saves while the row flips, so stats are usually ready by the time the modal opens.
      recordCompletion(day, nextGuesses)
        .then(setStats)
        .catch(() => showToast("Couldn't save your result", 3000));
    }

    setTimeout(() => {
      setRevealing(false);
      setStatus(nextStatus);

      if (nextStatus === "won") {
        setBounceRow(nextGuesses.length - 1);
        showToast(WIN_MESSAGES[nextGuesses.length - 1], 2000);
        setTimeout(() => onComplete?.(), 2000);
      } else if (nextStatus === "lost") {
        showToast(solution.toUpperCase(), null);
        setTimeout(() => onComplete?.(), 1500);
      }
    }, REVEAL_DURATION);
  }

  function pressKey(key: string) {
    if (key === "enter") submitGuess();
    else if (key === "backspace") removeLetter();
    else if (/^[a-z]$/i.test(key)) addLetter(key);
  }

  const onKeyDown = useEffectEvent((e: KeyboardEvent) => {
    if (inputDisabled || e.ctrlKey || e.metaKey || e.altKey) return;
    pressKey(e.key.toLowerCase());
  });

  useEffect(() => {
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Keys only change colour once their row has finished flipping.
  const keyStates = getKeyStates(revealing ? guesses.slice(0, -1) : guesses, solution);

  return {
    solution,
    guesses,
    current,
    status,
    stats,
    loaded,
    isNewPlayer,
    shakeKey,
    bounceRow,
    keyStates,
    toasts,
    showToast,
    pressKey,
  };
}
