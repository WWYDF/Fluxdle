"use client";

import { motion } from "framer-motion";
import { LetterState, MAX_GUESSES, TileState, WORD_LENGTH } from "@/core/wordle";

const STATE_CLASSES: Record<TileState, string> = {
  empty: "border border-tile-empty",
  tbd: "border border-tile-tbd bg-tile-tbd/40",
  correct: "bg-correct",
  present: "bg-present",
  absent: "bg-absent",
};

type MiniBoardProps = {
  rows: LetterState[][];
  typing: number;
  finished: boolean;
};

export function MiniBoard({ rows, typing, finished }: MiniBoardProps) {
  return (
    <div className="grid grid-rows-6 gap-0.5" aria-hidden>
      {Array.from({ length: MAX_GUESSES }, (_, r) => {
        const submitted = r < rows.length;
        const isTypingRow = r === rows.length && !finished;

        return (
          <div key={r} className="grid grid-cols-5 gap-0.5">
            {Array.from({ length: WORD_LENGTH }, (_, c) => {
              const state: TileState = submitted
                ? rows[r][c]
                : isTypingRow && c < typing
                  ? "tbd"
                  : "empty";

              return (
                <motion.div
                  // Keyed on state so each keystroke or reveal remounts the square and replays a small pop.
                  key={`${c}-${state}`}
                  initial={state === "empty" ? false : { scale: 0.4 }}
                  animate={{ scale: 1 }}
                  transition={{ type: "spring", stiffness: 600, damping: 25, delay: submitted ? c * 0.06 : 0 }}
                  className={`size-2 rounded-[1px] ${STATE_CLASSES[state]}`}
                />
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
