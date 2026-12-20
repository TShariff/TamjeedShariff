import { Box } from "@mui/material";
import { Fragment, ReactNode, useMemo } from "react";
import { useUI } from "../context/UIContext";
import { VSTheme } from "../theme/themes";

const MONO = "Menlo, Monaco, Consolas, 'Courier New', monospace";

const INLINE =
  /(\*\*[^*]+\*\*)|(`[^`]+`)|(\[[^\]]*\]\([^)]*\))|(_[^_]+_)|(&nbsp;)/g;

function renderInline(text: string, s: VSTheme["syntax"]): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let k = 0;
  for (const m of Array.from(text.matchAll(INLINE))) {
    const i = m.index ?? 0;
    if (i > last) out.push(<Fragment key={k++}>{text.slice(last, i)}</Fragment>);
    const tok = m[0];
    if (m[1]) {
      out.push(
        <span key={k++}>
          <span style={{ color: s.punct }}>**</span>
          <span style={{ color: s.bold, fontWeight: 700 }}>{tok.slice(2, -2)}</span>
          <span style={{ color: s.punct }}>**</span>
        </span>
      );
    } else if (m[2]) {
      out.push(
        <span key={k++} style={{ color: s.code }}>
          {tok}
        </span>
      );
    } else if (m[3]) {
      const close = tok.indexOf("](");
      out.push(
        <span key={k++}>
          <span style={{ color: s.punct }}>[</span>
          <span style={{ color: s.link }}>{tok.slice(1, close)}</span>
          <span style={{ color: s.punct }}>](</span>
          <span style={{ color: s.url, textDecoration: "underline" }}>
            {tok.slice(close + 2, -1)}
          </span>
          <span style={{ color: s.punct }}>)</span>
        </span>
      );
    } else if (m[4]) {
      out.push(
        <span key={k++} style={{ color: s.italic, fontStyle: "italic" }}>
          {tok}
        </span>
      );
    } else {
      out.push(
        <span key={k++} style={{ color: s.url }}>
          {tok}
        </span>
      );
    }
    last = i + tok.length;
  }
  if (last < text.length) out.push(<Fragment key={k++}>{text.slice(last)}</Fragment>);
  return out;
}

function renderLine(line: string, s: VSTheme["syntax"]): ReactNode {
  const h = line.match(/^(#{1,6})(\s.*)?$/);
  if (h) {
    return (
      <span style={{ color: s.heading, fontWeight: 700 }}>
        <span style={{ color: s.punct }}>{h[1]}</span>
        {h[2]}
      </span>
    );
  }
  const b = line.match(/^(\s*)([-*])(\s)(.*)$/);
  if (b) {
    return (
      <>
        {b[1]}
        <span style={{ color: s.punct }}>{b[2]}</span>
        {b[3]}
        {renderInline(b[4], s)}
      </>
    );
  }
  return <>{renderInline(line, s)}</>;
}

export default function SourceView({ content }: { content: string }) {
  const { vs, cursor, setCursor } = useUI();
  const lines = useMemo(() => content.replace(/\n$/, "").split("\n"), [content]);
  const digits = String(lines.length).length;

  function handleClick(e: React.MouseEvent<HTMLDivElement>, ln: number) {
    const el = e.currentTarget;
    let col = 1;
    const sel = window.getSelection();
    if (sel && sel.rangeCount && sel.anchorNode && el.contains(sel.anchorNode)) {
      const r = document.createRange();
      r.selectNodeContents(el);
      r.setEnd(sel.anchorNode, sel.anchorOffset);
      col = r.toString().length + 1;
    }
    setCursor({ ln, col });
  }

  return (
    <Box
      sx={{
        fontFamily: MONO,
        fontSize: 13,
        lineHeight: "20px",
        color: vs.text,
        py: 1,
        pb: 6,
        minHeight: "100%",
      }}
    >
      {lines.map((line, i) => {
        const ln = i + 1;
        const active = cursor.ln === ln;
        return (
          <Box
            key={i}
            data-line={ln}
            sx={{
              display: "flex",
              backgroundColor: active ? vs.listHoverBg : "transparent",
            }}
          >
            <Box
              sx={{
                width: `${digits + 3}ch`,
                flexShrink: 0,
                pr: 2,
                textAlign: "right",
                color: active ? vs.text : vs.muted,
                userSelect: "none",
              }}
            >
              {ln}
            </Box>
            <Box
              onClick={(e) => handleClick(e, ln)}
              sx={{
                flex: 1,
                minWidth: 0,
                whiteSpace: "pre-wrap",
                wordBreak: "break-word",
                pr: 2,
              }}
            >
              {line === "" ? "\u200b" : renderLine(line, vs.syntax)}
            </Box>
          </Box>
        );
      })}
    </Box>
  );
}
