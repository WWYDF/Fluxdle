import { useEffect, useState } from "react";
import { useWordle } from "@/core/hooks/useWordle";
import { getShareText } from "@/core/wordle";
import type { Wordle } from "@/core/functions/nytimes";
import type { Completion, GlobalStats, Stats } from "@/core/functions/stats";
import { Board } from "@/components/Game/Board";
import { Keyboard } from "@/components/Game/Keyboard";
import { Toasts } from "@/components/UI/Toasts";
import { HelpModal } from "@/components/Modals/HelpModal";
import { StatsModal } from "@/components/Modals/StatsModal";
import { LoginModal } from "@/components/Modals/LoginModal";
import { useLivePlayers, useReportTyping } from "@/core/hooks/useLive";
import { LivePlayers } from "@/components/Live/LivePlayers";
import { useMediaQuery } from "@/core/hooks/useMediaQuery";
import type { PanelId, SidebarId } from "@/components/Navigation/sidebarItems";
import { AppShell } from "@/components/Navigation/AppShell";
import { useNotes } from "@/core/hooks/useNotes";
import { NotesPanel } from "@/components/Notes/NotesPanel";
import { AccountModal } from "@/components/Modals/AccountModal";
import { UpdatesModal } from "@/components/Modals/UpdatesModal";
import { FeedbackModal } from "@/components/Modals/FeedbackModal";
import { useHiddenUsers } from "@/core/hooks/useHiddenUsers";

/** Shape of GET /api/game. The server reads the session cookie and fills in the user's parts. */
export type GameData = {
  wordle: Wordle,
  signedIn: boolean,
  serverId: string | null,
  completion: Completion | null,
  stats: Stats | null,
  globalStats: GlobalStats,
  serverStats: GlobalStats | null,
  hiddenUserIds: string[],
};

type ModalName = "login" | "help" | "stats" | "account" | "updates" | "feedback" | null;

/** Loads today's puzzle plus the user's session-dependent state, then hands off to the game. */
export function Game() {
  const [data, setData] = useState<GameData | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    fetch(`/api/game?tz=${encodeURIComponent(tz)}`)
      .then((res) => {
        if (!res.ok) throw new Error(`GET /api/game ${res.status}`);
        return res.json() as Promise<GameData>;
      })
      .then(setData)
      .catch(() => setError(true));
  }, []);

  if (error) {
    return (
      <div className="flex h-dvh items-center justify-center p-4 text-center">
        Couldn't load today's puzzle. Try refreshing.
      </div>
    );
  }

  if (!data) return <div className="h-dvh" aria-busy="true" />;

  // useWordle seeds its state from these on mount, so it only renders once the data is here.
  return <GameView {...data} />;
}

function GameView({ wordle, signedIn, serverId, completion, stats, globalStats, serverStats, hiddenUserIds }: GameData) {
  const [modal, setModal] = useState<ModalName>(signedIn ? null : "login");

  // One open panel at a time: opening Notes replaces Live Players, clicking the open one closes it.
  const [panel, setPanel] = useState<PanelId | null>(null);
  const togglePanel = (id: PanelId) => {
    const next = panel === id ? null : id;
    setPanel(next);
    if (next) localStorage.setItem("panel", next);
    else localStorage.removeItem("panel");
  };

  // Account is always a modal, and opening it leaves any open panel alone.
  const selectSidebar = (id: SidebarId) => (id === "account" ? setModal("account") : togglePanel(id));

  const desktop = useMediaQuery("(min-width: 768px)");
  const notes = useNotes(signedIn);
  const hiddenUsers = useHiddenUsers(hiddenUserIds);
  const savedPanel = localStorage.getItem("panel") as PanelId | null;
  
  const game = useWordle(wordle, {
    completion,
    initialStats: stats,
    initialGlobalStats: globalStats,
    initialServerStats: serverStats,
    onComplete: () => setModal("stats"),
    // On mobile the panel is a modal, so typing behind it should be blocked too.
    inputDisabled: modal !== null || (!desktop && panel !== null),
  });

  // Live boards are per server, so there's nothing to show or report without one.
  const live = signedIn && serverId !== null;
  const livePlayers = useLivePlayers(live);
  useReportTyping(wordle.days_since_launch, game.current.length, live && game.status === "playing");

  // First visit: show how to play. Coming back to a finished game: show the stats.
  useEffect(() => {
    if (!signedIn) return;
    if (game.isNewPlayer) setModal("help");
    else if (game.status !== "playing") setModal("stats");
    if (savedPanel) setPanel(savedPanel); 
  }, []);

  async function share() {
    const text = getShareText(game.guesses, game.solution, wordle.days_since_launch, game.status);
    try {
      await navigator.clipboard.writeText(text);
      game.showToast("Copied results to clipboard");
    } catch {
      game.showToast("Couldn't copy results");
    }
  }

  function renderPanel(id: SidebarId) {
    switch (id) {
      case "live":
        if (!live) return <p className="text-sm text-muted">Join through a server's link to see who else is playing.</p>;
        if (livePlayers.length === 0) return <p className="text-sm text-muted">Nobody else has started yet.</p>;
        return <LivePlayers players={livePlayers} hidden={hiddenUsers.hidden} onToggleHidden={hiddenUsers.toggle} />;
      case "notes":
        if (!signedIn) return <p className="text-sm text-muted">Sign in to keep notes.</p>;
        return <NotesPanel {...notes} />;
      case "account":
        return null;
    }
  }

  return (
    <>
      <AppShell
        signedIn={signedIn}
        onHelp={() => setModal("help")}
        onStats={() => setModal("stats")}
        onUpdates={() => setModal("updates")}
        onFeedback={() => setModal("feedback")}
        active={modal === "account" ? "account" : panel}
        onSelect={selectSidebar}
        panel={panel}
        onClosePanel={() => setPanel(null)}
        desktop={desktop}
        renderPanel={renderPanel}
      >
        <Board
          guesses={game.guesses}
          current={game.current}
          solution={game.solution}
          shakeKey={game.shakeKey}
          bounceRow={game.bounceRow}
        />
        <Keyboard onKey={game.pressKey} keyStates={game.keyStates} />
      </AppShell>

      <Toasts toasts={game.toasts} />

      <LoginModal open={modal === "login"} />
      <HelpModal open={modal === "help"} onClose={() => setModal(null)} wordle={wordle} />
      <StatsModal
        open={modal === "stats"}
        onClose={() => setModal(null)}
        stats={game.stats}
        globalStats={game.globalStats}
        serverStats={game.serverStats}
        status={game.status}
        guessCount={game.guesses.length}
        onShare={share}
      />
      <AccountModal open={modal === "account"} onClose={() => setModal(null)} />
      <UpdatesModal open={modal === "updates"} onClose={() => setModal(null)} />
      <FeedbackModal
        open={modal === "feedback"}
        onClose={() => setModal(null)}
        onSent={() => game.showToast("Thanks for the feedback!")}
      />
    </>
  );
}

export default Game;
