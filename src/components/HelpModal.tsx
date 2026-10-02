"use client";

import { format, parseISO } from "date-fns";
import { TileState } from "@/core/wordle";
import { Wordle } from "@/types/nytimes";
import { Modal } from "@/components/Modal";
import { Tile } from "@/components/Tile";

const EXAMPLES: { word: string; index: number; state: TileState; text: string }[] = [
  { word: "wordy", index: 0, state: "correct", text: "is in the word and in the correct spot." },
  { word: "light", index: 1, state: "present", text: "is in the word but in the wrong spot." },
  { word: "rogue", index: 3, state: "absent", text: "is not in the word in any spot." },
];

type HelpModalProps = {
  open: boolean;
  onClose: () => void;
  wordle: Wordle;
};

export function HelpModal({ open, onClose, wordle }: HelpModalProps) {
  return (
    <Modal open={open} onClose={onClose} title="How To Play">
      <p className="mb-3 text-lg">Guess the Wordle in 6 tries.</p>
      <ul className="mb-5 list-disc space-y-1 pl-5">
        <li>Each guess must be a valid 5-letter word.</li>
        <li>The color of the tiles will change to show how close your guess was to the word.</li>
      </ul>

      <h3 className="mb-3 font-bold">Examples</h3>
      <div className="space-y-4">
        {EXAMPLES.map(({ word, index, state, text }) => (
          <div key={word}>
            <div className="mb-1.5 flex gap-1">
              {[...word].map((letter, i) => (
                <Tile key={i} size="small" letter={letter} state={i === index ? state : "tbd"} />
              ))}
            </div>
            <p className="text-sm">
              <strong className="uppercase">{word[index]}</strong> {text}
            </p>
          </div>
        ))}
      </div>

      <p className="mt-6 border-t border-border pt-4 text-sm text-muted">
        Puzzle #{wordle.days_since_launch} for{" "}
        {format(parseISO(wordle.print_date), "MMMM d, yyyy")}, edited by {wordle.editor}.
      </p>
    </Modal>
  );
}
