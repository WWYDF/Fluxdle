"use client";

import { useEffect, useState } from "react";
import { differenceInSeconds, startOfTomorrow } from "date-fns";

const pad = (n: number) => String(n).padStart(2, "0");

/** Time remaining until local midnight, when the next puzzle unlocks. */
export function Countdown() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const seconds = Math.max(0, differenceInSeconds(startOfTomorrow(), now));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;

  return (
    <time className="font-mono text-3xl font-bold tabular-nums">
      {pad(h)}:{pad(m)}:{pad(s)}
    </time>
  );
}
