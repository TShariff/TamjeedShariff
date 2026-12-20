import { Box } from "@mui/material";
import { useRef, useState } from "react";
import AppButtons, { DragTab } from "../layout/AppButtons";
import { pages } from "../pages/pages";
import { useUI } from "../context/UIContext";
import Editor from "./Editor";

export interface Group {
  id: number;
  tabs: number[];
  active: number; // page index, -1 = welcome
}

export type DropZone = "left" | "right" | "center";

interface Props {
  groups: Group[];
  focusedId: number;
  dragTab: DragTab | null;
  ratio: number;
  setRatio: (r: number) => void;
  onFocus: (groupId: number) => void;
  onActivate: (groupId: number, index: number) => void;
  onClose: (groupId: number, index: number) => void;
  onHome: (groupId: number) => void;
  onDragTab: (d: DragTab | null) => void;
  onDropTab: (toGroup: number, before: number | null) => void;
  onDropZone: (toGroup: number, zone: DropZone) => void;
  onSplit: () => void;
  onCloseGroup: (groupId: number) => void;
}

function DropOverlay({
  groupCount,
  onDrop,
}: {
  groupCount: number;
  onDrop: (zone: DropZone) => void;
}) {
  const { vs } = useUI();
  const [zone, setZone] = useState<DropZone>("center");

  function zoneAt(e: React.DragEvent): DropZone {
    if (groupCount > 1) return "center";
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    return x > 0.65 ? "right" : x < 0.35 ? "left" : "center";
  }

  const rect =
    zone === "right"
      ? { left: "50%", right: 0 }
      : zone === "left"
      ? { left: 0, right: "50%" }
      : { left: 0, right: 0 };

  return (
    <Box
      onDragOver={(e) => {
        e.preventDefault();
        setZone(zoneAt(e));
      }}
      onDragLeave={() => setZone("center")}
      onDrop={(e) => {
        e.preventDefault();
        onDrop(zoneAt(e));
      }}
      sx={{ position: "absolute", top: 33, left: 0, right: 0, bottom: 0, zIndex: 40 }}
    >
      <Box
        sx={{
          position: "absolute",
          top: 0,
          bottom: 0,
          ...rect,
          backgroundColor: vs.listActiveBg,
          opacity: zone === "center" ? 0.25 : 0.6,
          border: `1px solid ${vs.accent}`,
          transition: "left .12s, right .12s",
          pointerEvents: "none",
        }}
      />
    </Box>
  );
}

export default function EditorGroups(p: Props) {
  const { vs, isMobile } = useUI();
  const rowRef = useRef<HTMLDivElement>(null);

  function startResize(e: React.MouseEvent) {
    e.preventDefault();
    document.body.style.userSelect = "none";
    const move = (ev: MouseEvent) => {
      const r = rowRef.current?.getBoundingClientRect();
      if (!r) return;
      p.setRatio(Math.min(0.8, Math.max(0.2, (ev.clientX - r.left) / r.width)));
    };
    const up = () => {
      document.body.style.userSelect = "";
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
    };
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
  }

  return (
    <Box ref={rowRef} sx={{ flex: 1, minHeight: 0, display: "flex" }}>
      {p.groups.map((g, i) => (
        <Box
          key={g.id}
          onMouseDownCapture={() => p.onFocus(g.id)}
          sx={{
            position: "relative",
            display: "flex",
            flexDirection: "column",
            minWidth: 0,
            minHeight: 0,
            flex: p.groups.length > 1 ? (i === 0 ? `0 0 ${p.ratio * 100}%` : "1 1 0") : 1,
            borderLeft: i > 0 ? `1px solid ${vs.border}` : "none",
          }}
        >
          <AppButtons
            groupId={g.id}
            pages={g.tabs
              .map((t) => pages.find((x) => x.index === t))
              .filter((x): x is (typeof pages)[number] => Boolean(x))}
            active={g.active}
            focused={g.id === p.focusedId}
            groupCount={p.groups.length}
            dragTab={p.dragTab}
            onActivate={(idx) => p.onActivate(g.id, idx)}
            onClose={(idx) => p.onClose(g.id, idx)}
            onFocus={() => p.onFocus(g.id)}
            onDragTab={p.onDragTab}
            onDropTab={(before) => p.onDropTab(g.id, before)}
            onSplit={p.onSplit}
            onCloseGroup={() => p.onCloseGroup(g.id)}
          />
          <Editor
            groupId={g.id}
            active={g.active}
            focused={g.id === p.focusedId}
            onHome={() => p.onHome(g.id)}
          />
          {p.dragTab && !isMobile && (
            <DropOverlay
              groupCount={p.groups.length}
              onDrop={(zone) => p.onDropZone(g.id, zone)}
            />
          )}
          {i > 0 && (
            <Box
              onMouseDown={startResize}
              onDoubleClick={() => p.setRatio(0.5)}
              title="Drag to resize, double-click to reset"
              sx={{
                position: "absolute",
                left: -3,
                top: 0,
                bottom: 0,
                width: 6,
                cursor: "ew-resize",
                zIndex: 50,
                "&:hover": { backgroundColor: vs.accent, opacity: 0.6 },
              }}
            />
          )}
        </Box>
      ))}
    </Box>
  );
}
