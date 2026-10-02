export type Stats = {
  played: number,
  wins: number,
  currentStreak: number,
  maxStreak: number,
  distribution: number[], // index i = wins in i + 1 guesses
}

export type GlobalStats = {
  gamesPlayed: number,
  winRate: number, // percent, 0–100
  daysPlayed: number,
  streak: number,
  bestStreak: number,
  lastPlayed: string | null, // ISO date; null before anyone has finished a game
}

export type Completion = {
  guesses: string[],
  finished: boolean,
  won: boolean | null, // null until finished
}
