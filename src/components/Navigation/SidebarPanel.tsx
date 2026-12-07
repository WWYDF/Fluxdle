import { type ReactNode, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Modal } from "../Modals/Modal";
import { SIDEBAR_ITEMS, type PanelId, type SidebarItem } from "./sidebarItems";

type SidebarPanelProps = {
  open: PanelId | null;
  /** Desktop: slides in beside the game. Mobile: a modal, since there isn't room for both. */
  desktop: boolean;
  onClose: () => void;
  render: (id: PanelId) => ReactNode;
};

export function SidebarPanel({ open, desktop, onClose, render }: SidebarPanelProps) {
  // Keep showing the last panel while it animates closed, instead of going blank mid-exit.
  const last = useRef<PanelId>("live");
  if (open) last.current = open;
  const shown = last.current;
  const item: SidebarItem | undefined = SIDEBAR_ITEMS.find((i) => i.id === shown);
  const title = item?.label ?? "";
  const width = item?.width ?? 256;

  if (!desktop) {
    return (
      <Modal open={open !== null} onClose={onClose} title={title}>
        {render(shown)}
      </Modal>
    );
  }

  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.aside
          key="panel" // same key for every item, so switching Live → Notes swaps content without re-sliding
          aria-label={title}
          initial={{ width: 0 }}
          animate={{ width }}
          exit={{ width: 0 }}
          transition={{ type: "spring", stiffness: 400, damping: 40 }}
          className="shrink-0 overflow-hidden"
        >
          {/* Fixed inner width so content doesn't reflow while the outer width animates. */}
          <div style={{ width }} className="flex h-full flex-col">
            <h2 className="shrink-0 px-4 pt-4 pb-2 font-serif text-xl font-bold">{title}</h2>
            <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pb-4">{render(shown)}</div>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}