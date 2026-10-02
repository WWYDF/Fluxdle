"use client";

import { motion } from "framer-motion";

type TabsProps<T extends string> = {
  tabs: { id: T; label: string }[];
  active: T;
  onChange: (id: T) => void;
};

export function Tabs<T extends string>({ tabs, active, onChange }: TabsProps<T>) {
  const activeIndex = Math.max(0, tabs.findIndex((tab) => tab.id === active));

  return (
    <div role="tablist" className="relative mb-5 flex border-b border-border">
      {tabs.map((tab) => {
        const selected = tab.id === active;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(tab.id)}
            className={`flex-1 cursor-pointer pb-2 text-sm font-bold uppercase tracking-wide transition-colors ${
              selected ? "text-foreground" : "text-muted hover:text-foreground"
            }`}
          >
            {tab.label}
          </button>
        );
      })}

      {/* One underline, one tab wide, slid by whole tab widths (x % is relative to its own width).
          A layoutId underline measures screen positions instead, which goes wrong inside the
          animating, re-centering modal. */}
      <motion.span
        aria-hidden
        className="absolute -bottom-px left-0 h-0.5 bg-foreground"
        style={{ width: `${100 / tabs.length}%` }}
        initial={false}
        animate={{ x: `${activeIndex * 100}%` }}
        transition={{ type: "spring", stiffness: 500, damping: 40 }}
      />
    </div>
  );
}
