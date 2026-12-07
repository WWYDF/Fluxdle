"use client";

import { type LetterState, MAX_GUESSES, type TileState, WORD_LENGTH } from "@/core/wordle";
import { Tile } from "@/components/Game/Tile";

type MiniBoardProps = {
  rows: LetterState[][];
  typing: number;
  finished: boolean;
};

/** A tiny copy of another player's board, using the same Tile so typing pops and new guesses flip. */
export function MiniBoard({ rows, typing, finished }: MiniBoardProps) {
  return (
    // 5 x 10px squares + 4 x 3px gaps = 62px wide.
    <div className="grid grid-rows-6 gap-0.75" aria-hidden>
      {Array.from({ length: MAX_GUESSES }, (_, r) => {
        const row = rows[r];
        const isTypingRow = r === rows.length && !finished;

        return (
          <div key={r} className="grid grid-cols-5 gap-0.75">
            {Array.from({ length: WORD_LENGTH }, (_, c) => {
              const state: TileState = row?.[c] ?? (isTypingRow && c < typing ? "tbd" : "empty");

              return <Tile key={c} index={c} state={state} size="mini" />;
            })}
          </div>
        );
      })}
    </div>
  );
}
