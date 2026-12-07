"use client";

import { useEffect, useRef, useState } from "react";
import { useAnimate } from "framer-motion";
import { FLIP_DURATION, FLIP_STAGGER, type TileState } from "@/core/wordle";

const STATE_CLASSES: Record<TileState, string> = {
  empty: "border-tile-empty",
  tbd: "border-tile-tbd text-foreground",
  correct: "border-correct bg-correct text-white",
  present: "border-present bg-present text-white",
  absent: "border-absent bg-absent text-white",
};

const SIZE_CLASSES = {
  // Fills its grid cell; the font scales with the Board's container.
  board: "h-full w-full border-2 text-[min(2rem,10cqw,8cqh)]",
  small: "size-9 border-2 text-xl",
  // Letterless squares for other players' boards; typed squares just get the tbd border, like the main board.
  mini: "size-2.5 border",
};

type TileProps = {
  letter?: string;
  state: TileState;
  /** Position in the row, used to stagger the flip and bounce. */
  index?: number;
  bounce?: boolean;
  size?: keyof typeof SIZE_CLASSES;
  space?: boolean;
};

const isRevealed = (state: TileState) => state !== "empty" && state !== "tbd";

export function Tile({ letter, state, index = 0, bounce = false, size = "board", space = false }: TileProps) {
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const prevState = useRef(state);
  const prevSpace = useRef(space);

  useEffect(() => {
    const prev = prevState.current;
    const wasSpace = prevSpace.current;
    prevState.current = state;
    prevSpace.current = space;

    // Pop when something is typed into the tile: a letter, or a padding space.
    if ((prev === "empty" && state === "tbd") || (!wasSpace && space)) {
      animate(scope.current, { scale: [1, 1.12, 1] }, { duration: 0.1 });
    } else if (!isRevealed(prev) && isRevealed(state)) {
      animate(
        scope.current,
        // No perspective, so the flip reads as a flat vertical squash like NYT's.
        { rotateX: [0, 90, 0] },
        {
          duration: FLIP_DURATION / 1000,
          delay: (index * FLIP_STAGGER) / 1000,
          ease: ["easeIn", "easeOut"],
        },
      );
    }
  }, [state, space, index, animate, scope]);

  useEffect(() => {
    if (!bounce) return;
    animate(
      scope.current,
      { y: [0, -30, 5, -15, 2, 0] },
      { duration: 0.8, delay: index * 0.1, ease: "easeOut" },
    );
  }, [bounce, index, animate, scope]);

  // Swap colours exactly when the tile is edge-on, halfway through its flip. Only tiles that
  // mount unrevealed ever flip; ones restored already revealed (e.g. on reload) skip the delay,
  // otherwise a late-applied stylesheet would show them colourless until the delay ran out.
  const [canFlip] = useState(() => !isRevealed(state));
  const colorDelay = index * FLIP_STAGGER + FLIP_DURATION / 2;
  const transition = canFlip && isRevealed(state)
    ? `background-color 0s ${colorDelay}ms, border-color 0s ${colorDelay}ms, color 0s ${colorDelay}ms`
    : undefined;

  return (
    <div
      ref={scope}
      style={{ transition }}
      className={`flex select-none items-center justify-center font-bold uppercase leading-none ${SIZE_CLASSES[size]} ${STATE_CLASSES[state]} ${
        space ? "border-dashed border-tile-tbd" : ""
      }`}
      aria-label={space ? "space" : letter ? `${letter}, ${state === "tbd" ? "not submitted" : state}` : "empty"}
    >
      {letter}
    </div>
  );
}
