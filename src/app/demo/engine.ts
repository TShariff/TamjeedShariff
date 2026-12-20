// Talks to the SPARROW planner running in a Web Worker (WebAssembly).
export interface GridInfo {
  w: number;
  h: number;
  cell: number;
  origin_x: number;
  origin_y: number;
}

export interface LegResult {
  index: number;
  from: [number, number];
  to: [number, number];
  ok: boolean;
  reject: string;
  message: string;
  expanded: number;
  planning_ms: number;
  path: [number, number][];
  stats: {
    distance_m: number;
    time_s: number;
    wait_s: number;
    max_slope_deg: number;
    ascent_m: number;
    descent_m: number;
    battery_start_wh: number;
    battery_end_wh: number;
    battery_min_wh: number;
  };
  profile: { dist_m: number[]; time_s: number[]; z_m: number[]; slope_deg: number[]; battery_wh: number[] };
}

export interface RouteResult {
  ok: boolean;
  fatal?: string;
  mode: string;
  distance_m: number;
  time_s: number;
  battery_end_wh: number;
  battery_min_wh: number;
  battery_floor_wh: number;
  battery_capacity_wh: number;
  planning_ms: number;
  wall_ms: number;
  failed_leg: number;
  legs: LegResult[];
  window: [number, number, number, number];
  traces?: { n: number; truncated: boolean; x: number[]; y: number[] }[];
}

export interface OrderResult {
  ok: boolean;
  fatal?: string;
  n: number;
  legs_planned: number;
  wall_ms: number;
  best_feasible: boolean;
  given_feasible: boolean;
  best_time_s: number | null;
  given_time_s: number | null;
  order: number[]; // 1-based waypoint numbers in the suggested visiting order
}

export interface Engine {
  info: GridInfo;
  z: Float32Array;
  plan: (req: string) => Promise<RouteResult>;
  order: (req: string) => Promise<OrderResult>;
}

let enginePromise: Promise<Engine> | null = null;

export function loadEngine(): Promise<Engine> {
  if (enginePromise) return enginePromise;
  enginePromise = new Promise<Engine>((resolve, reject) => {
    const base = `${process.env.PUBLIC_URL}/sparrow`;
    const worker = new Worker(`${base}/worker.js`);
    let seq = 0;
    const waiting = new Map<number, { res: (r: any) => void; rej: (e: Error) => void }>();
    const call = <T,>(type: "plan" | "order", req: string) =>
      new Promise<T>((res, rej) => {
        const id = ++seq;
        waiting.set(id, { res, rej });
        worker.postMessage({ type, id, req });
      });
    worker.onmessage = (e) => {
      const d = e.data;
      if (d.type === "ready") {
        resolve({
          info: d.info,
          z: d.z,
          plan: (req) => call<RouteResult>("plan", req),
          order: (req) => call<OrderResult>("order", req),
        });
      } else if (d.type === "result") {
        const w = waiting.get(d.id);
        waiting.delete(d.id);
        if (w) {
          try {
            w.res(JSON.parse(d.json));
          } catch (err) {
            w.rej(err as Error);
          }
        }
      } else if (d.type === "error") {
        const w = d.id ? waiting.get(d.id) : undefined;
        if (w) {
          waiting.delete(d.id);
          w.rej(new Error(d.message));
        } else {
          enginePromise = null;
          reject(new Error(d.message));
        }
      }
    };
    worker.onerror = (e) => {
      enginePromise = null;
      reject(new Error(e.message || "worker failed"));
    };
    worker.postMessage({ type: "init", base });
  });
  return enginePromise;
}
