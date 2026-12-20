import { GridInfo } from "./engine";

export interface Layers {
  w: number;
  h: number;
  cell: number;
  z: Float32Array; // row 0 = south (planner order)
  slope: Float32Array; // degrees, same order as z
  zmin: number;
  zmax: number;
  elevLo: number;
  elevHi: number;
  relief: HTMLCanvasElement;
  elevation: HTMLCanvasElement;
  slopeMap: HTMLCanvasElement;
  contours: HTMLCanvasElement;
  contourStep: number;
}

type Stop = [number, number, number, number]; // t, r, g, b

function ramp(stops: Stop[], t: number): [number, number, number] {
  t = Math.min(1, Math.max(0, t));
  for (let i = 1; i < stops.length; i++) {
    if (t <= stops[i][0]) {
      const a = stops[i - 1], b = stops[i];
      const f = (t - a[0]) / (b[0] - a[0] || 1);
      return [a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, a[3] + (b[3] - a[3]) * f];
    }
  }
  const l = stops[stops.length - 1];
  return [l[1], l[2], l[3]];
}

export const ELEV_STOPS: Stop[] = [
  [0, 18, 28, 66],
  [0.25, 40, 84, 140],
  [0.5, 72, 150, 150],
  [0.72, 176, 200, 110],
  [0.88, 242, 226, 150],
  [1, 255, 255, 255],
];
export const SLOPE_STOPS: Stop[] = [
  [0, 28, 44, 68],
  [0.25, 38, 130, 110],
  [0.5, 190, 190, 60],
  [0.75, 230, 120, 40],
  [1, 214, 40, 40],
];
export const SLOPE_MAX = 30;

function percentile(sorted: Float32Array, p: number) {
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.floor(p * (sorted.length - 1))))];
}

function makeCanvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

/** Fallback shading if the NASA hillshade image is missing. */
function shadeFromSlope(z: Float32Array, w: number, h: number, cell: number): Uint8Array {
  const out = new Uint8Array(w * h);
  const az = (315 * Math.PI) / 180, el = (35 * Math.PI) / 180;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const xa = Math.max(x - 1, 0), xb = Math.min(x + 1, w - 1), ya = Math.max(y - 1, 0), yb = Math.min(y + 1, h - 1);
      const gx = (z[y * w + xb] - z[y * w + xa]) / ((xb - xa) * cell);
      const gy = (z[yb * w + x] - z[ya * w + x]) / ((yb - ya) * cell);
      const slope = Math.atan(Math.hypot(gx, gy));
      const asp = Math.atan2(gy, -gx);
      const s = Math.sin(el) * Math.cos(slope) + Math.cos(el) * Math.sin(slope) * Math.cos(az - asp);
      out[y * w + x] = Math.round(255 * Math.min(1, Math.max(0, s)));
    }
  return out;
}

export function buildLayers(info: GridInfo, z: Float32Array, hill: HTMLImageElement | null): Layers {
  const { w, h, cell } = info;
  const N = w * h;
  const slope = new Float32Array(N);
  let zmin = Infinity, zmax = -Infinity;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const v = z[i];
      if (v < zmin) zmin = v;
      if (v > zmax) zmax = v;
      const xa = Math.max(x - 1, 0), xb = Math.min(x + 1, w - 1), ya = Math.max(y - 1, 0), yb = Math.min(y + 1, h - 1);
      const gx = (z[y * w + xb] - z[y * w + xa]) / ((xb - xa) * cell);
      const gy = (z[yb * w + x] - z[ya * w + x]) / ((yb - ya) * cell);
      slope[i] = (Math.atan(Math.hypot(gx, gy)) * 180) / Math.PI;
    }
  const sample = new Float32Array(Math.min(N, 40000));
  for (let i = 0; i < sample.length; i++) sample[i] = z[Math.floor((i * N) / sample.length)];
  sample.sort();
  const elevLo = percentile(sample, 0.02), elevHi = percentile(sample, 0.98);

  // shading in image orientation (row 0 = north)
  let shade: Uint8Array;
  if (hill) {
    const tmp = makeCanvas(w, h);
    const tctx = tmp.getContext("2d")!;
    tctx.drawImage(hill, 0, 0, w, h);
    const d = tctx.getImageData(0, 0, w, h).data;
    shade = new Uint8Array(N);
    for (let i = 0; i < N; i++) shade[i] = d[i * 4];
  } else {
    const s = shadeFromSlope(z, w, h, cell); // planner order (south first) -> image order
    shade = new Uint8Array(N);
    for (let r = 0; r < h; r++) shade.set(s.subarray((h - 1 - r) * w, (h - r) * w), r * w);
  }

  const relief = makeCanvas(w, h), elevation = makeCanvas(w, h), slopeMap = makeCanvas(w, h), contours = makeCanvas(w, h);
  const rI = relief.getContext("2d")!.createImageData(w, h);
  const eI = elevation.getContext("2d")!.createImageData(w, h);
  const sI = slopeMap.getContext("2d")!.createImageData(w, h);
  for (let r = 0; r < h; r++)
    for (let c = 0; c < w; c++) {
      const o = r * w + c;
      const zi = (h - 1 - r) * w + c;
      const sh = shade[o];
      const tint = 0.4 + 0.6 * (sh / 255);
      rI.data[o * 4] = sh; rI.data[o * 4 + 1] = sh; rI.data[o * 4 + 2] = Math.min(255, sh * 1.02); rI.data[o * 4 + 3] = 255;
      const [er, eg, eb] = ramp(ELEV_STOPS, (z[zi] - elevLo) / (elevHi - elevLo || 1));
      eI.data[o * 4] = er * tint; eI.data[o * 4 + 1] = eg * tint; eI.data[o * 4 + 2] = eb * tint; eI.data[o * 4 + 3] = 255;
      const [sr, sg, sb] = ramp(SLOPE_STOPS, slope[zi] / SLOPE_MAX);
      const t2 = 0.7 + 0.3 * (sh / 255);
      sI.data[o * 4] = sr * t2; sI.data[o * 4 + 1] = sg * t2; sI.data[o * 4 + 2] = sb * t2; sI.data[o * 4 + 3] = 255;
    }
  relief.getContext("2d")!.putImageData(rI, 0, 0);
  elevation.getContext("2d")!.putImageData(eI, 0, 0);
  slopeMap.getContext("2d")!.putImageData(sI, 0, 0);

  // contour lines
  const range = zmax - zmin;
  const contourStep = range > 600 ? 50 : range > 250 ? 25 : range > 100 ? 10 : 5;
  const cI = contours.getContext("2d")!.createImageData(w, h);
  for (let r = 0; r < h - 1; r++)
    for (let c = 0; c < w - 1; c++) {
      const zi = (h - 1 - r) * w + c;
      const a = Math.floor(z[zi] / contourStep);
      const b = Math.floor(z[zi + 1] / contourStep);
      const d = Math.floor(z[zi - w] / contourStep);
      if (a !== b || a !== d) {
        const lvl = Math.max(a, b, d);
        const strong = lvl % 5 === 0;
        const o = (r * w + c) * 4;
        cI.data[o] = 255; cI.data[o + 1] = 255; cI.data[o + 2] = 255; cI.data[o + 3] = strong ? 150 : 70;
      }
    }
  contours.getContext("2d")!.putImageData(cI, 0, 0);

  return { w, h, cell, z, slope, zmin, zmax, elevLo, elevHi, relief, elevation, slopeMap, contours, contourStep };
}

export function steepOverlay(L: Layers, limitDeg: number): HTMLCanvasElement {
  const c = makeCanvas(L.w, L.h);
  const ctx = c.getContext("2d")!;
  const img = ctx.createImageData(L.w, L.h);
  for (let r = 0; r < L.h; r++)
    for (let col = 0; col < L.w; col++) {
      if (L.slope[(L.h - 1 - r) * L.w + col] > limitDeg) {
        const o = (r * L.w + col) * 4;
        img.data[o] = 230; img.data[o + 1] = 40; img.data[o + 2] = 40; img.data[o + 3] = 120;
      }
    }
  ctx.putImageData(img, 0, 0);
  return c;
}

export function colorAt(stops: Stop[], t: number): string {
  const [r, g, b] = ramp(stops, t);
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}
