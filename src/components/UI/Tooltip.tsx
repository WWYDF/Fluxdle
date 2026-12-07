import type { ReactNode } from "react";

const SIDES = {
  right: "top-1/2 left-full ml-3 -translate-y-1/2 -translate-x-1 group-hover:translate-x-0 group-has-[:focus-visible]:translate-x-0",
  bottom: "top-full left-1/2 mt-2 -translate-x-1/2 -translate-y-1 group-hover:translate-y-0 group-has-[:focus-visible]:translate-y-0",
};

/** Little label that pops out beside its child on hover or keyboard focus. */
export function Tooltip({ text, side = "right", children }: { text: string; side?: keyof typeof SIDES; children: ReactNode }) {
  return (
    <div className="group relative flex">
      {children}
      <span
        role="tooltip"
        className={`pointer-events-none absolute z-40 whitespace-nowrap rounded-md border border-border bg-background px-2 py-1 text-sm font-semibold opacity-0 shadow-lg transition group-hover:opacity-100 group-has-focus-visible:opacity-100 ${SIDES[side]}`}
      >
        {text}
      </span>
    </div>
  );
}