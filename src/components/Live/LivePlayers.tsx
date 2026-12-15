import { AnimatePresence, motion } from "framer-motion";
import { EyeIcon, EyeSlashIcon } from "@phosphor-icons/react";
import { Avatar } from "../Avatar";
import { MiniBoard } from "./MiniBoard";
import type { LivePlayer } from "@/core/functions/live";

function describe(player: LivePlayer) {
  if (player.finished) {
    return player.won ? `solved in ${player.rows.length}` : "didn't solve it";
  }
  return `${player.rows.length} of 6 guesses${player.typing ? `, typing` : ""}`;
}

type LivePlayersProps = {
  players: LivePlayer[];
  /** Fluxer IDs whose boards are blurred. */
  hidden: Set<string>;
  onToggleHidden: (userId: string) => void;
};

/** Everyone else's boards today, one row per player. Scrolling is left to the panel / modal it sits in. */
export function LivePlayers({ players, hidden, onToggleHidden }: LivePlayersProps) {
  if (players.length === 0) return null;

  return (
    // pt-2 leaves room for the corner badge, which the scrolling panel would otherwise clip.
    <ul aria-label="Other players today" className="flex flex-col gap-3 pt-2">
      {/* popLayout takes leaving cards out of the flow at once, so the rest slide up smoothly. */}
      <AnimatePresence initial={false} mode="popLayout">
        {players.map((player) => {
          const isHidden = hidden.has(player.id);

          return (
            <motion.li
              key={player.id}
              layout
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              // Only border and shadow transition: motion drives transform and opacity itself.
              className={`group relative flex items-center gap-3 rounded-xl border p-3 transition-[border-color,box-shadow] duration-500 ${
                player.online
                  ? "border-green-500/20 shadow-[0_0_12px_-2px_rgb(34_197_94/0.35)]"
                  : "border-zinc-800 shadow-lg"
              }`}
              aria-label={`${player.username}${player.online ? " (online)" : ""}: ${isHidden ? "board hidden" : describe(player)}`}
            >
              {/* min-w-0 lets a long username truncate instead of pushing the board out of the card. */}
              <div className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
                <Avatar src={player.avatarUrl} size={40} />
                <span className="w-full truncate text-center text-sm font-semibold" title={player.username}>
                  {player.username}
                </span>
              </div>

              {isHidden ? (
                // Same footprint as MiniBoard, so the card doesn't change size.
                // The board isn't rendered at all, so nothing about its colours is on the page.
                <div className="flex h-18.75 w-15.5 items-center justify-center rounded-md bg-foreground/5 text-muted">
                  <EyeSlashIcon size={20} />
                </div>
              ) : (
                <MiniBoard rows={player.rows} typing={player.typing} finished={player.finished} />
              )}

              {/* Shows on hover (always on touch screens). Stays visible while the board is hidden, so it's clear why it's blurred. */}
              <button
                type="button"
                onClick={() => onToggleHidden(player.id)}
                aria-pressed={isHidden}
                aria-label={isHidden ? `Show ${player.username}'s board` : `Hide ${player.username}'s board`}
                title={isHidden ? "Show board" : "Hide board"}
                className={`absolute -top-2 -right-2 flex size-6 cursor-pointer items-center justify-center rounded-full border border-border bg-background text-muted opacity-0 transition hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100`}

              >
                {isHidden ? <EyeSlashIcon size={14} weight="bold" /> : <EyeIcon size={14} weight="bold" />}
              </button>
            </motion.li>
          );
        })}
      </AnimatePresence>
    </ul>
  );
}