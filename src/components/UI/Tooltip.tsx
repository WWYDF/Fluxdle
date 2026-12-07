"use client";

import type { ReactNode } from "react";

/** Little label that pops out to the right of its child on hover or keyboard focus. */
export function Tooltip({ text, children }: { text: string; children: ReactNode }) {
  return (
    <div className="group relative flex">
      {children}
      <span
        role="tooltip"
        className="pointer-events-none absolute top-1/2 left-full z-40 ml-3 -translate-x-1 -translate-y-1/2 whitespace-nowrap rounded-md border border-border bg-background px-2 py-1 text-sm font-semibold opacity-0 shadow-lg transition group-hover:translate-x-0 group-hover:opacity-100 group-has-focus-visible:translate-x-0 group-has-focus-visible:opacity-100"
      >
        {text}
      </span>
    </div>
  );
}