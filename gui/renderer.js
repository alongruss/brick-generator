// Renders .scad code to binary STL with OpenSCAD compiled to WebAssembly.
// Runs inside a Web Worker (see bottom), or on the main thread as a fallback.
// An OpenSCAD instance can run main() only once, so a fresh "spare" instance is prepared after every render.
import { createOpenSCAD } from "../node_modules/openscad-wasm/openscad.js";

const FONTS_CONF = `<?xml version="1.0"?><fontconfig><dir>/fonts</dir><cachedir>/tmp/fc</cachedir></fontconfig>`;
let setFontsResolve;
const fontsReady = new Promise(r => (setFontsResolve = r));
let log = [];
let spare = null;

/** fonts: array of [fileName, Uint8Array] */
export function setFonts(fonts) { setFontsResolve(fonts); }

async function makeInstance() {
  const o = await createOpenSCAD({ noInitialRun: true, print: s => log.push(s), printErr: s => log.push(s) });
  const m = o.getInstance();
  m.FS.mkdir("/fonts");
  for (const [name, data] of await fontsReady) m.FS.writeFile("/fonts/" + name, data);
  m.FS.writeFile("/fonts/fonts.conf", FONTS_CONF);
  return m;
}
function prepareSpare() { spare = makeInstance(); spare.catch(() => {}); }
prepareSpare();

/** returns { ok, stl?: Uint8Array, log: string[], ms } */
export async function render(code, defines) {
  const t0 = performance.now();
  try {
    const m = await spare;
    prepareSpare();
    log = [];
    m.FS.writeFile("/brick.scad", code);
    const args = ["/brick.scad", "--backend=manifold", "--export-format=binstl", "-o", "/out.stl"];
    for (const [k, v] of Object.entries(defines)) args.push("-D", `${k}=${v}`);
    let rc;
    try { rc = m.callMain(args); } catch (e) { rc = typeof e === "number" ? e : 1; log.push(String(e)); }
    let stl = null;
    if (rc === 0) { try { stl = m.FS.readFile("/out.stl"); } catch { } }
    const ms = Math.round(performance.now() - t0);
    return stl ? { ok: true, stl, log, ms } : { ok: false, log, ms };
  } catch (e) {
    prepareSpare();
    return { ok: false, log: [...log, String(e && e.stack || e)], ms: 0 };
  }
}

// worker protocol: {type:"fonts", fonts} once, then {type:"render", id, code, defines}
if (typeof WorkerGlobalScope !== "undefined" && self instanceof WorkerGlobalScope) {
  self.onmessage = async ({ data }) => {
    if (data.type === "fonts") return setFonts(data.fonts);
    const r = await render(data.code, data.defines);
    r.id = data.id;
    self.postMessage(r, r.stl ? [r.stl.buffer] : []);
  };
}
