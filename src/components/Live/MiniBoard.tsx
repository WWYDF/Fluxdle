"use client";

import { LetterState, MAX_GUESSES, TileState, WORD_LENGTH } from "@/core/wordle";
import { Tile } from "@/components/Game/Tile";

type MiniBoardProps = {
  rows: LetterState[][];
  typing: number;
  finished: boolean;
};

/** A tiny copy of another player's board, using the same Tile so typing pops and new guesses flip. */
export function MiniBoard({ rows, typing, finished }: MiniBoardProps) {
  return (
    // 5 × 10px squares + 4 × 3px gaps = 62px wide.
    <div className="grid grid-rows-6 gap-0.75" aria-hidden>
      {Array.from({ length: MAX_GUESSES }, (_, r) => {
        const submitted = r < rows.length;
        const isTypingRow = r === rows.length && !finished;

        return (
          <div key={r} className="grid grid-cols-5 gap-0.75">
            {Array.from({ length: WORD_LENGTH }, (_, c) => {
              const state: TileState = submitted
                ? rows[r][c]
                : isTypingRow && c < typing
                  ? "tbd"
                  : "empty";

              return <Tile key={c} index={c} state={state} size="mini" />;
            })}
          </div>
        );
      })}
    </div>
  );
}
