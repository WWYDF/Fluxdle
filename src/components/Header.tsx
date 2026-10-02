"use client";

import { ChartBarIcon, QuestionIcon } from "@phosphor-icons/react";
import { IconButton } from "@/components/IconButton";

type HeaderProps = {
  onHelp: () => void;
  onStats: () => void;
};

export function Header({ onHelp, onStats }: HeaderProps) {
  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-border px-4">
      <h1 className="font-serif text-3xl font-bold tracking-tight">Wordle</h1>
      <nav className="flex items-center gap-1">
        <IconButton label="How to play" onClick={onHelp}>
          <QuestionIcon size={26} />
        </IconButton>
        <IconButton label="Statistics" onClick={onStats}>
          <ChartBarIcon size={26} />
        </IconButton>
      </nav>
    </header>
  );
}
