export type Stats = {
  played: number,
  wins: number,
  currentStreak: number,
  maxStreak: number,
  distribution: number[], // index i = wins in i + 1 guesses
}

export type Completion = {
  guesses: string[],
  finished: boolean,
  won: boolean | null, // null until finished
}
