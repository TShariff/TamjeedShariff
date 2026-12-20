import { Box, Tooltip } from "@mui/material";
import { lazy, Suspense, useEffect, useState } from "react";
import { VscCode, VscPreview, VscListSelection } from "react-icons/vsc";
import { useUI } from "../context/UIContext";
import { slugify, useMarkdown } from "../content/pageContent";
import Home from "../pages/Home";
import { pages } from "../pages/pages";
import Breadcrumbs from "./Breadcrumbs";
import MDContainer from "./MDContainer";
import Minimap from "./Minimap";
import SourceView from "./SourceView";

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "");

const SparrowDemo = lazy(() => import("../demo/SparrowDemo"));

function PageView({ name }: { name: string }) {
  const { viewMode } = useUI();
  const content = useMarkdown(name);
  if (content === null) return null;
  return viewMode === "source" ? (
    <SourceView content={content} />
  ) : (
    <MDContainer content={content} />
  );
}

function stripMd(s: string) {
  return s
    .replace(/^\s*(#{1,6}|[-*])\s+/, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[*_`]/g, "");
}

interface EditorProps {
  groupId: number;
  active: number; // page index, or -1 for the welcome page
  focused: boolean;
  onHome: () => void;
}

export default function Editor({ groupId, active, focused, onHome }: EditorProps) {
  const ui = useUI();
  const { vs, viewMode, minimapOn, goto, clearGoto, setCursor, isMobile } = ui;
  const [scrollEl, setScrollEl] = useState<HTMLDivElement | null>(null);
  const page = pages.find((p) => p.index === active);
  const content = useMarkdown(page?.name);

  // new file: back to the top
  useEffect(() => {
    if (scrollEl) scrollEl.scrollTop = 0;
    if (focused) setCursor({ ln: 1, col: 1 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, scrollEl]);

  useEffect(() => {
    if (scrollEl) scrollEl.scrollTop = 0;
  }, [viewMode, scrollEl]);

  // jump to a heading / line / search hit once the file is on screen
  useEffect(() => {
    if (!goto || !scrollEl || goto.groupId !== groupId || goto.pageIndex !== active || content === null) return;
    const id = requestAnimationFrame(() => {
      let target: Element | null = null;
      if (viewMode === "source" && goto.line) {
        target = scrollEl.querySelector(`[data-line="${goto.line}"]`);
        setCursor({ ln: goto.line, col: 1 });
      } else if (goto.text) {
        const wanted = norm(stripMd(goto.text)).slice(0, 40);
        const bySlug = scrollEl.querySelector(`[id="${slugify(goto.text)}"]`);
        if (bySlug) target = bySlug;
        else if (wanted) {
          const blocks = scrollEl.querySelectorAll("p, li, h1, h2, h3, td");
          for (const b of Array.from(blocks)) {
            if (norm(b.textContent || "").includes(wanted)) {
              target = b;
              break;
            }
          }
        }
      }
      if (target) {
        const top =
          (target as HTMLElement).getBoundingClientRect().top -
          scrollEl.getBoundingClientRect().top +
          scrollEl.scrollTop -
          60;
        scrollEl.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
        (target as HTMLElement).animate(
          [{ backgroundColor: vs.listActiveBg }, { backgroundColor: "transparent" }],
          { duration: 1600, easing: "ease-out" }
        );
      }
      clearGoto();
    });
    return () => cancelAnimationFrame(id);
  }, [goto, groupId, active, content, viewMode, scrollEl, vs, clearGoto, setCursor]);

  const actionSx = (on: boolean) => ({
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    width: 22,
    height: 22,
    borderRadius: "4px",
    cursor: "pointer",
    fontSize: 16,
    color: on ? vs.text : vs.muted,
    backgroundColor: on ? vs.listHoverBg : "transparent",
    "&:hover": { backgroundColor: vs.listHoverBg, color: vs.text },
  });

  return (
    <Box sx={{ display: "flex", flexDirection: "column", flex: 1, minHeight: 0 }}>
      <Box sx={{ display: "flex", alignItems: "center", backgroundColor: vs.editor }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Breadcrumbs file={page?.name} onHome={onHome} />
        </Box>
        {page && !page.app && (
          <Box sx={{ display: "flex", gap: 0.5, pr: 1.5 }}>
            {!isMobile && (
              <Tooltip title={minimapOn ? "Hide minimap" : "Show minimap"} arrow>
                <Box sx={actionSx(minimapOn)} onClick={() => ui.setMinimapOn(!minimapOn)}>
                  <VscListSelection />
                </Box>
              </Tooltip>
            )}
            <Tooltip
              title={viewMode === "preview" ? "Show Markdown source" : "Show preview"}
              arrow
            >
              <Box
                sx={actionSx(false)}
                onClick={() => ui.setViewMode(viewMode === "preview" ? "source" : "preview")}
              >
                {viewMode === "preview" ? <VscCode /> : <VscPreview />}
              </Box>
            </Tooltip>
          </Box>
        )}
      </Box>

      <Box sx={{ display: "flex", flex: 1, minHeight: 0 }}>
        <Box
          ref={setScrollEl}
          sx={{ flex: 1, minWidth: 0, overflowY: "auto", position: "relative" }}
        >
          <Box
            key={active}
            sx={{
              minHeight: "100%",
              animation: "pageIn .22s ease-out",
              "@keyframes pageIn": {
                from: { opacity: 0, transform: "translateY(6px)" },
                to: { opacity: 1, transform: "none" },
              },
              "@media (prefers-reduced-motion: reduce)": { animation: "none" },
            }}
          >
            {page?.app ? (
              <Suspense fallback={null}>
                <SparrowDemo />
              </Suspense>
            ) : page ? (
              <PageView name={page.name} />
            ) : (
              <Home />
            )}
          </Box>
        </Box>
        {page && !page.app && minimapOn && !isMobile && content !== null && (
          <Minimap content={content} scrollEl={scrollEl} />
        )}
      </Box>
    </Box>
  );
}
