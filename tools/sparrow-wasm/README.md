# SPARROW planner, in the browser

The portfolio's **sparrow-planner.app** tab runs the real SPARROW traversal planner
([Sparrow-Rover/Sparrow-Traversal](https://github.com/Sparrow-Rover/Sparrow-Traversal), header-only C++17) compiled to
WebAssembly, on a crop of NASA LRO LOLA south-pole terrain.

| File | Purpose |
|---|---|
| `sparrow_wasm.cpp` | thin C wrapper: `sp_load(path)` and `sp_plan(request)`; same request lines as the project's `sparrow_plan` CLI |
| `build.sh` | `tools/sparrow-wasm/build.sh /path/to/Sparrow-Traversal` -> `public/sparrow/sparrow.{js,wasm}` (needs `brew install emscripten`) |
| `make_map.py` | cuts a terrain crop out of the 87S GeoTIFFs with HTTP range requests (no multi-GB download) -> `map.spgrid.gz`, `hillshade.png` |
| `lola_remote.py` | tiny helper used by `make_map.py` |

Terrain currently shipped: `make_map.py 9856 18048 1024 public/sparrow` (1024 x 1024 px = 5.1 km at 5 m/pixel, a crater-rich patch). The shipped `hillshade.png` is rendered from the DEM with the sun 10 degrees above the horizon (azimuth 300) so craters cast long shadows, instead of the NASA hillshade. The Visiting order card uses `sp_order` (all directed leg pairs, then Held-Karp, Fastest mode, shadows ignored).
Then edit `public/sparrow/meta.json` for the default rover and waypoints.

The browser UI is `src/app/demo/` (map renderer, controls, charts); planning runs in `public/sparrow/worker.js`.
Planning uses a window around the route (like the laptop app), capped at 640 cells (3.2 km), or 384 cells when shadows are on.
Battery figures come from the project's placeholder model and are shown as estimates.
