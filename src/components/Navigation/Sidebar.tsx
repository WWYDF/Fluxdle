"use client";

import { motion } from "framer-motion";
import { Tooltip } from "../UI/Tooltip";
import { SIDEBAR_ITEMS, type SidebarId } from "./sidebarItems";

type SidebarProps = {
  active: SidebarId | null;
  onSelect: (id: SidebarId) => void;
};

export function Sidebar({ active, onSelect }: SidebarProps) {
  return (
    <nav aria-label="Sidebar" className="flex w-14 shrink-0 flex-col items-center gap-2 border-r border-border py-3">
      {SIDEBAR_ITEMS.map(({ id, label, icon: Icon }) => {
        const isActive = active === id;
        return (
          <Tooltip key={id} text={label}>
            <motion.button
              type="button"
              whileHover={{ scale: 1.08 }}
              whileTap={{ scale: 0.92 }}
              onClick={() => onSelect(id)}
              aria-label={label}
              aria-pressed={isActive}
              className={`flex size-10 cursor-pointer items-center justify-center rounded-lg transition-colors ${
                isActive ? "bg-accent text-foreground" : "text-muted hover:text-foreground"
              }`}
            >
              <Icon size={24} weight={isActive ? "fill" : "regular"} />
            </motion.button>
          </Tooltip>
        );
      })}
    </nav>
  );
}