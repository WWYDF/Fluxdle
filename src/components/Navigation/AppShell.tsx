import type { ReactNode } from "react";
import { Header } from "./Header";
import { Sidebar } from "./Sidebar";
import { SidebarPanel } from "./SidebarPanel";
import type { SidebarId } from "./sidebarItems";

type AppShellProps = {
  signedIn: boolean;
  onHelp: () => void;
  onStats: () => void;
  panel: SidebarId | null;
  onTogglePanel: (id: SidebarId) => void;
  onClosePanel: () => void;
  /** Desktop shows the panel beside the content; mobile shows it as a modal. */
  desktop: boolean;
  renderPanel: (id: SidebarId) => ReactNode;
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
  onTogglePanel,
  onClosePanel,
  desktop,
  renderPanel,
  children,
}: AppShellProps) {
  return (
    <div className="flex h-dvh flex-col">
      <Header signedIn={signedIn} onHelp={onHelp} onStats={onStats} />

      <div className="flex min-h-0 flex-1">
        <Sidebar active={panel} onSelect={onTogglePanel} />
        <SidebarPanel open={panel} desktop={desktop} onClose={onClosePanel} render={renderPanel} />

        {/* min-w-0 lets it shrink as the panel opens, so the game slides right instead of overflowing. */}
        <main className="flex min-h-0 min-w-0 flex-1 flex-col rounded-tl-2xl border-t border-l border-border">
          {children}
        </main>
      </div>
    </div>
  );
}