"use client";

import { AnimatePresence, motion } from "framer-motion";
import { LivePlayer } from "@/types/live";
import { Avatar } from "@/components/Live/Avatar";
import { MiniBoard } from "@/components/Live/MiniBoard";

function describe(player: LivePlayer) {
  if (player.finished) {
    return player.won ? `solved in ${player.rows.length}` : "didn't solve it";
  }
  return `${player.rows.length} of 6 guesses${player.typing ? `, typing` : ""}`;
}

export function LivePlayers({ players }: { players: LivePlayer[] }) {
  if (players.length === 0) return null;

  return (
    <section
      aria-label="Other players today"
      className="mx-auto w-full max-w-125 shrink-0 overflow-x-auto px-3 pt-3 pb-1"
    >
      {/* Centered while it fits; once it overflows, mx-auto collapses to 0 so the start stays scrollable
          (plain justify-center would clip the first cards off the left edge). */}
      <div className="mx-auto flex w-max gap-3">
        {/* popLayout takes leaving cards out of the flow at once, so the rest re-center smoothly. */}
        <AnimatePresence initial={false} mode="popLayout">
          {players.map((player) => (
            <motion.div
              key={player.username}
              layout
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              // w-20 minus p-2 and the border leaves 62px, exactly the MiniBoard's width.
              className="flex w-20 shrink-0 flex-col items-center gap-2 border border-zinc-600 p-2 rounded-xl shadow-lg"
              aria-label={`${player.username}: ${describe(player)}`}
              title={player.username}
            >
              <Avatar src={player.avatarUrl} size={34} />
              <span className="w-full truncate text-center text-sm font-semibold">
                {player.username}
              </span>
              <MiniBoard rows={player.rows} typing={player.typing} finished={player.finished} />
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </section>
  );
}
