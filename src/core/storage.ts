// Only today's in-progress board lives in localStorage; finished games and stats are in the database.

const GAME_KEY = "wordle:game";

export type SavedGame = {
  printDate: string;
  guesses: string[];
};

export function loadGame(printDate: string): SavedGame | null {
  try {
    const raw = localStorage.getItem(GAME_KEY);
    const game = raw ? (JSON.parse(raw) as SavedGame) : null;
    return game?.printDate === printDate ? game : null;
  } catch {
    return null;
  }
}

export function saveGame(game: SavedGame) {
  try {
    localStorage.setItem(GAME_KEY, JSON.stringify(game));
  } catch {
    // Storage can be full or disabled (private mode); the game still works without it.
  }
}
