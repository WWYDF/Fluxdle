import type { LetterState } from "@/core/wordle";

// Only colours and counts are shared — never letters, which would give away the answer.
export type LivePlayer = {
  username: string, // unique, so it doubles as the key
  avatarUrl: string | null,
  rows: LetterState[][], // one entry per submitted guess
  typing: number, // letters typed in the next row
  finished: boolean,
  won: boolean | null,
}

export type LiveEvent =
  | { type: "snapshot", players: LivePlayer[] }
  | { type: "player", player: LivePlayer }
