import { Box, createTheme, CssBaseline, Snackbar, ThemeProvider, useMediaQuery } from "@mui/material";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import BottomPanel from "../components/BottomPanel";
import CommandPalette from "../components/CommandPalette";
import EditorGroups, { DropZone, Group } from "../components/EditorGroups";
import {
  GotoRequest,
  PaletteMode,
  PanelTab,
  SideView,
  UI,
  UIContext,
  ViewMode,
} from "../context/UIContext";
import usePageTracking from "../hooks/usePageTracking";
import { pages } from "../pages/pages";
import { getTheme, initialThemeId } from "../theme/themes";
import { DragTab } from "./AppButtons";
import Footer from "./Footer";
import Sidebar from "./Sidebar";
import SidePanel from "./SidePanel";

const IS_MAC = /Mac|iPhone|iPad/.test(navigator.platform);
const MOD = IS_MAC ? "⌘" : "Ctrl+";

function readBool(key: string, fallback: boolean) {
  const v = localStorage.getItem(key);
  return v === null ? fallback : v === "1";
}

export default function App() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const isMobile = useMediaQuery("(max-width:760px)");
  usePageTracking();

  const [themeId, setThemeIdState] = useState(initialThemeId);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const vs = getTheme(previewId ?? themeId);

  const [viewMode, setViewModeState] = useState<ViewMode>(
    () => (localStorage.getItem("viewMode") as ViewMode) || "preview"
  );
  const [minimapOn, setMinimapOnState] = useState(() => readBool("minimap", true));
  const [sideView, setSideView] = useState<SideView>("explorer");
  const [sideOpen, setSideOpen] = useState(() => !window.matchMedia("(max-width:760px)").matches);
  const [panelOpen, setPanelOpen] = useState(false);
  const [panelTab, setPanelTab] = useState<PanelTab>("terminal");
  const [panelHeight, setPanelHeightState] = useState(
    () => Number(localStorage.getItem("panelHeight")) || 260
  );
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteMode, setPaletteMode] = useState<PaletteMode>("files");
  const [goto, setGoto] = useState<GotoRequest | null>(null);
  const gotoId = useRef(0);
  const [cursor, setCursor] = useState({ ln: 1, col: 1 });
  const [toastMsg, setToastMsg] = useState("");
  const [resumeUrl, setResumeUrl] = useState<string | null>(null);
  const groupSeq = useRef(1);
  const [groups, setGroups] = useState<Group[]>(() => {
    const p = pages.find((x) => x.route === pathname);
    return [{ id: 0, tabs: pages.map((x) => x.index), active: p ? p.index : -1 }];
  });
  const [focusedId, setFocusedId] = useState(0);
  const [ratio, setRatio] = useState(0.5);
  const [dragTab, setDragTab] = useState<DragTab | null>(null);
  const [sideWidth, setSideWidthState] = useState(
    () => Number(localStorage.getItem("sideWidth")) || 250
  );
  const [minimapWidth, setMinimapWidthState] = useState(
    () => Number(localStorage.getItem("minimapWidth")) || 84
  );

  const focused = groups.find((g) => g.id === focusedId) ?? groups[0];
  const groupsRef = useRef(groups);
  groupsRef.current = groups;
  const focusedRef = useRef(focused.id);
  focusedRef.current = focused.id;

  const pageByIndex = (i: number) => pages.find((x) => x.index === i);

  // The URL always mirrors the focused group's active file.
  useEffect(() => {
    const p = pageByIndex(focused.active);
    const target = p ? p.route : "/";
    if (pathname !== target) navigate(target);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focused.id, focused.active]);

  // ...and a URL change (link, back button) opens that file in the focused group.
  useEffect(() => {
    const p = pages.find((x) => x.route === pathname);
    if (!p && pathname !== "/") {
      navigate("/", { replace: true });
      return;
    }
    const want = p ? p.index : -1;
    const cur = groupsRef.current.find((g) => g.id === focusedRef.current);
    if (cur && cur.active !== want) activate(cur.id, want);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  useEffect(() => {
    const name = (process.env.REACT_APP_NAME || "Tamjeed Shariff").trim();
    const t = pathname.replace(/^\//, "");
    document.title = t ? `${name} | ${t[0].toUpperCase()}${t.slice(1)}` : name;
  }, [pathname]);

  useEffect(() => {
    const url = `${process.env.PUBLIC_URL}/resume.pdf`;
    fetch(url, { method: "HEAD" })
      .then((r) => {
        if (r.ok && (r.headers.get("content-type") || "").includes("pdf")) setResumeUrl(url);
      })
      .catch(() => {});
  }, []);

  function setSideWidth(w: number) {
    setSideWidthState(w);
    localStorage.setItem("sideWidth", String(Math.round(w)));
  }

  function startSideResize(e: React.MouseEvent) {
    e.preventDefault();
    const startX = e.clientX;
    const startW = sideWidth;
    document.body.style.userSelect = "none";
    const move = (ev: MouseEvent) =>
      setSideWidth(Math.min(520, Math.max(160, startW + ev.clientX - startX)));
    const up = () => {
      document.body.style.userSelect = "";
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
    };
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
  }

  const toast = useCallback((m: string) => setToastMsg(m), []);

  const setThemeId = useCallback((id: string) => {
    setThemeIdState(id);
    setPreviewId(null);
    localStorage.setItem("vsTheme", id);
  }, []);

  function setG(next: Group[]) {
    groupsRef.current = next;
    setGroups(next);
  }

  function neighbourOf(tabs: number[], removedAt: number) {
    return tabs.length ? tabs[Math.min(removedAt, tabs.length - 1)] : -1;
  }

  function activate(gid: number, index: number) {
    setG(
      groupsRef.current.map((g) =>
        g.id !== gid
          ? g
          : {
              ...g,
              tabs: index === -1 || g.tabs.includes(index) ? g.tabs : [...g.tabs, index],
              active: index,
            }
      )
    );
    setFocusedId(gid);
  }

  function openPage(index: number, g?: { line?: number; text?: string }) {
    const gid = focusedRef.current;
    activate(gid, index);
    if (g) setGoto({ id: ++gotoId.current, groupId: gid, pageIndex: index, ...g });
    if (isMobile) setSideOpen(false);
  }

  function goHome() {
    activate(focusedRef.current, -1);
    if (isMobile) setSideOpen(false);
  }

  function closeTab(gid: number, index: number) {
    const gs = groupsRef.current;
    const g = gs.find((x) => x.id === gid);
    if (!g) return;
    const tabs = g.tabs.filter((t) => t !== index);
    const active = g.active === index ? neighbourOf(tabs, g.tabs.indexOf(index)) : g.active;
    if (tabs.length === 0 && gs.length > 1) {
      const rest = gs.filter((x) => x.id !== gid);
      setG(rest);
      setFocusedId(rest[0].id);
    } else {
      setG(gs.map((x) => (x.id === gid ? { ...x, tabs, active } : x)));
    }
  }

  function moveTab(fromId: number, index: number, toId: number, before: number | null) {
    const gs = groupsRef.current;
    const from = gs.find((g) => g.id === fromId);
    const to = gs.find((g) => g.id === toId);
    if (!from || !to) return;
    const insert = (tabs: number[]) => {
      const out = tabs.filter((t) => t !== index);
      const pos = before === null || before === index ? out.length : out.indexOf(before);
      out.splice(pos < 0 ? out.length : pos, 0, index);
      return out;
    };
    let next: Group[];
    if (fromId === toId) {
      next = gs.map((g) => (g.id === toId ? { ...g, tabs: insert(g.tabs), active: index } : g));
    } else {
      const fromTabs = from.tabs.filter((t) => t !== index);
      const fromActive =
        from.active === index ? neighbourOf(fromTabs, from.tabs.indexOf(index)) : from.active;
      next = gs
        .map((g) =>
          g.id === fromId
            ? { ...g, tabs: fromTabs, active: fromActive }
            : g.id === toId
            ? { ...g, tabs: insert(g.tabs), active: index }
            : g
        )
        .filter((g) => g.id !== fromId || g.tabs.length > 0);
    }
    setG(next);
    setFocusedId(toId);
  }

  function splitWith(index: number, side: "left" | "right", fromId: number, move: boolean) {
    const gs = groupsRef.current;
    if (gs.length >= 2) return;
    const from = gs.find((g) => g.id === fromId);
    if (!from) return;
    const created: Group = { id: groupSeq.current++, tabs: [index], active: index };
    let rest = gs;
    if (move && from.tabs.length > 1) {
      const tabs = from.tabs.filter((t) => t !== index);
      const active = from.active === index ? neighbourOf(tabs, from.tabs.indexOf(index)) : from.active;
      rest = gs.map((g) => (g.id === fromId ? { ...g, tabs, active } : g));
    }
    setG(side === "left" ? [created, ...rest] : [...rest, created]);
    setFocusedId(created.id);
    setRatio(0.5);
  }

  function splitRight() {
    if (focused.active === -1) return toast("Open a file first, then split the editor");
    splitWith(focused.active, "right", focused.id, false);
  }

  function closeGroup(gid: number) {
    const gs = groupsRef.current;
    const g = gs.find((x) => x.id === gid);
    const other = gs.find((x) => x.id !== gid);
    if (!g || !other) return;
    const tabs = [...other.tabs, ...g.tabs.filter((t) => !other.tabs.includes(t))];
    setG([{ ...other, tabs }]);
    setFocusedId(other.id);
  }

  function dropTab(toGid: number, before: number | null) {
    const d = dragTab;
    setDragTab(null);
    if (d) moveTab(d.groupId, d.index, toGid, before);
  }

  function dropZone(toGid: number, zone: DropZone) {
    const d = dragTab;
    setDragTab(null);
    if (!d) return;
    if (zone === "center") {
      if (d.groupId !== toGid) moveTab(d.groupId, d.index, toGid, null);
    } else splitWith(d.index, zone, d.groupId, true);
  }

  const ui: UI = {
    vs,
    themeId,
    setThemeId,
    previewTheme: setPreviewId,
    viewMode,
    setViewMode: (m) => {
      setViewModeState(m);
      localStorage.setItem("viewMode", m);
    },
    minimapOn,
    setMinimapOn: (v) => {
      setMinimapOnState(v);
      localStorage.setItem("minimap", v ? "1" : "0");
    },
    sideView,
    sideOpen,
    showSideView: (v) => {
      setSideView(v);
      setSideOpen(true);
    },
    setSideOpen,
    panelOpen,
    panelTab,
    panelHeight,
    setPanelHeight: (h) => {
      setPanelHeightState(h);
      localStorage.setItem("panelHeight", String(Math.round(h)));
    },
    openPanel: (tab) => {
      setPanelTab(tab);
      setPanelOpen(true);
    },
    closePanel: () => setPanelOpen(false),
    paletteOpen,
    paletteMode,
    openPalette: (m) => {
      setPaletteMode(m);
      setPaletteOpen(true);
    },
    closePalette: () => setPaletteOpen(false),
    openPage,
    goHome,
    splitRight,
    groupCount: groups.length,
    minimapWidth,
    setMinimapWidth: (w) => {
      setMinimapWidthState(w);
      localStorage.setItem("minimapWidth", String(Math.round(w)));
    },
    goto,
    clearGoto: useCallback(() => setGoto(null), []),
    cursor,
    setCursor: useCallback((c: { ln: number; col: number }) => setCursor(c), []),
    toast,
    resumeUrl,
    isMobile,
    modKey: MOD,
  };

  // global keyboard shortcuts
  const uiRef = useRef(ui);
  uiRef.current = ui;
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const u = uiRef.current;
      const mod = e.metaKey || e.ctrlKey;
      const k = e.key.toLowerCase();
      if (mod && !e.shiftKey && !e.altKey && k === "p") {
        e.preventDefault();
        u.openPalette("files");
      } else if ((mod && e.shiftKey && k === "p") || e.key === "F1") {
        e.preventDefault();
        u.openPalette("commands");
      } else if (e.ctrlKey && (e.key === "`" || e.code === "Backquote")) {
        e.preventDefault();
        u.panelOpen && u.panelTab === "terminal" ? u.closePanel() : u.openPanel("terminal");
      } else if (mod && !e.shiftKey && !e.altKey && k === "b") {
        e.preventDefault();
        u.setSideOpen(!u.sideOpen);
      } else if (mod && !e.shiftKey && !e.altKey && e.key === "\\") {
        e.preventDefault();
        u.splitRight();
      } else if (mod && e.shiftKey && ["e", "f", "g", "x"].includes(k)) {
        e.preventDefault();
        u.showSideView(({ e: "explorer", f: "search", g: "git", x: "extensions" } as const)[k as "e"]);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const theme = useMemo(
    () =>
      createTheme({
        palette: {
          mode: vs.type,
          primary: { main: vs.accent },
          background: { default: vs.editor, paper: vs.widgetBg },
          text: { primary: vs.text, secondary: vs.muted },
          divider: vs.border,
        },
        components: {
          MuiCssBaseline: {
            styleOverrides: {
              body: { scrollbarColor: `${vs.scrollThumb} transparent`, overflow: "hidden" },
              "*::-webkit-scrollbar": { width: 10, height: 10 },
              "*::-webkit-scrollbar-track": { background: "transparent" },
              "*::-webkit-scrollbar-thumb": { backgroundColor: vs.scrollThumb, borderRadius: 0 },
              "*::-webkit-scrollbar-thumb:hover": { backgroundColor: vs.muted },
              "::selection": { backgroundColor: vs.listActiveBg, color: vs.listActiveFg },
            },
          },
          MuiDivider: { styleOverrides: { root: { borderColor: vs.border } } },
          MuiTooltip: { defaultProps: { enterDelay: 400 } },
        },
      }),
    [vs]
  );

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline enableColorScheme />
      <UIContext.Provider value={ui}>
        <Box
          sx={{
            height: "100vh",
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
            backgroundColor: vs.editor,
            color: vs.text,
          }}
        >
          <Box sx={{ flex: 1, minHeight: 0, display: "flex", position: "relative" }}>
            <Sidebar />
            {sideOpen && isMobile && (
              <Box
                onClick={() => setSideOpen(false)}
                sx={{ position: "absolute", inset: 0, left: 48, zIndex: 1100, backgroundColor: "rgba(0,0,0,0.35)" }}
              />
            )}
            {sideOpen && isMobile && <SidePanel width={250} />}
            {sideOpen && !isMobile && (
              <Box sx={{ position: "relative", flexShrink: 0, height: "100%", display: "flex" }}>
                <SidePanel width={sideWidth} />
                <Box
                  onMouseDown={startSideResize}
                  onDoubleClick={() => setSideWidth(250)}
                  title="Drag to resize, double-click to reset"
                  sx={{
                    position: "absolute",
                    right: -3,
                    top: 0,
                    bottom: 0,
                    width: 6,
                    cursor: "ew-resize",
                    zIndex: 60,
                    "&:hover": { backgroundColor: vs.accent, opacity: 0.6 },
                  }}
                />
              </Box>
            )}
            <Box sx={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
              <EditorGroups
                groups={groups}
                focusedId={focused.id}
                dragTab={dragTab}
                ratio={ratio}
                setRatio={setRatio}
                onFocus={setFocusedId}
                onActivate={activate}
                onClose={closeTab}
                onHome={(gid) => activate(gid, -1)}
                onDragTab={setDragTab}
                onDropTab={dropTab}
                onDropZone={dropZone}
                onSplit={splitRight}
                onCloseGroup={closeGroup}
              />
              <BottomPanel />
            </Box>
          </Box>
          <Footer />
        </Box>
        <CommandPalette />
        <Snackbar
          open={Boolean(toastMsg)}
          message={toastMsg}
          autoHideDuration={2400}
          onClose={() => setToastMsg("")}
          anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
          sx={{ bottom: { xs: 36, sm: 36 } }}
        />
      </UIContext.Provider>
    </ThemeProvider>
  );
}
