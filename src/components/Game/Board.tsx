"use client";

import { evaluateGuess, MAX_GUESSES } from "@/core/wordle";
import { Row } from "@/components/Game/Row";

type BoardProps = {
  guesses: string[];
  current: string;
  solution: string;
  shakeKey: number;
  bounceRow: number | null;
};

export function Board({ guesses, current, solution, shakeKey, bounceRow }: BoardProps) {
  return (
    // Sized against its container so the board never pushes the keyboard off screen.
    <div className="flex min-h-0 flex-1 items-center justify-center p-3 @container-size">
      <div className="grid aspect-5/6 w-[min(350px,100cqw,calc(100cqh*5/6))] grid-rows-6 gap-1.25">
        {Array.from({ length: MAX_GUESSES }, (_, i) => {
          const submitted = i < guesses.length;
          return (
            <Row
              key={i}
              letters={submitted ? guesses[i] : i === guesses.length ? current : ""}
              evaluation={submitted ? evaluateGuess(guesses[i], solution) : undefined}
              shakeKey={shakeKey}
              isActive={i === guesses.length}
              bounce={bounceRow === i}
            />
          );
        })}
      </div>
    </div>
  );
}
