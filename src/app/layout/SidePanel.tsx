import { Box, InputBase } from "@mui/material";
import { useEffect, useMemo, useState } from "react";
import { VscCaseSensitive, VscChevronDown, VscChevronRight } from "react-icons/vsc";
import { useLocation } from "react-router-dom";
import { useUI } from "../context/UIContext";
import { loadAllPages, parseOutline, useMarkdown } from "../content/pageContent";
import { pages } from "../pages/pages";
import PageIcon from "../components/PageIcon";
import AppTree, { SectionHeader } from "./AppTree";
import ExtensionsView from "./ExtensionsView";
import GitView from "./GitView";

function Title({ children }: { children: string }) {
  const { vs } = useUI();
  return (
    <Box sx={{ px: 2, height: 35, display: "flex", alignItems: "center", fontSize: 11, color: vs.muted, letterSpacing: 0.5 }}>
      {children}
    </Box>
  );
}

function Outline() {
  const ui = useUI();
  const { vs } = ui;
  const { pathname } = useLocation();
  const [open, setOpen] = useState(true);
  const page = pages.find((p) => p.route === pathname);
  const md = useMarkdown(page?.name);
  const items = useMemo(() => (md ? parseOutline(md) : []), [md]);
  return (
    <Box sx={{ mt: 1 }}>
      <SectionHeader label="Outline" open={open} onToggle={() => setOpen(!open)} />
      {open &&
        (items.length === 0 ? (
          <Box sx={{ px: 2, py: 0.5, fontSize: 12, color: vs.muted }}>
            {page ? "No symbols found in this file." : "Open a file to see its outline."}
          </Box>
        ) : (
          items.map((it, i) => (
            <Box
              key={i}
              onClick={() => ui.openPage(page!.index, { line: it.line, text: it.text })}
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 0.6,
                height: 22,
                pl: 1.5 + (it.level - 1) * 1.2,
                pr: 1,
                fontSize: 13,
                cursor: "pointer",
                color: vs.text,
                whiteSpace: "nowrap",
                "&:hover": { backgroundColor: vs.listHoverBg },
              }}
            >
              <Box sx={{ fontSize: 10, color: vs.syntax.heading, fontWeight: 700, width: 14 }}>
                {it.level === 2 && !/^#/.test(it.text) ? "#" : "#".repeat(it.level)}
              </Box>
              <Box sx={{ overflow: "hidden", textOverflow: "ellipsis" }}>{it.text}</Box>
            </Box>
          ))
        ))}
    </Box>
  );
}

interface Hit {
  file: string;
  index: number;
  line: number;
  text: string;
  start: number;
  len: number;
}

function SearchView() {
  const ui = useUI();
  const { vs } = ui;
  const [q, setQ] = useState("");
  const [caseSens, setCaseSens] = useState(false);
  const [docs, setDocs] = useState<Record<string, string> | null>(null);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  useEffect(() => {
    loadAllPages().then(setDocs);
  }, []);

  const groups = useMemo(() => {
    const out: Record<string, Hit[]> = {};
    let total = 0;
    if (!docs || q.trim().length < 2) return { out, total };
    const needle = caseSens ? q : q.toLowerCase();
    for (const p of pages) {
      const lines = (docs[p.name] || "").split("\n");
      for (let i = 0; i < lines.length && total < 300; i++) {
        const line = lines[i];
        const hay = caseSens ? line : line.toLowerCase();
        const at = hay.indexOf(needle);
        if (at !== -1) {
          (out[p.name] ||= []).push({ file: p.name, index: p.index, line: i + 1, text: line, start: at, len: needle.length });
          total++;
        }
      }
    }
    return { out, total };
  }, [docs, q, caseSens]);

  return (
    <Box>
      <Title>SEARCH</Title>
      <Box sx={{ px: 1.5, pb: 1 }}>
        <Box sx={{ display: "flex", alignItems: "center", backgroundColor: vs.inputBg, border: `1px solid transparent`, "&:focus-within": { borderColor: vs.accent }, borderRadius: "2px" }}>
          <InputBase
            autoFocus
            fullWidth
            placeholder="Search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            sx={{ px: 1, fontSize: 13, color: vs.text, height: 26 }}
          />
          <Box
            onClick={() => setCaseSens(!caseSens)}
            title="Match Case"
            sx={{ display: "flex", p: 0.4, mr: 0.4, cursor: "pointer", borderRadius: "3px", fontSize: 16, color: caseSens ? vs.text : vs.muted, backgroundColor: caseSens ? vs.listActiveBg : "transparent" }}
          >
            <VscCaseSensitive />
          </Box>
        </Box>
        {q.trim().length >= 2 && (
          <Box sx={{ mt: 1, fontSize: 12, color: vs.muted }}>
            {groups.total
              ? `${groups.total} result${groups.total > 1 ? "s" : ""} in ${Object.keys(groups.out).length} file${Object.keys(groups.out).length > 1 ? "s" : ""}`
              : "No results found."}
          </Box>
        )}
      </Box>
      {Object.entries(groups.out).map(([file, hits]) => (
        <Box key={file}>
          <Box
            onClick={() => setCollapsed({ ...collapsed, [file]: !collapsed[file] })}
            sx={{ display: "flex", alignItems: "center", gap: 0.5, height: 22, px: 0.5, cursor: "pointer", fontSize: 13, "&:hover": { backgroundColor: vs.listHoverBg } }}
          >
            {collapsed[file] ? <VscChevronRight /> : <VscChevronDown />}
            <PageIcon page={pages.find((p) => p.name === file)} />
            <Box sx={{ flex: 1 }}>{file}</Box>
            <Box sx={{ mr: 1, px: 0.8, borderRadius: "8px", backgroundColor: vs.statusBar, color: "#fff", fontSize: 10 }}>{hits.length}</Box>
          </Box>
          {!collapsed[file] &&
            hits.map((h, i) => {
              const from = Math.max(0, h.start - 18);
              return (
                <Box
                  key={i}
                  onClick={() => ui.openPage(h.index, { line: h.line, text: h.text })}
                  sx={{ pl: 4, pr: 1, height: 22, display: "flex", alignItems: "center", fontSize: 12.5, cursor: "pointer", whiteSpace: "pre", overflow: "hidden", color: vs.muted, "&:hover": { backgroundColor: vs.listHoverBg } }}
                >
                  {from > 0 ? "…" : ""}
                  {h.text.slice(from, h.start)}
                  <Box component="span" sx={{ backgroundColor: "rgba(234,92,0,0.33)", color: vs.text }}>
                    {h.text.slice(h.start, h.start + h.len)}
                  </Box>
                  {h.text.slice(h.start + h.len, h.start + h.len + 60)}
                </Box>
              );
            })}
        </Box>
      ))}
    </Box>
  );
}

export default function SidePanel({ width }: { width: number }) {
  const { vs, sideView, isMobile } = useUI();
  return (
    <Box
      sx={{
        width,
        flexShrink: 0,
        height: "100%",
        overflowY: "auto",
        overflowX: "hidden",
        backgroundColor: vs.sidebar,
        color: vs.text,
        borderRight: `1px solid ${vs.border}`,
        ...(isMobile && {
          position: "absolute",
          left: 48,
          top: 0,
          bottom: 0,
          zIndex: 1200,
          boxShadow: "6px 0 16px rgba(0,0,0,0.4)",
        }),
      }}
    >
      {sideView === "explorer" && (
        <>
          <Title>EXPLORER</Title>
          <AppTree />
          <Outline />
        </>
      )}
      {sideView === "search" && <SearchView />}
      {sideView === "git" && <GitView />}
      {sideView === "extensions" && <ExtensionsView />}
    </Box>
  );
}
