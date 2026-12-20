import { UI } from "../context/UIContext";
import { pages } from "../pages/pages";
import { links } from "../pages/links";
import { themes } from "../theme/themes";

export interface Command {
  id: string;
  label: string;
  keys?: string;
  run: () => void;
}

export function buildCommands(ui: UI, mod: string): Command[] {
  const open = (href: string) => window.open(href, "_blank", "noopener");
  const cmds: Command[] = [
    {
      id: "files",
      label: "Go to File...",
      keys: `${mod}P`,
      run: () => ui.openPalette("files"),
    },
    {
      id: "theme",
      label: "Preferences: Color Theme",
      run: () => ui.openPalette("themes"),
    },
    {
      id: "terminal",
      label: "View: Toggle Terminal",
      keys: "Ctrl+`",
      run: () => (ui.panelOpen && ui.panelTab === "terminal" ? ui.closePanel() : ui.openPanel("terminal")),
    },
    {
      id: "problems",
      label: "View: Toggle Problems",
      run: () => (ui.panelOpen && ui.panelTab === "problems" ? ui.closePanel() : ui.openPanel("problems")),
    },
    {
      id: "sidebar",
      label: "View: Toggle Side Bar Visibility",
      keys: `${mod}B`,
      run: () => ui.setSideOpen(!ui.sideOpen),
    },
    {
      id: "explorer",
      label: "View: Show Explorer",
      keys: `${mod}⇧E`,
      run: () => ui.showSideView("explorer"),
    },
    {
      id: "search",
      label: "View: Show Search",
      keys: `${mod}⇧F`,
      run: () => ui.showSideView("search"),
    },
    {
      id: "git",
      label: "View: Show Source Control",
      keys: `${mod}⇧G`,
      run: () => ui.showSideView("git"),
    },
    {
      id: "ext",
      label: "View: Show Extensions",
      keys: `${mod}⇧X`,
      run: () => ui.showSideView("extensions"),
    },
    {
      id: "minimap",
      label: `View: ${ui.minimapOn ? "Hide" : "Show"} Minimap`,
      run: () => ui.setMinimapOn(!ui.minimapOn),
    },
    {
      id: "mdmode",
      label:
        ui.viewMode === "preview"
          ? "Markdown: Show Source"
          : "Markdown: Show Preview",
      run: () => ui.setViewMode(ui.viewMode === "preview" ? "source" : "preview"),
    },
    {
      id: "split",
      label: "View: Split Editor Right",
      keys: `${mod}\\`,
      run: () => ui.splitRight(),
    },
    {
      id: "demo",
      label: "Open SPARROW Planner (live demo)",
      run: () => ui.openPage(pages.find((p) => p.app)!.index),
    },
    {
      id: "home",
      label: "Go to Welcome Page",
      run: () => ui.goHome(),
    },
    {
      id: "resume",
      label: "Open Resume (PDF)",
      run: () =>
        ui.resumeUrl
          ? open(ui.resumeUrl)
          : ui.toast("Resume PDF isn't uploaded yet"),
    },
  ];
  for (const l of links) {
    cmds.push({
      id: `link-${l.index}`,
      label: `Open: ${l.title.replace(/^Find me on |^Contact me via /, "")}`,
      run: () => open(l.href),
    });
  }
  for (const t of themes) {
    cmds.push({
      id: `theme-${t.id}`,
      label: `Color Theme: ${t.label}`,
      run: () => ui.setThemeId(t.id),
    });
  }
  for (const p of pages) {
    cmds.push({
      id: `page-${p.index}`,
      label: `Open File: ${p.name}`,
      run: () => ui.openPage(p.index),
    });
  }
  return cmds;
}

/** Simple fuzzy matcher: every query char must appear in order. */
export function fuzzy(query: string, text: string): number[] | null {
  if (!query) return [];
  const q = query.toLowerCase();
  const t = text.toLowerCase();
  const hits: number[] = [];
  let from = 0;
  for (const ch of q) {
    if (ch === " ") continue;
    const i = t.indexOf(ch, from);
    if (i === -1) return null;
    hits.push(i);
    from = i + 1;
  }
  return hits;
}

export function fuzzyScore(hits: number[], text: string): number {
  if (!hits.length) return 0;
  let score = 0;
  for (let i = 1; i < hits.length; i++) if (hits[i] === hits[i - 1] + 1) score += 2;
  score -= hits[0] * 0.2;
  score -= text.length * 0.01;
  return score;
}
