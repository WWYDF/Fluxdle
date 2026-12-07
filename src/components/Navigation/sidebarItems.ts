import { GearIcon, NotePencilIcon, UsersThreeIcon, type Icon } from "@phosphor-icons/react"

export type SidebarItem = {
  id: string,
  label: string,
  icon: Icon,
  mode: 'panel' | 'modal',
  width: number,
}

// Order here is the order in the sidebar. Only one panel can be open at a time.
export const SIDEBAR_ITEMS = [
  { id: "live", label: "Live Players", icon: UsersThreeIcon, mode: 'panel', width: 192 },
  { id: "notes", label: "Notes", icon: NotePencilIcon, mode: 'panel', width: 192 },
  { id: "account", label: "Account", icon: GearIcon, mode: 'modal', width: 256 },
] as const satisfies readonly SidebarItem[];

export type SidebarId = (typeof SIDEBAR_ITEMS)[number]["id"];
export type PanelId = Extract<(typeof SIDEBAR_ITEMS)[number], { mode: 'panel' }>["id"];