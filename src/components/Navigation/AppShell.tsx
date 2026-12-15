import type { ReactNode } from "react";
import { Header } from "./Header";
import { Sidebar } from "./Sidebar";
import { SidebarPanel } from "./SidebarPanel";
import type { PanelId, SidebarId } from "./sidebarItems";

type AppShellProps = {
  signedIn: boolean;
  onHelp: () => void;
  onStats: () => void;
  onUpdates: () => void;
  onFeedback: () => void;
  /** Highlighted sidebar icon: the open panel, or "account" while that modal is up. */
  active: SidebarId | null;
  onSelect: (id: SidebarId) => void;
  panel: PanelId | null;
  onClosePanel: () => void;
  desktop: boolean;
  renderPanel: (id: PanelId) => ReactNode;
  children: ReactNode;
};

/**
 * Desktop: header across the top and sidebar (+ panel) down the left, forming one L-shaped frame whose inner corner curves.
 * Mobile: the sidebar becomes a row under the header, so the game keeps the full width.
 * Only the content area draws a border, so the frame's edge is one continuous line.
 */
export function AppShell({
  signedIn,
  onHelp,
  onStats,
  onUpdates,
  onFeedback,
  active,
  onSelect,
  panel,
  onClosePanel,
  desktop,
  renderPanel,
  children,
}: AppShellProps) {
  return (
    <div className="flex h-dvh flex-col">
      <Header signedIn={signedIn} onHelp={onHelp} onStats={onStats} onUpdates={onUpdates} onFeedback={onFeedback} />
      {!desktop && <Sidebar active={active} onSelect={onSelect} orientation="horizontal" />}

      <div className="flex min-h-0 flex-1">
        {desktop && <Sidebar active={active} onSelect={onSelect} />}
        {/* On mobile this renders as a modal, so it takes no space here. */}
        <SidebarPanel open={panel} desktop={desktop} onClose={onClosePanel} render={renderPanel} />

        {/* min-w-0 lets it shrink as the panel opens, so the game slides right instead of overflowing. */}
        <main
          className={`flex min-h-0 min-w-0 flex-1 flex-col border-t border-border ${
            desktop ? "rounded-tl-2xl border-l" : ""
          }`}
        >
          {children}
        </main>
      </div>
    </div>
  );
}
