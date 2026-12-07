import { useState, type ReactNode } from "react";
import { motion } from "framer-motion";
import { SignInIcon, PlusCircleIcon } from "@phosphor-icons/react";
import { Modal } from "@/components/Modals/Modal";
import { Tabs } from "@/components/UI/Tabs";

type LoginModalProps = {
  open: boolean;
};

type WelcomeTab = "play" | "server";

const WELCOME_TABS: { id: WelcomeTab; label: string }[] = [
  { id: "play", label: "Play" },
  { id: "server", label: "Add to your server" },
];

export function LoginModal({ open }: LoginModalProps) {
  const name = process.env.BUN_PUBLIC_SITE_NAME ?? "Flordle";
  const [tab, setTab] = useState<WelcomeTab>("play");

  return (
    <Modal open={open} onClose={() => {}} dismissible={false} title={`Welcome to ${name}`}>
      <Tabs tabs={WELCOME_TABS} active={tab} onChange={setTab} />
      {tab === "play" ? <PlayTab name={name} /> : <ServerTab name={name} />}
    </Modal>
  );
}

function PlayTab({ name }: { name: string }) {
  // Carry ?serverId= through login so the callback can link the user to that server.
  const serverId = new URLSearchParams(window.location.search).get("serverId");
  const loginHref = serverId ? `/api/auth/login?serverId=${encodeURIComponent(serverId)}` : "/api/auth/login";

  return (
    <div className="flex flex-col gap-3">
      {serverId ? (
        <p className="rounded-md border border-border px-3 py-2 text-sm text-muted">
          You're registering to server <span className="font-mono font-bold text-foreground">{serverId}</span>.
        </p>
      ) : (
        <span className="rounded-md border border-border px-3 py-2 text-sm text-muted">
          <p className="text-xs">If the bot is already in your server, you can sign up with:</p>
          <Command>
            <Mention name={name} /> play
          </Command>
          <span className="text-xs pt-2"><b>Note:</b> After signing up through a server, you can just login like normal</span>
        </span>
      )}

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
  );
}

function ServerTab({ name }: { name: string }) {
  const uiUrl = process.env.BUN_PUBLIC_FLUXER_UI_URL!.trim();
  const perms = process.env.BUN_PUBLIC_BOT_PERMS!.trim();
  const clientId = process.env.BUN_PUBLIC_FLUXER_CLIENT_ID!.trim();
  const inviteUrl = `${uiUrl}/oauth2/authorize?client_id=${clientId}&scope=bot&permissions=${perms}`;

  return (
    <div className="flex flex-col gap-4">
      <ol className="flex flex-col gap-4 text-sm">
        <Step n={1}>
          <p>Invite the bot to your Fluxer server.</p>
          {inviteUrl && (
            <motion.a
              href={inviteUrl}
              target="_blank"
              rel="noreferrer"
              whileTap={{ scale: 0.96 }}
              className="mt-2 flex w-fit items-center gap-2 rounded-full bg-[#4641D9] px-4 py-2 font-bold text-white"
            >
              <PlusCircleIcon size={18} weight="bold" />
              Invite {name}
            </motion.a>
          )}
        </Step>

        <Step n={2}>
          <p>In the channel you want to play in, send:</p>
          <Command>
            <Mention name={name} /> register
          </Command>
        </Step>

        <Step n={3}>
          <p>Once registered, any player can sign up through the server with:</p>
          <Command>
            <Mention name={name} /> play
          </Command>
        </Step>
      </ol>
    </div>
  );
}

function Step({ n, children }: { n: number; children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="flex size-6 shrink-0 items-center justify-center rounded-full border border-border text-xs font-bold">
        {n}
      </span>
      <div className="flex min-w-0 flex-1 flex-col">{children}</div>
    </li>
  );
}

// Pseudo codeblock: sets the message apart from the instruction text.
function Command({ children }: { children: ReactNode }) {
  return (
    <div className="mt-2 rounded-md text-white bg-zinc-800 px-3 py-2 font-mono text-sm">{children}</div>
  );
}

// Styled like a chat mention tag, since that's what it is when sent.
function Mention({ name }: { name: string }) {
  return (
    <span className="rounded bg-[#243546]/25 text-[#6ccfed] hover:bg-[#345165]/25 px-1 font-sans font-medium ">@{name}</span>
  );
}
