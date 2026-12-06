"use client";

import { type ReactNode } from "react";
import { motion } from "framer-motion";

type IconButtonProps = {
  label: string;
  onClick: () => void;
  children: ReactNode;
  className?: string;
};

export function IconButton({ label, onClick, children, className }: IconButtonProps) {
  return (
    <motion.button
      type="button"
      whileHover={{ scale: 1.08 }}
      whileTap={{ scale: 0.92 }}
      onClick={onClick}
      aria-label={label}
      title={label}
      className={`flex size-10 cursor-pointer items-center justify-center rounded-full text-foreground ${className}`}
    >
      {children}
    </motion.button>
  );
}
