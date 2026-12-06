export const WORD_LENGTH = 5;
export const MAX_GUESSES = 6;

/** How long each tile takes to flip, and the stagger between tiles (ms). */
export const FLIP_DURATION = 500;
export const FLIP_STAGGER = 300;
export const REVEAL_DURATION = FLIP_STAGGER * (WORD_LENGTH - 1) + FLIP_DURATION;

export type LetterState = "correct" | "present" | "absent";
export type TileState = "empty" | "tbd" | LetterState;
export type GameStatus = "playing" | "won" | "lost";

export const WIN_MESSAGES = [
  "Genius",
  "Magnificent",
  "Impressive",
  "Splendid",
  "Great",
  "Phew",
];

/**
 * Scores a guess against the solution.
 * Handles repeated letters the same way NYT does:
 * Exact matches are claimed first, then remaining letters are marked "present" only while unclaimed copies are left in the solution.
 */
export function evaluateGuess(guess: string, solution: string): LetterState[] {
  const result: LetterState[] = Array(WORD_LENGTH).fill("absent");
  const remaining: Record<string, number> = {};

  for (let i = 0; i < WORD_LENGTH; i++) {
    const letter = solution.charAt(i);
    if (guess.charAt(i) === letter) {
      result[i] = "correct";
    } else {
      remaining[letter] = (remaining[letter] ?? 0) + 1;
    }
  }

  for (let i = 0; i < WORD_LENGTH; i++) {
    if (result[i] === "correct") continue;
    const letter = guess.charAt(i);
    const left = remaining[letter];
    if (left) {
      result[i] = "present";
      remaining[letter] = left - 1;
    }
  }

  return result;
}

const PRIORITY: Record<LetterState, number> = { absent: 0, present: 1, correct: 2 };

/** Best known state for every letter that has been guessed, used to colour the keyboard. */
export function getKeyStates(guesses: string[], solution: string) {
  const states: Record<string, LetterState> = {};

  for (const guess of guesses) {
    evaluateGuess(guess, solution).forEach((state, i) => {
      const letter = guess.charAt(i);
      const current = states[letter];
      if (!current || PRIORITY[state] > PRIORITY[current]) states[letter] = state;
    });
  }

  return states;
}

const EMOJI: Record<LetterState, string> = {
  correct: "🟩",
  present: "🟨",
  absent: "⬛",
};

export function getShareText(
  guesses: string[],
  solution: string,
  puzzleNumber: number,
  status: GameStatus,
) {
  const score = status === "won" ? guesses.length : "X";
  const grid = guesses
    .map((guess) => evaluateGuess(guess, solution).map((s) => EMOJI[s]).join(""))
    .join("\n");

  return `Wordle ${puzzleNumber.toLocaleString()} ${score}/${MAX_GUESSES}\n\n${grid}`;
}
