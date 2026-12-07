"use client";

import { BackspaceIcon } from "@phosphor-icons/react";
import { type LetterState } from "@/core/wordle";
import { Key } from "@/components/Game/Key";

const ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"] as const;

type KeyboardProps = {
  onKey: (key: string) => void;
  keyStates: Record<string, LetterState>;
};

export function Keyboard({ onKey, keyStates }: KeyboardProps) {
  const letterKeys = (row: string) =>
    [...row].map((letter) => (
      <Key key={letter} value={letter} state={keyStates[letter]} onPress={onKey} />
    ));

  return (
    <div className="mx-auto flex w-full max-w-125 flex-col gap-2 px-2 pb-10" aria-label="Keyboard">
      <div className="flex gap-1.5">{letterKeys(ROWS[0])}</div>
      <div className="flex gap-1.5">
        <div className="flex-[0.5]" />
        {letterKeys(ROWS[1])}
        <div className="flex-[0.5]" />
      </div>
      <div className="flex gap-1.5">
        <Key value="enter" wide onPress={onKey} />
        {letterKeys(ROWS[2])}
        <Key value="backspace" wide label="Backspace" onPress={onKey}>
          <BackspaceIcon size={24} />
        </Key>
      </div>
      {/* Padding only: lets you line letters up, but a guess with spaces can't be submitted. */}
      <div className="flex gap-1.5">
        <Key value=" " wide label="Space" onPress={onKey}>
          Space (cannot be submitted)
        </Key>
      </div>
    </div>
  );
}
