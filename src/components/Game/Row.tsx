"use client";

import { useEffect, useRef } from "react";
import { useAnimate } from "framer-motion";
import { type LetterState, WORD_LENGTH } from "@/core/wordle";
import { Tile } from "@/components/Game/Tile";

type RowProps = {
  letters: string;
  /** Present once the row has been submitted. */
  evaluation?: LetterState[];
  /** Incrementing this shakes the row, if it is the active one. */
  shakeKey?: number;
  isActive?: boolean;
  bounce?: boolean;
};

export function Row({ letters, evaluation, shakeKey = 0, isActive = false, bounce = false }: RowProps) {
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const lastShake = useRef(shakeKey);

  useEffect(() => {
    if (shakeKey === lastShake.current) return;
    lastShake.current = shakeKey;
    if (isActive) {
      animate(scope.current, { x: [0, -6, 6, -6, 6, -3, 3, 0] }, { duration: 0.5 });
    }
  }, [shakeKey, isActive, animate, scope]);

  return (
    <div ref={scope} className="grid grid-cols-5 gap-1.25">
      {Array.from({ length: WORD_LENGTH }, (_, i) => {
        // A padding space looks like an empty tile, so letters typed after it sit in the right column.
        const letter = letters[i]?.trim() || undefined;
        return (
          <Tile
            key={i}
            index={i}
            letter={letter}
            state={evaluation?.[i] ?? (letter ? "tbd" : "empty")}
            bounce={bounce}
            space={letters[i] === " "}
          />
        );
      })}
    </div>
  );
}
