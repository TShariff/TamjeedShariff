#!/usr/bin/env bash
# Build the SPARROW planner to WebAssembly.
#   tools/sparrow-wasm/build.sh /path/to/Sparrow-Traversal
# Needs Emscripten (brew install emscripten). Writes public/sparrow/sparrow.js + sparrow.wasm.
set -euo pipefail
SRC="${1:?usage: build.sh /path/to/Sparrow-Traversal}"
HERE="$(cd "$(dirname "$0")" && pwd)"
OUT="$HERE/../../public/sparrow"
mkdir -p "$OUT"
em++ -std=c++17 -O3 -fexceptions \
  -I "$SRC/sparrow_traverse_core/include" \
  "$HERE/sparrow_wasm.cpp" -o "$OUT/sparrow.js" \
  -s WASM=1 -s MODULARIZE=1 -s EXPORT_NAME=createSparrow \
  -s ALLOW_MEMORY_GROWTH=1 -s INITIAL_MEMORY=268435456 -s MAXIMUM_MEMORY=1073741824 \
  -s ENVIRONMENT=web,worker,node \
  -s EXPORTED_FUNCTIONS=_sp_load,_sp_plan,_sp_order,_malloc,_free \
  -s EXPORTED_RUNTIME_METHODS=ccall,cwrap,FS,UTF8ToString
ls -la "$OUT"
