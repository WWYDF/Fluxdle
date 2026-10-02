"use client";

import { useEffect, useRef } from "react";
import { useAnimate } from "framer-motion";
import { LetterState, WORD_LENGTH } from "@/core/wordle";
import { Tile } from "@/components/Tile";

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
    <div ref={scope} className="grid grid-cols-5 gap-1.25 perspective-[1000px]">
      {Array.from({ length: WORD_LENGTH }, (_, i) => (
        <Tile
          key={i}
          index={i}
          letter={letters[i]}
          state={evaluation?.[i] ?? (letters[i] ? "tbd" : "empty")}
          bounce={bounce}
        />
      ))}
    </div>
  );
}
