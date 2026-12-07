"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import {
  getKeyStates,
  MAX_GUESSES,
  REVEAL_DURATION,
  WIN_MESSAGES,
  WORD_LENGTH,
  type GameStatus,
} from "@/core/wordle";
import type { Completion, GlobalStats, Stats } from "../functions/stats";
import type { Wordle } from "../functions/nytimes";
import { validGuess } from "../wordlist";

export type Toast = { id: number; message: string };

const EMPTY_STATS: Stats = {
  played: 0,
  wins: 0,
  currentStreak: 0,
  maxStreak: 0,
  distribution: Array(MAX_GUESSES).fill(0),
};

type Options = {
  /** Today's game from the database, finished or not, if there is one. */
  completion: Completion | null;
  /** Null when signed out; treated as a player with no games. */
  initialStats: Stats | null;
  initialGlobalStats: GlobalStats;
  /** Called once the final row has finished revealing (and bouncing, on a win). */
  onComplete?: () => void;
  /** Stops physical keyboard input, e.g. while a modal is open. */
  inputDisabled?: boolean;
  /** Null when the user isn't linked to a server */
  initialServerStats: GlobalStats | null;
};

export function useWordle(
  wordle: Wordle,
  { completion, initialStats, initialGlobalStats, initialServerStats, onComplete, inputDisabled }: Options,
) {
  const solution = wordle.solution.toLowerCase();
  const day = wordle.days_since_launch;

  const [guesses, setGuesses] = useState<string[]>(completion?.guesses ?? []);
  const [current, setCurrent] = useState("");
  const [status, setStatus] = useState<GameStatus>(
    completion?.finished ? (completion.won ? "won" : "lost") : "playing",
  );
  const [stats, setStats] = useState<Stats>(initialStats ?? EMPTY_STATS);
  const [globalStats, setGlobalStats] = useState<GlobalStats>(initialGlobalStats);
  const [serverStats, setServerStats] = useState<GlobalStats | null>(initialServerStats);
  const isNewPlayer = !completion && (initialStats?.played ?? 0) === 0;

  const [revealing, setRevealing] = useState(false);
  const [shakeKey, setShakeKey] = useState(0);
  const [bounceRow, setBounceRow] = useState<number | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastId = useRef(0);

  // Guesses are saved one at a time, in order, so a slow request can't let a later guess overtake it.
  const saveQueue = useRef<Promise<unknown>>(Promise.resolve());

  function showToast(message: string, duration: number | null = 1000) {
    const id = ++toastId.current;
    setToasts((t) => [{ id, message }, ...t]);
    if (duration !== null) {
      setTimeout(() => setToasts((t) => t.filter((toast) => toast.id !== id)), duration);
    }
  }

  const canType = status === "playing" && !revealing;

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

    if (current.length < WORD_LENGTH || current.includes(" ")) {
      setShakeKey((k) => k + 1);
      showToast("Not enough letters");
      return;
    }

    // Always accept the solution, in case it's newer than the word list.
    if (!validGuess(current) && current !== solution) {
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
    // Saves while the row flips, so final stats are usually ready by the time the modal opens.
    saveQueue.current = saveQueue.current
      .then(async () => {
        const res = await fetch("/api/game/guess", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ day, index: guesses.length, guess: current }),
        });
        if (!res.ok) throw new Error(`Saving guess failed: ${res.status}`);
        // Both are only sent once the game is finished.
        return (await res.json()) as { userStats?: Stats | null; globalStats?: GlobalStats | null; serverStats?: GlobalStats | null; };
      })
      .then(({ userStats, globalStats: global, serverStats: server }) => {
        if (userStats) setStats(userStats);
        if (global) setGlobalStats(global);
        if (server) setServerStats(server);
      })
      .catch(() => showToast("Couldn't save your guess. Try refreshing.", 3000));

    setTimeout(() => {
      setRevealing(false);
      setStatus(nextStatus);

      if (nextStatus === "won") {
        setBounceRow(nextGuesses.length - 1);
        showToast(WIN_MESSAGES[nextGuesses.length - 1] ?? "Solved!", 2000);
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
    else if (key === " ") addLetter(" "); // visual padding only (cannot be submitted)
    else if (/^[a-z]$/i.test(key)) addLetter(key);
  }

  const onKeyDown = useEffectEvent((e: KeyboardEvent) => {
    // Typing in a text field (e.g. Notes) shouldn't also play the game.
    if (e.target instanceof HTMLElement && e.target.closest("input, textarea, [contenteditable]")) return;
    
    if (inputDisabled || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === " ") e.preventDefault(); // Space would otherwise scroll or "click"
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
    globalStats,
    serverStats,
    isNewPlayer,
    shakeKey,
    bounceRow,
    keyStates,
    toasts,
    showToast,
    pressKey,
  };
}
