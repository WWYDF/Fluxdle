import { GameStatus, MAX_GUESSES } from "@/core/wordle";

const GAME_KEY = "wordle:game";
const STATS_KEY = "wordle:stats";

export type SavedGame = {
  printDate: string;
  guesses: string[];
  status: GameStatus;
};

export type Stats = {
  played: number;
  wins: number;
  currentStreak: number;
  maxStreak: number;
  /** Index i holds the number of wins in i + 1 guesses. */
  distribution: number[];
  /** `days_since_launch` of the last finished puzzle, used to detect broken streaks. */
  lastCompletedDay: number | null;
};

export const EMPTY_STATS: Stats = {
  played: 0,
  wins: 0,
  currentStreak: 0,
  maxStreak: 0,
  distribution: Array(MAX_GUESSES).fill(0),
  lastCompletedDay: null,
};

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be full or disabled (private mode); the game still works without it.
  }
}

export function loadGame(printDate: string): SavedGame | null {
  const game = read<SavedGame>(GAME_KEY);
  return game?.printDate === printDate ? game : null;
}

export function saveGame(game: SavedGame) {
  write(GAME_KEY, game);
}

export function loadStats(day: number): Stats {
  const stats = read<Stats>(STATS_KEY) ?? EMPTY_STATS;

  // A streak survives only if yesterday's (or today's) puzzle was finished.
  const missedADay = stats.lastCompletedDay === null || day - stats.lastCompletedDay > 1;
  return missedADay ? { ...stats, currentStreak: 0 } : stats;
}

export function recordResult(day: number, won: boolean, guessCount: number): Stats {
  const stats = loadStats(day);
  if (stats.lastCompletedDay === day) return stats;

  const currentStreak = won ? stats.currentStreak + 1 : 0;
  const distribution = [...stats.distribution];
  if (won) distribution[guessCount - 1]++;

  const next: Stats = {
    played: stats.played + 1,
    wins: stats.wins + (won ? 1 : 0),
    currentStreak,
    maxStreak: Math.max(stats.maxStreak, currentStreak),
    distribution,
    lastCompletedDay: day,
  };

  write(STATS_KEY, next);
  return next;
}
