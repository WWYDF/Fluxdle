"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Avatar } from "../Avatar";
import { MiniBoard } from "./MiniBoard";
import type { LivePlayer } from "@/core/functions/live";

function describe(player: LivePlayer) {
  if (player.finished) {
    return player.won ? `solved in ${player.rows.length}` : "didn't solve it";
  }
  return `${player.rows.length} of 6 guesses${player.typing ? `, typing` : ""}`;
}

/** Everyone else's boards today, one row per player. Scrolling is left to the panel / modal it sits in. */
export function LivePlayers({ players }: { players: LivePlayer[] }) {
  if (players.length === 0) return null;

  return (
    <ul aria-label="Other players today" className="flex flex-col gap-2">
      {/* popLayout takes leaving cards out of the flow at once, so the rest slide up smoothly. */}
      <AnimatePresence initial={false} mode="popLayout">
        {players.map((player) => (
          <motion.li
            key={player.username}
            layout
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="flex items-center gap-3 rounded-xl border border-zinc-800 p-3 shadow-lg"
            aria-label={`${player.username}: ${describe(player)}`}
          >
            {/* min-w-0 lets a long username truncate instead of pushing the board out of the card. */}
            <div className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
              <Avatar src={player.avatarUrl} size={40} />
              <span className="w-full truncate text-center text-sm font-semibold" title={player.username}>
                {player.username}
              </span>
            </div>
            <MiniBoard rows={player.rows} typing={player.typing} finished={player.finished} />
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  );
}