"use client";

import { useEffect, useRef, useState } from "react";
import type { LiveEvent, LivePlayer } from "../functions/live";

/** Everyone else's progress on today's puzzle, kept up to date over Server-Sent Events. */
export function useLivePlayers(enabled: boolean) {
  const [players, setPlayers] = useState<LivePlayer[]>([]);

  useEffect(() => {
    if (!enabled) return;

    // EventSource reconnects on its own, and each reconnect starts with a fresh snapshot.
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const source = new EventSource(`/api/game/live?tz=${encodeURIComponent(tz)}`);
    source.onmessage = (e) => {
      const event: LiveEvent = JSON.parse(e.data);
      if (event.type === "snapshot") {
        setPlayers(event.players);
        return;
      }

      const { player } = event;
      setPlayers((current) => {
        const i = current.findIndex((p) => p.username === player.username);
        if (i === -1) return [...current, player];
        const next = [...current];
        next[i] = player;
        return next;
      });
    };

    return () => source.close();
  }, [enabled]);

  return players.filter((p) => p.rows.length > 0 || p.typing > 0);
}

/**
 * Tells everyone else how many letters are typed in the next row. At most one
 * request is in flight; newer counts wait and only the latest is sent, so
 * updates can't arrive out of order.
 */
export function useReportTyping(day: number, typing: number, enabled: boolean) {
  const sync = useRef({ inFlight: false, pending: null as number | null, last: 0 });

  useEffect(() => {
    if (!enabled) return;

    const s = sync.current;
    const send = (count: number) => {
      if (count === s.last) return;
      if (s.inFlight) {
        s.pending = count;
        return;
      }

      s.inFlight = true;
      s.last = count;
      fetch("/api/game/live", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ day, typing: count }),
        keepalive: true,
      })
        .catch(() => {})
        .finally(() => {
          s.inFlight = false;
          if (s.pending !== null) {
            const next = s.pending;
            s.pending = null;
            send(next);
          }
        });
    };

    send(typing);
  }, [day, typing, enabled]);
}
