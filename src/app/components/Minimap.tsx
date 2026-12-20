import { Box } from "@mui/material";
import { useCallback, useEffect, useRef, useState } from "react";
import { useUI } from "../context/UIContext";

interface Props {
  content: string;
  scrollEl: HTMLElement | null;
}

const LINE_H = 3;

export default function Minimap({ content, scrollEl }: Props) {
  const { vs, minimapWidth: WIDTH, setMinimapWidth } = useUI();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [slider, setSlider] = useState({ top: 0, height: 0 });
  const [height, setHeight] = useState(0);
  const dragging = useRef(false);

  const lines = content.replace(/\n$/, "").split("\n");
  const contentH = Math.min(lines.length * LINE_H, height || lines.length * LINE_H);

  // draw the blocks
  useEffect(() => {
    const c = canvasRef.current;
    if (!c || !contentH) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = WIDTH * dpr;
    c.height = contentH * dpr;
    c.style.width = `${WIDTH}px`;
    c.style.height = `${contentH}px`;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, WIDTH, contentH);
    const step = contentH / lines.length;
    lines.forEach((line, i) => {
      if (!line.trim()) return;
      const heading = /^#{1,3}\s/.test(line);
      const bold = /^\*\*/.test(line);
      ctx.fillStyle = heading ? vs.syntax.heading : bold ? vs.syntax.bold : vs.muted;
      ctx.globalAlpha = heading || bold ? 0.95 : 0.45;
      const w = Math.min(WIDTH - 8, 6 + line.length * 0.7);
      ctx.fillRect(4, i * step, w, Math.max(1, Math.min(2, step - 0.5)));
    });
    ctx.globalAlpha = 1;
  }, [lines, contentH, vs, WIDTH]);

  const sync = useCallback(() => {
    if (!scrollEl) return;
    const { scrollTop, scrollHeight, clientHeight } = scrollEl;
    setHeight(clientHeight);
    const ratio = clientHeight / Math.max(scrollHeight, 1);
    const h = Math.min(contentH, Math.max(12, contentH * ratio));
    const maxScroll = Math.max(scrollHeight - clientHeight, 1);
    const top = (scrollTop / maxScroll) * Math.max(contentH - h, 0);
    setSlider({ top, height: scrollHeight <= clientHeight ? 0 : h });
  }, [scrollEl, contentH]);

  useEffect(() => {
    if (!scrollEl) return;
    sync();
    scrollEl.addEventListener("scroll", sync, { passive: true });
    const ro = new ResizeObserver(sync);
    ro.observe(scrollEl);
    if (scrollEl.firstElementChild) ro.observe(scrollEl.firstElementChild);
    return () => {
      scrollEl.removeEventListener("scroll", sync);
      ro.disconnect();
    };
  }, [scrollEl, sync, content]);

  function scrollTo(clientY: number) {
    if (!scrollEl || !wrapRef.current) return;
    const rect = wrapRef.current.getBoundingClientRect();
    const y = clientY - rect.top - slider.height / 2;
    const range = Math.max(contentH - slider.height, 1);
    const ratio = Math.min(1, Math.max(0, y / range));
    scrollEl.scrollTop = ratio * (scrollEl.scrollHeight - scrollEl.clientHeight);
  }

  function startResize(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startW = WIDTH;
    document.body.style.userSelect = "none";
    const move = (ev: MouseEvent) =>
      setMinimapWidth(Math.min(220, Math.max(40, startW + (startX - ev.clientX))));
    const up = () => {
      document.body.style.userSelect = "";
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
    };
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
  }

  return (
    <Box
      ref={wrapRef}
      onMouseDown={(e) => {
        dragging.current = true;
        scrollTo(e.clientY);
        const move = (ev: MouseEvent) => dragging.current && scrollTo(ev.clientY);
        const up = () => {
          dragging.current = false;
          window.removeEventListener("mousemove", move);
          window.removeEventListener("mouseup", up);
        };
        window.addEventListener("mousemove", move);
        window.addEventListener("mouseup", up);
      }}
      sx={{
        position: "relative",
        width: WIDTH,
        flexShrink: 0,
        cursor: "pointer",
        userSelect: "none",
        backgroundColor: vs.editor,
        borderLeft: `1px solid ${vs.border}`,
        "&:hover .mm-slider": { opacity: 1 },
      }}
    >
      <Box
        onMouseDown={startResize}
        title="Drag to resize minimap"
        sx={{
          position: "absolute",
          left: -3,
          top: 0,
          bottom: 0,
          width: 6,
          cursor: "ew-resize",
          zIndex: 3,
          "&:hover": { backgroundColor: vs.accent, opacity: 0.6 },
        }}
      />
      <canvas ref={canvasRef} style={{ display: "block" }} />
      {slider.height > 0 && (
        <Box
          className="mm-slider"
          sx={{
            position: "absolute",
            left: 0,
            right: 0,
            top: slider.top,
            height: slider.height,
            backgroundColor:
              vs.type === "dark" ? "rgba(121,121,121,0.3)" : "rgba(100,100,100,0.2)",
            opacity: 0.7,
            transition: "opacity .15s",
          }}
        />
      )}
    </Box>
  );
}
