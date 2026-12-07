"use client";

import { type ReactNode, useEffect, useId } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { XIcon } from "@phosphor-icons/react";
import { IconButton } from "../UI/IconButton";

type ModalProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  /** When false, the modal can't be closed by Escape, the backdrop, or a close button. */
  dismissible?: boolean;
  children: ReactNode;
  size?: "md" | "lg";
};

export function Modal({ open, onClose, title, dismissible = true, children, size = "md" }: ModalProps) {
  const titleId = useId();

  useEffect(() => {
    if (!open || !dismissible) return;
    const onKeyDown = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, dismissible, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center bg-background/60 p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={dismissible ? onClose : undefined}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className={`relative max-h-full w-full overflow-y-auto rounded-lg border border-border bg-background p-6 shadow-xl ${size === "lg" ? "max-w-2xl" : "max-w-md"}`}
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ type: "spring", stiffness: 400, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
          >
            {dismissible && (
              <div className="absolute right-3 top-3">
                <IconButton label="Close" onClick={onClose}>
                  <XIcon size={22} />
                </IconButton>
              </div>
            )}
            <h2 id={titleId} className="mb-4 pr-10 font-serif text-2xl font-bold">
              {title}
            </h2>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
