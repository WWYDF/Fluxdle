"use client";

import { FormEvent, useState, useTransition } from "react";
import { motion } from "framer-motion";
import { ArrowRightIcon } from "@phosphor-icons/react";
import { createUser } from "@/core/actions";
import { Modal } from "@/components/Modals/Modal";

type UsernameModalProps = {
  open: boolean;
  onCreated: (username: string) => void;
};

export function UsernameModal({ open, onCreated }: UsernameModalProps) {
  const [username, setUsername] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit(e: FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const result = await createUser(username);
      if (result.username) onCreated(result.username);
      else setError(result.error ?? "Something went wrong.");
    });
  }

  return (
    <Modal open={open} onClose={() => {}} dismissible={false} title="Welcome to Wordle">
      <form onSubmit={submit} className="flex flex-col gap-3">
        <label htmlFor="username" className="text-sm">
          Pick a username to save your stats and streaks.
        </label>
        <input
          id="username"
          autoFocus
          autoComplete="off"
          maxLength={20}
          value={username}
          onChange={(e) => {
            setUsername(e.target.value);
            setError(null);
          }}
          className="rounded border-2 border-tile-empty bg-background px-3 py-2 text-lg outline-none focus:border-tile-tbd"
          aria-invalid={error !== null}
          aria-describedby={error ? "username-error" : undefined}
        />
        {error && (
          <p id="username-error" className="text-sm text-red-600 dark:text-red-400">
            {error}
          </p>
        )}
        <motion.button
          type="submit"
          disabled={pending || username.trim().length === 0}
          whileTap={{ scale: 0.96 }}
          className="flex cursor-pointer items-center justify-center gap-2 rounded-full bg-correct px-6 py-3 font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          {pending ? "Saving…" : "Start playing"}
          <ArrowRightIcon size={20} weight="bold" />
        </motion.button>
      </form>
    </Modal>
  );
}
