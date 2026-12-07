import type { ReactNode } from "react";
import { Header } from "./Header";
import { Sidebar } from "./Sidebar";
import { SidebarPanel } from "./SidebarPanel";
import type { PanelId, SidebarId } from "./sidebarItems";

type AppShellProps = {
  signedIn: boolean;
  onHelp: () => void;
  onStats: () => void;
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
 * Header across the top and sidebar (+ desktop panel) down the left, forming one L-shaped frame.
 * Only the content area draws a border, so the header's bottom edge curves into the left edge in one line.
 */
export function AppShell({
  signedIn,
  onHelp,
  onStats,
  panel,
  onClosePanel,
  desktop,
  renderPanel,
  children,
  onSelect,
  active,
}: AppShellProps) {
  return (
    <div className="flex h-dvh flex-col">
      <Header signedIn={signedIn} onHelp={onHelp} onStats={onStats} />

      <div className="flex min-h-0 flex-1">
        <Sidebar active={active} onSelect={onSelect} />
        <SidebarPanel open={panel} desktop={desktop} onClose={onClosePanel} render={renderPanel} />

        {/* min-w-0 lets it shrink as the panel opens, so the game slides right instead of overflowing. */}
        <main className="flex min-h-0 min-w-0 flex-1 flex-col rounded-tl-2xl border-t border-l border-border">
          {children}
        </main>
      </div>
    </div>
  );
}