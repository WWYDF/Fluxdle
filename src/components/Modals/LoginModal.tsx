"use client";

import { motion } from "framer-motion";
import { SignInIcon } from "@phosphor-icons/react";
import { Modal } from "@/components/Modals/Modal";

type LoginModalProps = {
  open: boolean;
};

export function LoginModal({ open }: LoginModalProps) {
  const name = process.env.BUN_PUBLIC_SITE_NAME ?? "Flordle";

  // Carry ?serverId= through login so the callback can link the user to that server.
  const serverId = new URLSearchParams(window.location.search).get("serverId");
  const loginHref = serverId ? `/api/auth/login?serverId=${encodeURIComponent(serverId)}` : "/api/auth/login";

  return (
    <Modal open={open} onClose={() => {}} dismissible={false} title={`Welcome to ${name}`}>
      <div className="flex flex-col gap-3">
        <p className="text-sm">Sign in to save your stats and streaks.</p>
        {/* A plain link, not fetch: the login route redirects off-site to Fluxer's consent page. */}
        <motion.a
          href={loginHref}
          whileTap={{ scale: 0.96 }}
          className="flex items-center justify-center gap-2 rounded-full bg-[#4641D9] px-6 py-3 font-bold text-white"
        >
          <SignInIcon size={20} weight="bold" />
          Log in with Fluxer
        </motion.a>
      </div>
    </Modal>
  );
}
