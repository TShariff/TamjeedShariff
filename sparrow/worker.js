// Web Worker: runs the SPARROW traverse planner (C++17, compiled to WebAssembly) off the UI thread.
// Messages in:  {type:'init', base}  |  {type:'plan', id, req}  |  {type:'order', id, req}
// Messages out: {type:'ready', info, z}  |  {type:'result', id, json}  |  {type:'error', message}
let M = null;

onmessage = async (e) => {
  const d = e.data;
  try {
    if (d.type === 'init') {
      importScripts(d.base + '/sparrow.js');
      M = await createSparrow({ locateFile: (f) => d.base + '/' + f });
      const resp = await fetch(d.base + '/map.spgrid.gz');
      if (!resp.ok) throw new Error('could not download the terrain (' + resp.status + ')');
      const raw = await new Response(resp.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
      const bytes = new Uint8Array(raw);
      M.FS.writeFile('/map.spgrid', bytes);
      const info = JSON.parse(M.ccall('sp_load', 'string', ['string'], ['/map.spgrid']));
      if (!info.ok) throw new Error(info.fatal || 'terrain failed to load');
      const z = new Float32Array(raw.slice(40)); // copy for the UI (header is 40 bytes)
      postMessage({ type: 'ready', info, z }, [z.buffer]);
    } else if (d.type === 'plan' || d.type === 'order') {
      const out = M.ccall(d.type === 'plan' ? 'sp_plan' : 'sp_order', 'string', ['string'], [d.req]);
      postMessage({ type: 'result', id: d.id, json: out });
    }
  } catch (err) {
    postMessage({ type: 'error', id: d.id, message: String((err && err.message) || err) });
  }
};
