import { Box, InputBase } from "@mui/material";
import { Fragment, ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { VscHome, VscSymbolColor, VscTerminal } from "react-icons/vsc";
import PageIcon from "./PageIcon";
import { buildCommands, fuzzy, fuzzyScore } from "../commands/commands";
import { useUI } from "../context/UIContext";
import { pages } from "../pages/pages";
import { themes } from "../theme/themes";

interface Item {
  key: string;
  label: string;
  hint?: string;
  icon?: ReactNode;
  hits: number[];
  run: () => void;
  onFocus?: () => void;
}

function Highlighted({ text, hits, color }: { text: string; hits: number[]; color: string }) {
  const set = new Set(hits);
  return (
    <>
      {Array.from(text).map((ch, i) => (
        <Fragment key={i}>
          {set.has(i) ? <span style={{ color, fontWeight: 700 }}>{ch}</span> : ch}
        </Fragment>
      ))}
    </>
  );
}

export default function CommandPalette() {
  const ui = useUI();
  const { vs, paletteOpen, paletteMode, closePalette, modKey } = ui;
  const [query, setQuery] = useState("");
  const [sel, setSel] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const committed = useRef(false);

  // ">" typed into the file picker flips it to command mode, like VS Code
  const mode = paletteMode === "files" && query.startsWith(">") ? "commands" : paletteMode;
  const q = mode === "commands" && query.startsWith(">") ? query.slice(1).trim() : query.trim();

  useEffect(() => {
    if (!paletteOpen) return;
    committed.current = false;
    setQuery(paletteMode === "commands" ? ">" : "");
    setSel(0);
    setTimeout(() => inputRef.current?.focus(), 0);
  }, [paletteOpen, paletteMode]);

  const items: Item[] = useMemo(() => {
    const out: Item[] = [];
    const push = (it: Omit<Item, "hits">, text: string) => {
      const hits = fuzzy(q, text);
      if (hits) out.push({ ...it, hits });
    };
    if (mode === "files") {
      push(
        {
          key: "home",
          label: "Welcome",
          hint: "home",
          icon: <VscHome />,
          run: () => ui.goHome(),
        },
        "Welcome"
      );
      for (const p of pages) {
        push(
          {
            key: p.name,
            label: p.name,
            hint: "pages",
            icon: <PageIcon page={p} />,
            run: () => ui.openPage(p.index),
          },
          p.name
        );
      }
    } else if (mode === "themes") {
      for (const t of themes) {
        push(
          {
            key: t.id,
            label: t.label,
            hint: t.id === ui.themeId ? "current" : t.type,
            icon: <VscSymbolColor />,
            run: () => {
              committed.current = true;
              ui.setThemeId(t.id);
            },
            onFocus: () => ui.previewTheme(t.id),
          },
          t.label
        );
      }
    } else {
      for (const c of buildCommands(ui, modKey)) {
        push(
          {
            key: c.id,
            label: c.label,
            hint: c.keys,
            icon: <VscTerminal />,
            run: c.run,
          },
          c.label
        );
      }
    }
    if (q) out.sort((a, b) => fuzzyScore(b.hits, b.label) - fuzzyScore(a.hits, a.label));
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, q, ui.themeId, ui.minimapOn, ui.viewMode, ui.panelOpen, ui.panelTab, ui.sideOpen, ui.resumeUrl]);

  useEffect(() => setSel(0), [q, mode]);

  // live theme preview while arrowing through themes
  useEffect(() => {
    if (!paletteOpen) return;
    if (mode === "themes") items[sel]?.onFocus?.();
  }, [sel, items, mode, paletteOpen]);

  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>(`[data-i="${sel}"]`);
    el?.scrollIntoView({ block: "nearest" });
  }, [sel]);

  function close() {
    if (mode === "themes" && !committed.current) ui.previewTheme(null);
    closePalette();
  }

  function choose(i: number) {
    const it = items[i];
    if (!it) return;
    const toThemes = it.key === "theme" || it.key === "files";
    it.run();
    if (!toThemes) closePalette();
    if (mode === "themes") ui.previewTheme(null);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSel((s) => (items.length ? (s + 1) % items.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSel((s) => (items.length ? (s - 1 + items.length) % items.length : 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      choose(sel);
    } else if (e.key === "Escape") {
      e.preventDefault();
      close();
    }
  }

  if (!paletteOpen) return null;

  const placeholder =
    mode === "files"
      ? "Search files by name (type > for commands)"
      : mode === "themes"
      ? "Select Color Theme (↑↓ to preview)"
      : "Type a command";

  return (
    <Box
      onMouseDown={close}
      sx={{ position: "fixed", inset: 0, zIndex: 2000, display: "flex", justifyContent: "center", alignItems: "flex-start" }}
    >
      <Box
        onMouseDown={(e) => e.stopPropagation()}
        sx={{
          mt: "10vh",
          width: "min(600px, 92vw)",
          backgroundColor: vs.widgetBg,
          color: vs.text,
          border: `1px solid ${vs.border}`,
          borderRadius: "6px",
          boxShadow: "0 8px 32px rgba(0,0,0,0.45)",
          overflow: "hidden",
          animation: "palIn .12s ease-out",
          "@keyframes palIn": {
            from: { opacity: 0, transform: "translateY(-6px)" },
            to: { opacity: 1, transform: "none" },
          },
        }}
      >
        <Box sx={{ p: 0.8 }}>
          <InputBase
            inputRef={inputRef}
            autoFocus
            fullWidth
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder={placeholder}
            sx={{
              px: 1,
              py: 0.3,
              fontSize: 13,
              color: vs.text,
              backgroundColor: vs.inputBg,
              border: `1px solid ${vs.accent}`,
              borderRadius: "3px",
            }}
          />
        </Box>
        <Box ref={listRef} sx={{ maxHeight: 340, overflowY: "auto", pb: 0.5 }}>
          {items.length === 0 && (
            <Box sx={{ px: 2, py: 1, fontSize: 13, color: vs.muted }}>No matching results</Box>
          )}
          {items.map((it, i) => (
            <Box
              key={it.key}
              data-i={i}
              onMouseMove={() => i !== sel && setSel(i)}
              onClick={() => choose(i)}
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 1,
                px: 1.5,
                height: 24,
                fontSize: 13,
                cursor: "pointer",
                color: i === sel ? vs.listActiveFg : vs.text,
                backgroundColor: i === sel ? vs.listActiveBg : "transparent",
              }}
            >
              <Box sx={{ display: "flex", fontSize: 15, opacity: 0.85 }}>{it.icon}</Box>
              <Box sx={{ flex: 1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                <Highlighted text={it.label} hits={it.hits} color={vs.accent} />
              </Box>
              {it.hint && (
                <Box sx={{ fontSize: 11, color: i === sel ? vs.listActiveFg : vs.muted, opacity: 0.8 }}>
                  {it.hint}
                </Box>
              )}
            </Box>
          ))}
        </Box>
      </Box>
    </Box>
  );
}
