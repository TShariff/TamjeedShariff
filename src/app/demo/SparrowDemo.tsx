import { Box, Button, CircularProgress, Slider, Switch, Typography } from "@mui/material";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useUI } from "../context/UIContext";
import { Engine, loadEngine, OrderResult, RouteResult } from "./engine";
import { buildLayers, colorAt, ELEV_STOPS, Layers, SLOPE_MAX, SLOPE_STOPS, steepOverlay } from "./layers";

interface Meta {
  title: string;
  source: string;
  hillshade: string;
  rover: [number, number];
  waypoints: [number, number][];
}

type Tool = "pan" | "rover" | "wp" | "keepout";
type LayerName = "relief" | "elevation" | "slope";
type Pt = [number, number];

const MONO = "Menlo, Monaco, Consolas, 'Courier New', monospace";
const CLIMB_LIMIT = { fastest: 25, safest: 16 };

function fmtTime(s: number) {
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.round(s % 60)).padStart(2, "0")}`;
}
function fmtDist(m: number) {
  return m >= 1000 ? `${(m / 1000).toFixed(2)} km` : `${Math.round(m)} m`;
}

function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((res) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = () => res(null);
    img.src = url;
  });
}

function compass(az: number) {
  // the planner's sun azimuth runs from +x (east) counter-clockwise (+y = north)
  const names = ["E", "NE", "N", "NW", "W", "SW", "S", "SE"];
  return names[Math.round((((az % 360) + 360) % 360) / 45) % 8];
}

export default function SparrowDemo() {
  const { vs, isMobile } = useUI();
  const base = `${process.env.PUBLIC_URL}/sparrow`;

  const [engine, setEngine] = useState<Engine | null>(null);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [layers, setLayers] = useState<Layers | null>(null);
  const [error, setError] = useState("");
  const [loadMsg, setLoadMsg] = useState("Starting the planner (WebAssembly)…");

  const [tool, setTool] = useState<Tool>("wp");
  const [layer, setLayer] = useState<LayerName>("relief");
  const [contoursOn, setContoursOn] = useState(false);
  const [steepOn, setSteepOn] = useState(true);
  const [mode, setMode] = useState<"fastest" | "safest">("fastest");
  const [sunlight, setSunlight] = useState(false);
  const [sunOffset, setSunOffset] = useState(0);
  const [replayOn, setReplayOn] = useState(true);

  const [rover, setRover] = useState<Pt | null>(null);
  const [wps, setWps] = useState<Pt[]>([]);
  const [keeps, setKeeps] = useState<[number, number, number, number][]>([]);
  const [result, setResult] = useState<RouteResult | null>(null);
  const [planning, setPlanning] = useState(false);
  const [planMsg, setPlanMsg] = useState("");
  const [hover, setHover] = useState<{ x: number; y: number; z: number; s: number } | null>(null);
  const [chartTab, setChartTab] = useState<"elevation" | "battery">("elevation");
  const [chartHover, setChartHover] = useState<number | null>(null);
  const [orderState, setOrderState] = useState<
    { status: "checking" } | { status: "done"; res: OrderResult; sig: string; given: number[] } | { status: "error"; msg: string } | null
  >(null);
  const orderJob = useRef(0);
  const [rectDraft, setRectDraft] = useState<[number, number, number, number] | null>(null);

  const [view, setView] = useState({ scale: 1, tx: 0, ty: 0 });
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [box, setBox] = useState({ w: 800, h: 600 });
  const [measured, setMeasured] = useState(false);
  const [narrow, setNarrow] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const replayRef = useRef<HTMLCanvasElement | null>(null);
  const [replayTick, setReplayTick] = useState(0);
  const replayAlpha = useRef(0.6);
  const steepCache = useRef<{ key: string; cv: HTMLCanvasElement } | null>(null);

  // ---------- load engine + data
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const [m, eng] = await Promise.all([
          fetch(`${base}/meta.json`).then((r) => r.json() as Promise<Meta>),
          loadEngine(),
        ]);
        if (!live) return;
        setLoadMsg("Rendering terrain…");
        const hill = await loadImage(`${base}/${m.hillshade}`);
        const L = buildLayers(eng.info, eng.z, hill);
        if (!live) return;
        setMeta(m);
        setEngine(eng);
        setLayers(L);
        setRover(m.rover);
        setWps(m.waypoints);
      } catch (e) {
        if (live) setError(String((e as Error).message || e));
      }
    })();
    return () => {
      live = false;
    };
  }, [base]);

  // ---------- sizing
  useEffect(() => {
    const el = wrapRef.current;
    const root = rootRef.current;
    if (!el || !root) return;
    const ro = new ResizeObserver(() => {
      setBox({ w: el.clientWidth, h: el.clientHeight });
      if (el.clientWidth > 50) setMeasured(true);
      setNarrow(root.clientWidth < 860);
    });
    ro.observe(el);
    ro.observe(root);
    return () => ro.disconnect();
  }, [layers]);

  const fitView = useCallback(() => {
    if (!layers) return;
    const s = Math.min(box.w / layers.w, box.h / layers.h) * 0.98;
    setView({ scale: s, tx: (box.w - layers.w * s) / 2, ty: (box.h - layers.h * s) / 2 });
  }, [layers, box.w, box.h]);

  const fitted = useRef(false);
  useEffect(() => {
    if (layers && measured && !fitted.current) {
      fitted.current = true;
      fitView();
    }
  }, [layers, measured, fitView]);

  // ---------- coordinate helpers (world metres <-> screen px)
  const toScreen = useCallback(
    (x: number, y: number): Pt => {
      if (!layers) return [0, 0];
      return [view.tx + (x / layers.cell + 0.5) * view.scale, view.ty + (layers.h - 1 - y / layers.cell + 0.5) * view.scale];
    },
    [layers, view]
  );
  const toWorld = useCallback(
    (sx: number, sy: number): Pt => {
      if (!layers) return [0, 0];
      return [((sx - view.tx) / view.scale - 0.5) * layers.cell, (layers.h - 1 - ((sy - view.ty) / view.scale - 0.5)) * layers.cell];
    },
    [layers, view]
  );
  const clampWorld = useCallback(
    (p: Pt): Pt =>
      layers
        ? [Math.min((layers.w - 2) * layers.cell, Math.max(layers.cell, p[0])), Math.min((layers.h - 2) * layers.cell, Math.max(layers.cell, p[1]))]
        : p,
    [layers]
  );

  // ---------- route geometry (concatenated, with cumulative distance) for the chart marker
  const routeLine = useMemo(() => {
    if (!result) return null;
    const pts: Pt[] = [];
    const cum: number[] = [];
    let d = 0;
    for (const leg of result.legs) {
      if (!leg.ok || leg.path.length < 2) continue;
      const legStart = d;
      let acc = 0;
      const lens: number[] = [0];
      for (let i = 1; i < leg.path.length; i++) {
        acc += Math.hypot(leg.path[i][0] - leg.path[i - 1][0], leg.path[i][1] - leg.path[i - 1][1]);
        lens.push(acc);
      }
      const scale = acc > 0 ? leg.stats.distance_m / acc : 1;
      for (let i = 0; i < leg.path.length; i += 2) {
        pts.push(leg.path[i]);
        cum.push(legStart + lens[i] * scale);
      }
      d = legStart + leg.stats.distance_m;
    }
    return { pts, cum, total: d };
  }, [result]);

  // ---------- drawing
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv || !layers) return;
    const dpr = window.devicePixelRatio || 1;
    cv.width = Math.round(box.w * dpr);
    cv.height = Math.round(box.h * dpr);
    const ctx = cv.getContext("2d")!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#0b0d11";
    ctx.fillRect(0, 0, box.w, box.h);
    const { scale, tx, ty } = view;
    ctx.save();
    ctx.translate(tx, ty);
    ctx.scale(scale, scale);
    ctx.imageSmoothingEnabled = scale < 5;
    const src = layer === "relief" ? layers.relief : layer === "elevation" ? layers.elevation : layers.slopeMap;
    ctx.drawImage(src, 0, 0);
    if (steepOn && layer !== "slope") {
      const lim = CLIMB_LIMIT[mode];
      const key = `${mode}`;
      if (!steepCache.current || steepCache.current.key !== key) steepCache.current = { key, cv: steepOverlay(layers, lim) };
      ctx.drawImage(steepCache.current.cv, 0, 0);
    }
    if (contoursOn) ctx.drawImage(layers.contours, 0, 0);
    if (replayRef.current) {
      ctx.globalAlpha = replayAlpha.current;
      ctx.drawImage(replayRef.current, 0, 0);
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    // keep-outs
    const drawRect = (r: [number, number, number, number], draft = false) => {
      const [ax, ay] = toScreen(r[0], r[1]);
      const [bx, by] = toScreen(r[2], r[3]);
      ctx.fillStyle = "rgba(255,70,70,0.22)";
      ctx.strokeStyle = "rgba(255,90,90,0.95)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash(draft ? [5, 4] : []);
      ctx.fillRect(Math.min(ax, bx), Math.min(ay, by), Math.abs(bx - ax), Math.abs(by - ay));
      ctx.strokeRect(Math.min(ax, bx), Math.min(ay, by), Math.abs(bx - ax), Math.abs(by - ay));
      ctx.setLineDash([]);
    };
    keeps.forEach((k) => drawRect(k));
    if (rectDraft) drawRect(rectDraft, true);

    // route
    if (result) {
      result.legs.forEach((leg) => {
        ctx.lineJoin = "round";
        ctx.lineCap = "round";
        if (leg.ok && leg.path.length > 1) {
          ctx.beginPath();
          leg.path.forEach((p, i) => {
            const [sx, sy] = toScreen(p[0], p[1]);
            if (i % 2 === 0 || i === leg.path.length - 1) (i ? ctx.lineTo(sx, sy) : ctx.moveTo(sx, sy));
          });
          ctx.strokeStyle = "rgba(0,0,0,0.75)";
          ctx.lineWidth = 6;
          ctx.stroke();
          ctx.strokeStyle = "#35c6ff";
          ctx.lineWidth = 3;
          ctx.stroke();
        } else {
          const [ax, ay] = toScreen(leg.from[0], leg.from[1]);
          const [bx, by] = toScreen(leg.to[0], leg.to[1]);
          ctx.setLineDash([7, 6]);
          ctx.strokeStyle = "#ff5d5d";
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.lineTo(bx, by);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      });
    }
    // chart marker
    if (routeLine && chartHover !== null && routeLine.pts.length > 1) {
      let k = routeLine.cum.findIndex((c) => c >= chartHover);
      if (k < 0) k = routeLine.pts.length - 1;
      const [mx, my] = toScreen(routeLine.pts[k][0], routeLine.pts[k][1]);
      ctx.fillStyle = "#fff";
      ctx.strokeStyle = "#000";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(mx, my, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    // waypoints
    wps.forEach((w, i) => {
      const [sx, sy] = toScreen(w[0], w[1]);
      ctx.beginPath();
      ctx.arc(sx, sy, 11, 0, Math.PI * 2);
      ctx.fillStyle = "#ffb703";
      ctx.fill();
      ctx.strokeStyle = "#1a1a1a";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = "#111";
      ctx.font = "bold 12px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(i + 1), sx, sy + 0.5);
    });
    // rover
    if (rover) {
      const [sx, sy] = toScreen(rover[0], rover[1]);
      ctx.beginPath();
      ctx.moveTo(sx, sy - 13);
      ctx.lineTo(sx + 11, sy + 9);
      ctx.lineTo(sx - 11, sy + 9);
      ctx.closePath();
      ctx.fillStyle = "#3ddc84";
      ctx.fill();
      ctx.strokeStyle = "#0b3d1e";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    // scale bar
    const targetPx = 110;
    const metersPerPx = layers.cell / scale;
    const nice = [10, 20, 50, 100, 200, 500, 1000, 2000];
    const len = nice.reduce((a, b) => (Math.abs(b / metersPerPx - targetPx) < Math.abs(a / metersPerPx - targetPx) ? b : a));
    const px = len / metersPerPx;
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    ctx.fillRect(10, box.h - 34, px + 20, 24);
    ctx.fillStyle = "#fff";
    ctx.fillRect(20, box.h - 18, px, 2);
    ctx.fillRect(20, box.h - 22, 2, 8);
    ctx.fillRect(20 + px - 2, box.h - 22, 2, 8);
    ctx.font = "11px sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillText(len >= 1000 ? `${len / 1000} km` : `${len} m`, 24, box.h - 24);
  }, [layers, view, box, layer, contoursOn, steepOn, mode, rover, wps, keeps, rectDraft, result, routeLine, chartHover, toScreen, replayTick]);

  // ---------- interaction
  const pointers = useRef(new Map<number, Pt>());
  const drag = useRef<
    | null
    | { kind: "pan"; sx: number; sy: number; tx: number; ty: number; moved: boolean; button: number }
    | { kind: "marker"; which: "rover" | number }
    | { kind: "rect"; start: Pt }
    | { kind: "pinch"; d: number; scale: number }
  >(null);

  function localXY(e: React.PointerEvent | PointerEvent): Pt {
    const r = canvasRef.current!.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  }

  function hitMarker(sx: number, sy: number): "rover" | number | null {
    for (let i = wps.length - 1; i >= 0; i--) {
      const [x, y] = toScreen(wps[i][0], wps[i][1]);
      if (Math.hypot(x - sx, y - sy) < 15) return i;
    }
    if (rover) {
      const [x, y] = toScreen(rover[0], rover[1]);
      if (Math.hypot(x - sx, y - sy) < 16) return "rover";
    }
    return null;
  }

  function onPointerDown(e: React.PointerEvent) {
    if (!layers) return;
    (e.target as Element).setPointerCapture(e.pointerId);
    const p = localXY(e);
    pointers.current.set(e.pointerId, p);
    if (pointers.current.size === 2) {
      const [a, b] = Array.from(pointers.current.values());
      drag.current = { kind: "pinch", d: Math.hypot(a[0] - b[0], a[1] - b[1]), scale: view.scale };
      return;
    }
    const hit = hitMarker(p[0], p[1]);
    if (e.button === 2) {
      if (typeof hit === "number") setWps((w) => w.filter((_, i) => i !== hit));
      return;
    }
    if (hit !== null) {
      drag.current = { kind: "marker", which: hit };
      return;
    }
    if (tool === "keepout") {
      drag.current = { kind: "rect", start: toWorld(p[0], p[1]) };
      return;
    }
    drag.current = { kind: "pan", sx: p[0], sy: p[1], tx: view.tx, ty: view.ty, moved: false, button: e.button };
  }

  function onPointerMove(e: React.PointerEvent) {
    if (!layers) return;
    const p = localXY(e);
    if (pointers.current.has(e.pointerId)) pointers.current.set(e.pointerId, p);
    const d = drag.current;
    if (d?.kind === "pinch" && pointers.current.size >= 2) {
      const [a, b] = Array.from(pointers.current.values());
      const dist = Math.hypot(a[0] - b[0], a[1] - b[1]);
      const mid: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      zoomAt(mid, (d.scale * dist) / d.d / view.scale);
      return;
    }
    if (d?.kind === "marker") {
      const w = clampWorld(toWorld(p[0], p[1]));
      if (d.which === "rover") setRover(w);
      else setWps((ws) => ws.map((q, i) => (i === d.which ? w : q)));
    } else if (d?.kind === "rect") {
      const w = clampWorld(toWorld(p[0], p[1]));
      setRectDraft([d.start[0], d.start[1], w[0], w[1]]);
    } else if (d?.kind === "pan") {
      const dx = p[0] - d.sx, dy = p[1] - d.sy;
      if (!d.moved && Math.hypot(dx, dy) > 4) d.moved = true;
      if (d.moved) setView((v) => ({ ...v, tx: d.tx + dx, ty: d.ty + dy }));
    }
    // hover readout
    const [wx, wy] = toWorld(p[0], p[1]);
    const c = Math.round(wx / layers.cell), r = Math.round(wy / layers.cell);
    if (c >= 0 && r >= 0 && c < layers.w && r < layers.h) {
      const i = r * layers.w + c;
      setHover({ x: wx, y: wy, z: layers.z[i], s: layers.slope[i] });
    } else setHover(null);
  }

  function onPointerUp(e: React.PointerEvent) {
    const p = localXY(e);
    pointers.current.delete(e.pointerId);
    const d = drag.current;
    if (d?.kind === "pinch") {
      if (pointers.current.size < 2) drag.current = null;
      return;
    }
    drag.current = null;
    if (!layers) return;
    if (d?.kind === "rect") {
      const w = clampWorld(toWorld(p[0], p[1]));
      if (Math.abs(w[0] - d.start[0]) > layers.cell * 2 && Math.abs(w[1] - d.start[1]) > layers.cell * 2)
        setKeeps((k) => [...k, [d.start[0], d.start[1], w[0], w[1]]]);
      setRectDraft(null);
    } else if (d?.kind === "pan" && !d.moved && d.button === 0) {
      const w = clampWorld(toWorld(p[0], p[1]));
      if (tool === "rover") setRover(w);
      else if (tool === "wp") setWps((ws) => [...ws, w]);
    }
  }

  function zoomAt(at: Pt, factor: number) {
    setView((v) => {
      const s = Math.min(40, Math.max(0.2, v.scale * factor));
      const f = s / v.scale;
      return { scale: s, tx: at[0] - (at[0] - v.tx) * f, ty: at[1] - (at[1] - v.ty) * f };
    });
  }

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = cv.getBoundingClientRect();
      zoomAt([e.clientX - r.left, e.clientY - r.top], Math.exp(-e.deltaY * 0.0015));
    };
    cv.addEventListener("wheel", onWheel, { passive: false });
    return () => cv.removeEventListener("wheel", onWheel);
  }, [layers]);

  // ---------- planning + search replay
  const replayJob = useRef(0);

  function startReplay(res: RouteResult) {
    const job = ++replayJob.current;
    if (!layers) return;
    const cvs = document.createElement("canvas");
    cvs.width = layers.w;
    cvs.height = layers.h;
    replayRef.current = cvs;
    replayAlpha.current = 0.7;
    const ctx = cvs.getContext("2d")!;
    const traces = res.traces || [];
    const total = traces.reduce((a, t) => a + t.n, 0);
    if (!total) {
      setReplayTick((t) => t + 1);
      return;
    }
    const per = Math.max(200, Math.ceil(total / 90));
    let leg = 0, k = 0, done = 0;
    const step = () => {
      if (job !== replayJob.current) return;
      for (let n = 0; n < per && leg < traces.length; n++) {
        const t = traces[leg];
        if (k >= t.n) {
          leg++;
          k = 0;
          continue;
        }
        ctx.fillStyle = colorAt(
          [
            [0, 68, 1, 84],
            [0.35, 49, 104, 142],
            [0.65, 53, 183, 121],
            [1, 253, 231, 37],
          ],
          done / total
        );
        ctx.fillRect(t.x[k], layers.h - 1 - t.y[k], 1, 1);
        k++;
        done++;
      }
      setReplayTick((x) => x + 1);
      if (leg < traces.length) requestAnimationFrame(step);
      else {
        // let the finished search linger, then dim it so the route stands out
        setTimeout(() => {
          if (job !== replayJob.current) return;
          replayAlpha.current = 0.3;
          setReplayTick((x) => x + 1);
        }, 700);
      }
    };
    requestAnimationFrame(step);
  }

  function requestLines(list: Pt[], trace: boolean, sun: boolean, modeOverride?: string) {
    const lines = [`mode ${modeOverride || mode}`, `sunlight ${sun ? 1 : 0}`, `sunoffset ${sunOffset}`, `trace ${trace ? 1 : 0}`, `start ${rover![0].toFixed(2)} ${rover![1].toFixed(2)}`];
    list.forEach((w) => lines.push(`wp ${w[0].toFixed(2)} ${w[1].toFixed(2)}`));
    keeps.forEach((k) => lines.push(`keepout ${k.map((v) => v.toFixed(2)).join(" ")}`));
    return lines.join("\n");
  }

  const signature = (list: Pt[]) =>
    JSON.stringify([mode, rover, list, keeps]);

  async function checkOrder(list: Pt[]) {
    if (!engine || !rover || list.length < 2) {
      setOrderState(null);
      return;
    }
    if (list.length > 7) {
      setOrderState({ status: "error", msg: "Order suggestions work for up to 7 waypoints." });
      return;
    }
    const job = ++orderJob.current;
    setOrderState({ status: "checking" });
    try {
      const res = await engine.order(requestLines(list, false, false, "fastest"));
      if (job !== orderJob.current) return;
      if (res.fatal || !res.ok) setOrderState({ status: "error", msg: res.fatal || "The order check failed" });
      else setOrderState({ status: "done", res, sig: signature(list), given: list.map((_, i) => i + 1) });
    } catch (e) {
      if (job === orderJob.current) setOrderState({ status: "error", msg: String((e as Error).message || e) });
    }
  }

  async function plan(list: Pt[] = wps) {
    if (!engine || !rover || !list.length || planning) return;
    setPlanning(true);
    setResult(null);
    setChartHover(null);
    replayJob.current++;
    orderJob.current++;
    setOrderState(null);
    replayRef.current = null;
    setPlanMsg(sunlight ? "Planning… the first sunlight plan in an area builds the shadow schedule (can take 10+ seconds)" : "Planning…");
    try {
      const res = await engine.plan(requestLines(list, replayOn, sunlight));
      if (res.fatal || !res.legs) {
        setPlanMsg(res.fatal || "The planner returned no result");
      } else {
        setResult(res);
        setPlanMsg("");
        if (replayOn && res.traces) startReplay(res);
        if (res.ok && list.length >= 2) checkOrder(list); // look for a faster visiting order in the background
      }
    } catch (e) {
      setPlanMsg(String((e as Error).message || e));
    } finally {
      setPlanning(false);
    }
  }

  function applyOrder(order: number[]) {
    const next = order.map((i) => wps[i - 1]);
    setWps(next);
    plan(next);
  }

  function loadExample() {
    if (!meta) return;
    setRover(meta.rover);
    setWps(meta.waypoints);
    setKeeps([]);
    setResult(null);
    setOrderState(null);
    orderJob.current++;
    replayRef.current = null;
    setReplayTick((t) => t + 1);
  }

  // ---------- UI pieces
  const seg = <T extends string>(value: T, set: (v: T) => void, opts: [T, string][]) => (
    <Box sx={{ display: "flex", border: `1px solid ${vs.border}`, borderRadius: "4px", overflow: "hidden" }}>
      {opts.map(([v, label]) => (
        <Box
          key={v}
          onClick={() => set(v)}
          sx={{
            flex: 1,
            textAlign: "center",
            py: 0.5,
            px: 1,
            fontSize: 12.5,
            cursor: "pointer",
            userSelect: "none",
            backgroundColor: value === v ? vs.statusBar : "transparent",
            color: value === v ? "#fff" : vs.text,
            "&:hover": { backgroundColor: value === v ? vs.statusBar : vs.listHoverBg },
          }}
        >
          {label}
        </Box>
      ))}
    </Box>
  );

  const card = (title: string, children: React.ReactNode) => (
    <Box sx={{ border: `1px solid ${vs.border}`, borderRadius: "6px", p: 1.4, mb: 1.2, backgroundColor: vs.widgetBg }}>
      <Typography sx={{ fontSize: 11, letterSpacing: 0.6, textTransform: "uppercase", color: vs.muted, mb: 0.9 }}>{title}</Typography>
      {children}
    </Box>
  );

  const toggleRow = (label: string, checked: boolean, onChange: (v: boolean) => void) => (
    <Box
      onClick={() => onChange(!checked)}
      sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 13, cursor: "pointer", userSelect: "none" }}
    >
      {label}
      <Switch size="small" checked={checked} onClick={(e) => e.stopPropagation()} onChange={(e) => onChange(e.target.checked)} />
    </Box>
  );

  const tile = (label: string, value: string, sub?: string) => (
    <Box sx={{ flex: "1 1 90px", border: `1px solid ${vs.border}`, borderRadius: "6px", p: 1, backgroundColor: vs.widgetBg }}>
      <Box sx={{ fontSize: 10.5, color: vs.muted, textTransform: "uppercase", letterSpacing: 0.5 }}>{label}</Box>
      <Box sx={{ fontSize: 17, fontWeight: 600, fontFamily: MONO }}>{value}</Box>
      {sub && <Box sx={{ fontSize: 10.5, color: vs.muted }}>{sub}</Box>}
    </Box>
  );

  // ---------- chart
  const chartRef = useRef<HTMLCanvasElement>(null);
  const series = useMemo(() => {
    if (!result) return null;
    const d: number[] = [], zv: number[] = [], bv: number[] = [];
    let off = 0;
    for (const leg of result.legs) {
      if (!leg.ok) continue;
      const P = leg.profile;
      for (let i = 0; i < P.dist_m.length; i++) {
        d.push(off + P.dist_m[i]);
        zv.push(P.z_m[i]);
        bv.push(P.battery_wh[i]);
      }
      off += leg.stats.distance_m;
    }
    return d.length > 1 ? { d, zv, bv, total: off } : null;
  }, [result]);

  useEffect(() => {
    const cv = chartRef.current;
    if (!cv || !series) return;
    const W = cv.clientWidth, H = cv.clientHeight, dpr = window.devicePixelRatio || 1;
    cv.width = W * dpr;
    cv.height = H * dpr;
    const ctx = cv.getContext("2d")!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const ys = chartTab === "elevation" ? series.zv : series.bv;
    let lo = Math.min(...ys), hi = Math.max(...ys);
    if (chartTab === "battery" && result) {
      lo = Math.min(lo, result.battery_floor_wh);
      hi = Math.max(hi, result.battery_capacity_wh * 0.98);
    }
    if (hi - lo < 1) hi = lo + 1;
    const pad = { l: 40, r: 8, t: 8, b: 18 };
    const X = (d: number) => pad.l + (d / series.total) * (W - pad.l - pad.r);
    const Y = (v: number) => pad.t + (1 - (v - lo) / (hi - lo)) * (H - pad.t - pad.b);
    ctx.strokeStyle = vs.border;
    ctx.fillStyle = vs.muted;
    ctx.font = "10px sans-serif";
    ctx.lineWidth = 1;
    for (let i = 0; i <= 3; i++) {
      const v = lo + ((hi - lo) * i) / 3;
      ctx.beginPath();
      ctx.moveTo(pad.l, Y(v));
      ctx.lineTo(W - pad.r, Y(v));
      ctx.stroke();
      ctx.textAlign = "right";
      ctx.fillText(v.toFixed(chartTab === "elevation" ? 0 : 0), pad.l - 4, Y(v) + 3);
    }
    ctx.textAlign = "center";
    ctx.fillText(fmtDist(series.total), W - pad.r - 18, H - 4);
    ctx.fillText("0", pad.l, H - 4);
    if (chartTab === "battery" && result) {
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = "#ff5d5d";
      ctx.beginPath();
      ctx.moveTo(pad.l, Y(result.battery_floor_wh));
      ctx.lineTo(W - pad.r, Y(result.battery_floor_wh));
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.beginPath();
    series.d.forEach((d, i) => (i ? ctx.lineTo(X(d), Y(ys[i])) : ctx.moveTo(X(d), Y(ys[i]))));
    ctx.strokeStyle = chartTab === "elevation" ? "#35c6ff" : "#3ddc84";
    ctx.lineWidth = 2;
    ctx.stroke();
    if (chartHover !== null) {
      ctx.strokeStyle = vs.text;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(X(chartHover), pad.t);
      ctx.lineTo(X(chartHover), H - pad.b);
      ctx.stroke();
    }
  }, [series, chartTab, chartHover, vs, result, narrow]);

  function onChartMove(e: React.MouseEvent<HTMLCanvasElement>) {
    if (!series) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - r.left;
    const t = Math.min(1, Math.max(0, (x - 40) / (r.width - 48)));
    setChartHover(t * series.total);
  }

  const sunAz = sunOffset;
  const maxSlope = result ? Math.max(0, ...result.legs.map((l) => l.stats?.max_slope_deg || 0)) : 0;

  if (error)
    return (
      <Box sx={{ p: 4, maxWidth: 560 }}>
        <Typography variant="h6">The planner demo couldn't start</Typography>
        <Typography sx={{ color: vs.muted, mt: 1 }}>{error}</Typography>
        <Typography sx={{ color: vs.muted, mt: 1 }}>
          It needs a modern browser with WebAssembly and Web Workers. Source: github.com/Sparrow-Rover/Sparrow-Traversal
        </Typography>
      </Box>
    );

  if (!layers || !engine || !meta)
    return (
      <Box sx={{ height: "100%", minHeight: 320, display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 2 }}>
        <CircularProgress size={28} />
        <Typography sx={{ color: vs.muted, fontSize: 14 }}>{loadMsg}</Typography>
      </Box>
    );

  const toolBtn = (t: Tool, label: string) => (
    <Box
      key={t}
      onClick={() => setTool(t)}
      sx={{
        px: 1.2,
        py: 0.5,
        fontSize: 12.5,
        borderRadius: "4px",
        cursor: "pointer",
        userSelect: "none",
        border: `1px solid ${tool === t ? vs.accent : vs.border}`,
        backgroundColor: tool === t ? vs.listActiveBg : "transparent",
        color: tool === t ? vs.listActiveFg : vs.text,
      }}
    >
      {label}
    </Box>
  );

  const stackPanel = narrow || isMobile;

  return (
    <Box
      ref={rootRef}
      sx={{ display: "flex", flexDirection: stackPanel ? "column" : "row", height: stackPanel ? "auto" : "100%", minHeight: "100%", color: vs.text }}
    >
      {/* map */}
      <Box sx={{ flex: stackPanel ? "none" : 1, minWidth: 0, display: "flex", flexDirection: "column", p: 1.2, pr: stackPanel ? 1.2 : 0.6 }}>
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.8, alignItems: "center", mb: 0.9 }}>
          {toolBtn("wp", "Waypoints")}
          {toolBtn("rover", "Rover")}
          {toolBtn("keepout", "Keep-out")}
          {toolBtn("pan", "Pan")}
          <Box sx={{ flex: 1 }} />
          <Box sx={{ fontSize: 12, color: vs.muted }}>
            {tool === "wp" ? "Click the map to add waypoints" : tool === "rover" ? "Click to place the rover" : tool === "keepout" ? "Drag to paint a keep-out box" : "Drag to pan, scroll to zoom"} · right-click a waypoint removes it
          </Box>
        </Box>
        <Box
          ref={wrapRef}
          sx={{
            position: "relative",
            height: stackPanel ? "62vw" : "auto",
            minHeight: stackPanel ? 300 : 0,
            maxHeight: stackPanel ? 560 : "none",
            flex: stackPanel ? "none" : 1,
            border: `1px solid ${vs.border}`,
            borderRadius: "6px",
            overflow: "hidden",
            touchAction: "none",
            backgroundColor: "#0b0d11",
          }}
        >
          <canvas
            ref={canvasRef}
            style={{ width: "100%", height: "100%", display: "block", cursor: tool === "pan" ? "grab" : "crosshair" }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onPointerLeave={() => setHover(null)}
            onContextMenu={(e) => e.preventDefault()}
          />
          <Box
            sx={{ position: "absolute", left: 8, top: 8, display: "flex", flexDirection: "column", gap: 0.5 }}
          >
            {["+", "−", "⤢"].map((s) => (
              <Box
                key={s}
                onClick={() => (s === "⤢" ? fitView() : zoomAt([box.w / 2, box.h / 2], s === "+" ? 1.5 : 1 / 1.5))}
                sx={{ width: 28, height: 28, display: "flex", alignItems: "center", justifyContent: "center", backgroundColor: "rgba(20,22,28,0.85)", color: "#fff", borderRadius: "4px", cursor: "pointer", border: "1px solid rgba(255,255,255,0.15)", "&:hover": { backgroundColor: "rgba(60,64,76,0.95)" } }}
              >
                {s}
              </Box>
            ))}
          </Box>
          {hover && (
            <Box sx={{ position: "absolute", right: 8, bottom: 8, px: 1, py: 0.4, fontFamily: MONO, fontSize: 11, backgroundColor: "rgba(0,0,0,0.6)", color: "#fff", borderRadius: "4px", pointerEvents: "none" }}>
              x {hover.x.toFixed(0)} m · y {hover.y.toFixed(0)} m · elev {hover.z.toFixed(1)} m · slope {hover.s.toFixed(1)}°
            </Box>
          )}
          {planning && (
            <Box sx={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.35)", pointerEvents: "none" }}>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1.2, px: 2, py: 1, backgroundColor: "rgba(20,22,28,0.92)", color: "#fff", borderRadius: "6px", maxWidth: "80%", fontSize: 13 }}>
                <CircularProgress size={16} /> {planMsg}
              </Box>
            </Box>
          )}
          <Box sx={{ position: "absolute", right: 8, top: 8, p: 0.8, backgroundColor: "rgba(20,22,28,0.85)", borderRadius: "4px", color: "#fff", fontSize: 10.5, lineHeight: 1.3, pointerEvents: "none", minWidth: 96 }}>
            <Box sx={{ mb: 0.3 }}>{layer === "slope" ? "Slope" : layer === "elevation" ? "Elevation" : "Relief + slope limit"}</Box>
            {layer === "slope" && (
              <>
                <Box sx={{ height: 8, borderRadius: "2px", background: `linear-gradient(90deg, ${[0, 0.25, 0.5, 0.75, 1].map((t) => colorAt(SLOPE_STOPS, t)).join(",")})` }} />
                <Box sx={{ display: "flex", justifyContent: "space-between" }}><span>0°</span><span>{SLOPE_MAX}°+</span></Box>
              </>
            )}
            {layer === "elevation" && (
              <>
                <Box sx={{ height: 8, borderRadius: "2px", background: `linear-gradient(90deg, ${[0, 0.25, 0.5, 0.75, 1].map((t) => colorAt(ELEV_STOPS, t)).join(",")})` }} />
                <Box sx={{ display: "flex", justifyContent: "space-between" }}><span>{layers.elevLo.toFixed(0)}</span><span>{layers.elevHi.toFixed(0)} m</span></Box>
              </>
            )}
            {layer === "relief" && steepOn && (
              <Box sx={{ display: "flex", alignItems: "center", gap: 0.6 }}>
                <Box sx={{ width: 10, height: 10, backgroundColor: "rgba(230,40,40,0.7)" }} /> over {CLIMB_LIMIT[mode]}° ({mode})
              </Box>
            )}
          </Box>
        </Box>
        <Typography sx={{ fontSize: 11, color: vs.muted, mt: 0.8, lineHeight: 1.4 }}>
          Runs the real SPARROW traversal planner (C++17 compiled to WebAssembly) in your browser, on a crop of NASA LRO LOLA south-pole terrain (5 m/pixel). Battery and energy values are placeholder estimates, not measurements. This only plans; it cannot move or stop a rover.
        </Typography>
      </Box>

      {/* side panel */}
      <Box sx={{ width: stackPanel ? "auto" : 330, flexShrink: 0, p: 1.2, pl: stackPanel ? 1.2 : 0.6, overflowY: stackPanel ? "visible" : "auto" }}>
        {card(
          "Plan",
          <>
            <Typography sx={{ fontSize: 12, color: vs.muted, mb: 0.6 }}>Profile</Typography>
            {seg(mode, setMode, [["fastest", "Fastest"], ["safest", "Safest"]])}
            <Box sx={{ mt: 1 }}>{toggleRow("Stay in sunlight (moving shadows)", sunlight, setSunlight)}</Box>
            {sunlight && (
              <Box sx={{ px: 0.5 }}>
                <Typography sx={{ fontSize: 11.5, color: vs.muted, mb: 0.4 }}>
                  Shadows are heavy in a browser: use short routes (under ~1.5 km). Some sun directions have no lit route, and the planner will say so.
                </Typography>
                <Typography sx={{ fontSize: 11.5, color: vs.muted }}>
                  Sun starts toward {compass(sunAz)} ({sunAz}°) and sweeps a full turn
                </Typography>
                <Slider size="small" min={0} max={350} step={10} value={sunOffset} onChange={(_, v) => setSunOffset(v as number)} />
              </Box>
            )}
            {toggleRow("Show search replay", replayOn, setReplayOn)}
            <Box sx={{ display: "flex", gap: 0.8, mt: 1.2 }}>
              <Button fullWidth variant="contained" disabled={planning || !rover || !wps.length} onClick={() => plan()} sx={{ textTransform: "none" }}>
                {planning ? "Planning…" : "Plan route"}
              </Button>
              <Button variant="outlined" onClick={loadExample} sx={{ textTransform: "none", whiteSpace: "nowrap", color: vs.text, borderColor: vs.border }}>
                Example
              </Button>
            </Box>
            <Box sx={{ display: "flex", gap: 0.8, mt: 0.8 }}>
              <Button size="small" onClick={() => { setWps([]); setResult(null); setOrderState(null); orderJob.current++; replayRef.current = null; setReplayTick((t) => t + 1); }} sx={{ textTransform: "none", color: vs.muted }}>
                Clear waypoints
              </Button>
              {keeps.length > 0 && (
                <Button size="small" onClick={() => setKeeps([])} sx={{ textTransform: "none", color: vs.muted }}>
                  Clear keep-outs
                </Button>
              )}
            </Box>
            {!planning && planMsg && <Typography sx={{ fontSize: 12, color: "#ff8a8a", mt: 0.8 }}>{planMsg}</Typography>}
          </>
        )}

        {card(
          "Display",
          <>
            {seg(layer, setLayer, [["relief", "Relief"], ["elevation", "Elevation"], ["slope", "Slope"]])}
            <Box sx={{ mt: 0.8 }}>
              {toggleRow("Contour lines", contoursOn, setContoursOn)}
              {toggleRow("Highlight steep slopes", steepOn, setSteepOn)}
            </Box>
          </>
        )}

        {result && (
          <>
            {card(
              result.ok ? "Route" : "Route (not fully planned)",
              <>
                <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.8 }}>
                  {tile("Distance", fmtDist(result.distance_m))}
                  {tile("Time", fmtTime(result.time_s), "min:sec")}
                  {tile("Max slope", `${maxSlope.toFixed(1)}°`)}
                  {tile("Planned in", `${Math.round(result.wall_ms)} ms`, "in your browser")}
                  {tile("Battery end", `${result.battery_end_wh.toFixed(0)} Wh`, "estimate")}
                  {tile("Lowest", `${result.battery_min_wh.toFixed(0)} Wh`, `floor ${result.battery_floor_wh.toFixed(0)} · estimate`)}
                </Box>
                <Box sx={{ mt: 1.2 }}>
                  {result.legs.map((l) => (
                    <Box key={l.index} sx={{ display: "flex", gap: 1, fontSize: 12, py: 0.4, borderTop: `1px solid ${vs.border}` }}>
                      <Box sx={{ width: 18, height: 18, borderRadius: "50%", backgroundColor: l.ok ? "#3ddc84" : "#ff5d5d", color: "#111", textAlign: "center", fontSize: 11, lineHeight: "18px", flexShrink: 0 }}>
                        {l.index + 1}
                      </Box>
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        {l.ok ? (
                          <>Leg {l.index + 1}: {fmtDist(l.stats.distance_m)} · {fmtTime(l.stats.time_s)} · max {l.stats.max_slope_deg.toFixed(1)}° · {l.expanded.toLocaleString()} nodes</>
                        ) : (
                          <>Leg {l.index + 1} rejected: {l.message || l.reject}</>
                        )}
                      </Box>
                    </Box>
                  ))}
                </Box>
              </>
            )}
            {orderState && (() => {
              const o = orderState;
              if (o.status === "checking")
                return card("Visiting order", (
                  <Box sx={{ display: "flex", alignItems: "center", gap: 1, fontSize: 13 }}>
                    <CircularProgress size={14} /> Checking every visiting order with the planner…
                  </Box>
                ));
              if (o.status === "error")
                return card("Visiting order", <Typography sx={{ fontSize: 12.5, color: vs.muted }}>{o.msg}</Typography>);
              const r = o.res;
              const asPlaced = o.given.join(" → ");
              const sug = r.order.join(" → ");
              const stale = o.sig !== signature(wps);
              const same = r.order.every((v, i) => v === i + 1);
              const saving = r.given_time_s !== null && r.best_time_s !== null ? r.given_time_s - r.best_time_s : null;
              let body: React.ReactNode;
              if (!r.best_feasible)
                body = <>No visiting order is drivable with the current limits and keep-outs.</>;
              else if (!r.given_feasible)
                body = <>Your order <b>{asPlaced}</b> has a leg the planner can't drive, but <b>{sug}</b> works ({fmtTime(r.best_time_s!)}).</>;
              else if (same || (saving !== null && saving < 2))
                body = <>Your order <b>{asPlaced}</b> is already the fastest order I can find ({fmtTime(r.given_time_s!)}).</>;
              else
                body = (
                  <>
                    <b>{sug}</b> is faster than <b>{asPlaced}</b>: <b>{fmtTime(r.best_time_s!)}</b> instead of {fmtTime(r.given_time_s!)}, saving{" "}
                    <b>{fmtTime(saving!)}</b> ({Math.round((saving! / r.given_time_s!) * 100)}%).
                  </>
                );
              return card("Visiting order", (
                <>
                  <Typography sx={{ fontSize: 13, lineHeight: 1.45 }} component="div">{body}</Typography>
                  {r.best_feasible && !same && !stale && (saving === null || saving >= 2) && (
                    <Button size="small" variant="contained" sx={{ mt: 1, textTransform: "none" }} disabled={planning} onClick={() => applyOrder(r.order)}>
                      Apply order {sug} and re-plan
                    </Button>
                  )}
                  <Typography sx={{ fontSize: 10.5, color: vs.muted, mt: 0.8, lineHeight: 1.35 }}>
                    Planned all {r.legs_planned} leg pairs in {(r.wall_ms / 1000).toFixed(1)} s, then picked the best order (Held-Karp, directed costs, Fastest mode, shadows ignored). Times come from the planner's speed model.
                  </Typography>
                </>
              ));
            })()}
            {series &&
              card(
                "Profile",
                <>
                  {seg(chartTab, setChartTab, [["elevation", "Elevation (m)"], ["battery", "Battery (Wh, est.)"]])}
                  <canvas
                    ref={chartRef}
                    onMouseMove={onChartMove}
                    onMouseLeave={() => setChartHover(null)}
                    style={{ width: "100%", height: 130, display: "block", marginTop: 8 }}
                  />
                  <Typography sx={{ fontSize: 11, color: vs.muted }}>Hover the chart to move a marker along the route.</Typography>
                </>
              )}
          </>
        )}
        <Typography sx={{ fontSize: 11, color: vs.muted, pb: 3 }}>
          {meta.title}. {meta.source} Planner source:{" "}
          <Box component="a" href="https://github.com/Sparrow-Rover/Sparrow-Traversal" target="_blank" rel="noreferrer" sx={{ color: vs.accent }}>
            Sparrow-Rover/Sparrow-Traversal
          </Box>
          .
        </Typography>
      </Box>
    </Box>
  );
}
