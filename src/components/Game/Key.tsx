"use client";

import { type ReactNode } from "react";
import { motion } from "framer-motion";
import { type LetterState } from "@/core/wordle";

const STATE_CLASSES: Record<LetterState | "unused", string> = {
  unused: "bg-key text-key-foreground",
  correct: "bg-correct text-white",
  present: "bg-present text-white",
  absent: "bg-absent text-white",
};

type KeyProps = {
  value: string;
  onPress: (value: string) => void;
  state?: LetterState;
  wide?: boolean;
  label?: string;
  children?: ReactNode;
  halfHeight?: boolean;
};

export function Key({ value, onPress, state, wide = false, label, children, halfHeight = false }: KeyProps) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.92 }}
      // Keep focus off the button so a physical Enter doesn't also "click" it.
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => onPress(value)}
      aria-label={label ?? value}
      className={`flex cursor-pointer select-none items-center justify-center rounded font-bold uppercase transition-colors ${
        wide ? "flex-[1.5] text-xs" : "flex-1 text-xl"
      } ${STATE_CLASSES[state ?? "unused"]} ${halfHeight ? 'h-10' : 'h-14'} `}
    >
      {children ?? value}
    </motion.button>
  );
}
