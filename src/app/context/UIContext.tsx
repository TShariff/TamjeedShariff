import { createContext, useContext } from "react";
import { VSTheme } from "../theme/themes";

export type ViewMode = "preview" | "source";
export type SideView = "explorer" | "search" | "git" | "extensions";
export type PanelTab = "terminal" | "problems";
export type PaletteMode = "files" | "commands" | "themes";

export interface GotoRequest {
  id: number;
  groupId: number;
  pageIndex: number;
  line?: number;
  text?: string;
}

export interface UI {
  vs: VSTheme;
  themeId: string;
  setThemeId: (id: string) => void;
  previewTheme: (id: string | null) => void;

  viewMode: ViewMode;
  setViewMode: (m: ViewMode) => void;
  minimapOn: boolean;
  setMinimapOn: (v: boolean) => void;

  sideView: SideView;
  sideOpen: boolean;
  showSideView: (v: SideView) => void;
  setSideOpen: (v: boolean) => void;

  panelOpen: boolean;
  panelTab: PanelTab;
  panelHeight: number;
  setPanelHeight: (h: number) => void;
  openPanel: (tab: PanelTab) => void;
  closePanel: () => void;

  paletteOpen: boolean;
  paletteMode: PaletteMode;
  openPalette: (mode: PaletteMode) => void;
  closePalette: () => void;

  openPage: (pageIndex: number, goto?: { line?: number; text?: string }) => void;
  goHome: () => void;
  splitRight: () => void;
  groupCount: number;
  minimapWidth: number;
  setMinimapWidth: (w: number) => void;
  goto: GotoRequest | null;
  clearGoto: () => void;

  cursor: { ln: number; col: number };
  setCursor: (c: { ln: number; col: number }) => void;

  toast: (msg: string) => void;
  resumeUrl: string | null;
  isMobile: boolean;
  modKey: string;
}

export const UIContext = createContext<UI | null>(null);

export function useUI(): UI {
  const ctx = useContext(UIContext);
  if (!ctx) throw new Error("useUI must be used inside UIContext.Provider");
  return ctx;
}
