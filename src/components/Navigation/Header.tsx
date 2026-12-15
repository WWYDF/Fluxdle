import { ChartBarIcon, ChatCircleDotsIcon, MegaphoneIcon, QuestionIcon, SignOutIcon } from "@phosphor-icons/react";
import { IconButton } from "../UI/IconButton";

type HeaderProps = {
  signedIn: boolean;
  onHelp: () => void;
  onStats: () => void;
  onUpdates: () => void;
  onFeedback: () => void;
};

async function logout() {
  await fetch("/api/auth/logout", { method: "POST" });
  // Full reload so the server renders the signed-out page and client game state resets.
  window.location.assign("/");
}

export function Header({ signedIn, onHelp, onStats, onUpdates, onFeedback }: HeaderProps) {
  const name = process.env.BUN_PUBLIC_SITE_NAME ?? "Flordle";
  return (
    <header className="flex h-14 shrink-0 items-center justify-between px-4">
      <h1 className="font-serif text-3xl font-bold tracking-tight">{name}</h1>
      <nav className="flex items-center gap-1">
        <IconButton label="Updates" onClick={onUpdates}>
          <MegaphoneIcon size={26} />
        </IconButton>
        {/* Feedback needs a session, so it's hidden until you sign in. */}
        {signedIn && (
          <IconButton label="Send feedback" onClick={onFeedback}>
            <ChatCircleDotsIcon size={26} />
          </IconButton>
        )}
        <IconButton label="How to play" onClick={onHelp}>
          <QuestionIcon size={26} />
        </IconButton>
        <IconButton label="Statistics" onClick={onStats}>
          <ChartBarIcon size={26} />
        </IconButton>
        {signedIn && (
          <IconButton label="Log out" onClick={logout} className="hover:text-red-400 transition-colors">
            <SignOutIcon size={26} />
          </IconButton>
        )}
      </nav>
    </header>
  );
}
