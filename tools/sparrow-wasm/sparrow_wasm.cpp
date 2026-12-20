// sparrow_wasm.cpp - WebAssembly front end for the SPARROW traverse planner (portfolio demo).
//
// The planner itself is the unmodified header-only C++17 library from
// https://github.com/Sparrow-Rover/Sparrow-Traversal (sparrow_traverse_core). This file only adds what the browser needs:
//   * sp_load(path)   - read an SPGRID01 terrain file (written to the in-memory FS by JS) into memory
//   * sp_plan(text)   - plan a route; `text` uses the same request lines as the project's `sparrow_plan` CLI
//                       (mode, sunlight, sunoffset, battery, start, wp, keepout) plus `trace 1` to also return the search replay.
//                       Returns one JSON object (the project's "sparrow-route-1" schema plus window/trace info).
//   * sp_order(text)  - suggest the fastest visiting order of the waypoints. Plans every ordered pair of points with the
//                       real planner (directed costs, so uphill vs downhill matters), then Held-Karp dynamic programming
//                       picks the best order starting from the rover. Same request lines; shadows are ignored here.
// Like the laptop app, planning runs on a window around the route (route bounding box + margin, capped), so big maps stay
// fast. The window and its shadow schedule are reused while the route stays inside them.
// This only PLANS. Nothing here can move or stop a rover.
#include <emscripten/emscripten.h>

#include <algorithm>
#include <array>
#include <chrono>
#include <cstdio>
#include <limits>
#include <memory>
#include <sstream>
#include <string>

#include "sparrow_traverse/grid_file.hpp"
#include "sparrow_traverse/route_planner.hpp"

using namespace sparrow;

namespace {

HeightGrid g_full;
std::unique_ptr<TraversePlanner> g_tp;
int g_wx0 = 0, g_wy0 = 0, g_ww = 0, g_wh = 0;
bool g_wsun = false;
std::string g_out;

constexpr int kMaxWindow = 640;     // cells per side (3.2 km at 5 m); browser-demo cap, like the app's TBD planning cap
constexpr int kMaxWindowSun = 384;  // smaller cap when shadows are on: the shadow schedule costs ~ cells x 36 sun directions
constexpr int kMargin = 40;         // cells of room around the route bounding box
constexpr std::size_t kMaxExpansions = 600000;  // per-leg search cap so a hard request ends in seconds, not minutes
constexpr int kMaxOrderWaypoints = 7;

struct Parsed {
  RouteRequest q;
  std::vector<std::array<double, 4>> keep;
  int sunoffset = 0;
  bool trace = false;
};

std::string fail(const std::string& why) {
  return std::string("{\"schema\":\"sparrow-route-1\",\"ok\":false,\"fatal\":") + jsonw::str(why) + "}";
}

double nowMs() {
  return std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now().time_since_epoch()).count();
}

HeightGrid cropGrid(int x0, int y0, int w, int h) {
  HeightGrid g(w, h, g_full.cell);
  g.origin_x = g_full.origin_x + x0 * g_full.cell;
  g.origin_y = g_full.origin_y + y0 * g_full.cell;
  for (int y = 0; y < h; ++y)
    for (int x = 0; x < w; ++x) g.z[g.idx(x, y)] = g_full.z[g_full.idx(x0 + x, y0 + y)];
  return g;
}

bool parse(const char* request, Parsed& P, std::string& err) {
  bool haveStart = false;
  std::istringstream in(request);
  std::string line;
  while (std::getline(in, line)) {
    if (line.empty() || line[0] == '#') continue;
    std::istringstream ls(line);
    std::string k;
    ls >> k;
    if (k == "mode") { std::string m; ls >> m; if (m == "safest") P.q.mode = Mode::Safest; else if (m == "fastest") P.q.mode = Mode::Fastest; else { err = "bad mode: " + m; return false; } }
    else if (k == "sunlight") { int v = 0; ls >> v; P.q.sunlight_only = v != 0; }
    else if (k == "sunoffset") ls >> P.sunoffset;
    else if (k == "battery") ls >> P.q.battery_wh;
    else if (k == "trace") { int v = 0; ls >> v; P.trace = v != 0; }
    else if (k == "start") { ls >> P.q.start.x >> P.q.start.y; haveStart = !ls.fail(); }
    else if (k == "wp") { Vec2 w; ls >> w.x >> w.y; if (ls.fail()) { err = "bad wp line"; return false; } P.q.waypoints.push_back(w); }
    else if (k == "keepout") { std::array<double, 4> r; ls >> r[0] >> r[1] >> r[2] >> r[3]; if (ls.fail()) { err = "bad keepout line"; return false; } P.keep.push_back(r); }
    else { err = "unknown request line: " + k; return false; }
  }
  if (!haveStart) { err = "missing start"; return false; }
  if (P.q.waypoints.empty()) { err = "no waypoints"; return false; }
  return true;
}

// Make sure g_tp is a planner whose window contains every point (plus margin); reuse it if it already does.
bool preparePlanner(const Parsed& P, std::string& err) {
  PlannerSettings set;
  set.fastest.battery.enabled = true;  // the battery floor is a hard constraint, as in the app
  set.safest.battery.enabled = true;
  set.fastest.search.max_expansions = set.safest.search.max_expansions = kMaxExpansions;

  auto cx = [&](double mx) { return (mx - g_full.origin_x) / g_full.cell; };
  auto cy = [&](double my) { return (my - g_full.origin_y) / g_full.cell; };
  double bx0 = cx(P.q.start.x), bx1 = bx0, by0 = cy(P.q.start.y), by1 = by0;
  for (const auto& w : P.q.waypoints) {
    bx0 = std::min(bx0, cx(w.x)); bx1 = std::max(bx1, cx(w.x));
    by0 = std::min(by0, cy(w.y)); by1 = std::max(by1, cy(w.y));
  }
  if (bx0 < 0 || by0 < 0 || bx1 > g_full.w - 1 || by1 > g_full.h - 1) { err = "a point is outside the map"; return false; }
  const int cap = P.q.sunlight_only ? kMaxWindowSun : kMaxWindow;
  if (bx1 - bx0 + 2 * kMargin > cap || by1 - by0 + 2 * kMargin > cap) {
    err = P.q.sunlight_only ? "with shadows on, keep the points within about 1.5 km of each other (the shadow schedule is heavy in a browser)"
                            : "route too long for the browser demo (keep points within about 2.4 km of each other)";
    return false;
  }
  // reuse the current window (and its cached shadow schedule) while the route fits inside it
  const bool fits = g_tp && g_wsun == P.q.sunlight_only && bx0 >= g_wx0 + 8 && by0 >= g_wy0 + 8 &&
                    bx1 <= g_wx0 + g_ww - 9 && by1 <= g_wy0 + g_wh - 9;
  if (!fits) {
    const int cxm = int((bx0 + bx1) / 2), cym = int((by0 + by1) / 2);
    const int half = std::min(cap, std::max(int(std::max(bx1 - bx0, by1 - by0)) + 2 * kMargin + 80, 320)) / 2;
    const int x0 = std::max(0, cxm - half), y0 = std::max(0, cym - half);
    const int w = std::min(2 * half, g_full.w - x0), h = std::min(2 * half, g_full.h - y0);
    g_wx0 = x0; g_wy0 = y0; g_ww = w; g_wh = h; g_wsun = P.q.sunlight_only;
    g_tp = std::make_unique<TraversePlanner>(cropGrid(x0, y0, w, h), set);
    g_tp->setBatteryEps(0.05);  // same battery-dominance tolerance as sparrow_plan
  }
  g_tp->setSunSlotOffset(P.sunoffset);
  g_tp->clearKeepout();
  for (const auto& r : P.keep) g_tp->addKeepoutRect(r[0], r[1], r[2], r[3]);
  return true;
}

}  // namespace

extern "C" {

EMSCRIPTEN_KEEPALIVE const char* sp_load(const char* path) {
  std::string err;
  HeightGrid g;
  if (!readGridFile(path, g, &err)) {
    g_out = fail("cannot read grid: " + err);
    return g_out.c_str();
  }
  g_full = std::move(g);
  g_tp.reset();
  std::ostringstream o;
  o << "{\"ok\":true,\"w\":" << g_full.w << ",\"h\":" << g_full.h << ",\"cell\":" << g_full.cell
    << ",\"origin_x\":" << g_full.origin_x << ",\"origin_y\":" << g_full.origin_y << "}";
  g_out = o.str();
  return g_out.c_str();
}

EMSCRIPTEN_KEEPALIVE const char* sp_plan(const char* request) {
  if (g_full.w == 0) { g_out = fail("no terrain loaded"); return g_out.c_str(); }
  Parsed P;
  std::string err;
  if (!parse(request, P, err) || !preparePlanner(P, err)) { g_out = fail(err); return g_out.c_str(); }
  P.q.record_trace = P.trace;
  P.q.trace_max_records = 150000;

  const double t0 = nowMs();
  RoutePlanner rp(*g_tp);
  const RouteResult R = rp.plan(P.q);
  const double t1 = nowMs();

  std::string json = toJson(R, P.q.mode, P.q.sunlight_only);
  std::ostringstream extra;  // spliced in before the final "}"
  extra << ",\"window\":[" << g_wx0 << "," << g_wy0 << "," << g_ww << "," << g_wh << "],\"wall_ms\":" << (t1 - t0);
  if (P.trace) {
    extra << ",\"traces\":[";
    for (std::size_t i = 0; i < R.legs.size(); ++i) {
      const SearchTrace& t = R.legs[i].trace;
      extra << (i ? "," : "") << "{\"truncated\":" << (t.truncated ? "true" : "false") << ",\"n\":" << t.size() << ",\"x\":[";
      for (std::size_t k = 0; k < t.size(); ++k) extra << (k ? "," : "") << (t.x[k] + g_wx0);
      extra << "],\"y\":[";
      for (std::size_t k = 0; k < t.size(); ++k) extra << (k ? "," : "") << (t.y[k] + g_wy0);
      extra << "]}";
    }
    extra << "]";
  }
  json.pop_back();
  g_out = json + extra.str() + "}";
  return g_out.c_str();
}

EMSCRIPTEN_KEEPALIVE const char* sp_order(const char* request) {
  if (g_full.w == 0) { g_out = fail("no terrain loaded"); return g_out.c_str(); }
  Parsed P;
  std::string err;
  if (!parse(request, P, err)) { g_out = fail(err); return g_out.c_str(); }
  P.q.sunlight_only = false;  // order search ignores shadows (far too heavy for a browser)
  const int n = int(P.q.waypoints.size());
  if (n < 2) { g_out = fail("need at least 2 waypoints"); return g_out.c_str(); }
  if (n > kMaxOrderWaypoints) { g_out = fail("order search supports up to 7 waypoints"); return g_out.c_str(); }
  if (!preparePlanner(P, err)) { g_out = fail(err); return g_out.c_str(); }

  const double t0 = nowMs();
  const double INF = std::numeric_limits<double>::infinity();
  RoutePlanner rp(*g_tp);
  auto legTime = [&](Vec2 a, Vec2 b) {
    RouteRequest q;
    q.start = a; q.waypoints = {b}; q.mode = P.q.mode; q.battery_wh = P.q.battery_wh;
    const RouteResult R = rp.plan(q);
    return R.ok() ? R.time_s : INF;
  };
  std::vector<double> fromStart(n);
  std::vector<std::vector<double>> c(n, std::vector<double>(n, INF));
  int legs = 0;
  for (int j = 0; j < n; ++j) { fromStart[j] = legTime(P.q.start, P.q.waypoints[j]); ++legs; }
  for (int i = 0; i < n; ++i)
    for (int j = 0; j < n; ++j)
      if (i != j) { c[i][j] = legTime(P.q.waypoints[i], P.q.waypoints[j]); ++legs; }

  // Held-Karp: dp[mask][last] = cheapest time to start at the rover and visit exactly `mask`, ending at `last`
  const int full = (1 << n) - 1;
  std::vector<std::vector<double>> dp(1 << n, std::vector<double>(n, INF));
  std::vector<std::vector<int>> par(1 << n, std::vector<int>(n, -1));
  for (int j = 0; j < n; ++j) dp[1 << j][j] = fromStart[j];
  for (int mask = 1; mask <= full; ++mask)
    for (int last = 0; last < n; ++last) {
      const double cur = dp[mask][last];
      if (!(mask & (1 << last)) || cur == INF) continue;
      for (int nx = 0; nx < n; ++nx) {
        if (mask & (1 << nx)) continue;
        const double v = cur + c[last][nx];
        if (v < dp[mask | (1 << nx)][nx]) { dp[mask | (1 << nx)][nx] = v; par[mask | (1 << nx)][nx] = last; }
      }
    }
  double best = INF;
  int bl = -1;
  for (int j = 0; j < n; ++j) if (dp[full][j] < best) { best = dp[full][j]; bl = j; }
  std::vector<int> order;
  if (bl >= 0) {
    int mask = full, cur = bl;
    while (cur != -1) { order.push_back(cur); const int p = par[mask][cur]; mask &= ~(1 << cur); cur = p; }
    std::reverse(order.begin(), order.end());
  }
  double given = fromStart[0];
  for (int i = 1; i < n; ++i) given += c[i - 1][i];

  std::ostringstream o;
  o << "{\"ok\":true,\"n\":" << n << ",\"legs_planned\":" << legs << ",\"wall_ms\":" << (nowMs() - t0) << ",\"best_feasible\":"
    << (bl >= 0 ? "true" : "false") << ",\"given_feasible\":" << (given == INF ? "false" : "true") << ",\"best_time_s\":"
    << (bl >= 0 ? jsonw::num(best) : "null") << ",\"given_time_s\":" << (given == INF ? "null" : jsonw::num(given)) << ",\"order\":[";
  for (std::size_t i = 0; i < order.size(); ++i) o << (i ? "," : "") << order[i] + 1;  // 1-based waypoint numbers
  o << "]}";
  g_out = o.str();
  return g_out.c_str();
}

}  // extern "C"
