// Headless render of the brick via openscad-wasm (for testing).
// Usage: node tools/render.mjs out.stl [name=value ...]
//   e.g. node tools/render.mjs brick.stl nubs_cnt_x=6 'text_on_front="42"' 'side_text_mode="emboss"'
import { createOpenSCAD } from "openscad-wasm";
import fs from "fs";
import path from "path";
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, "$1")), "..");
const [out, ...defs] = process.argv.slice(2);
const log = [];
const o = await createOpenSCAD({ noInitialRun: true, print: s => log.push(s), printErr: s => log.push(s) });
const m = o.getInstance();
m.FS.mkdir("/fonts");
for (const f of ["DejaVuSans.ttf", "DejaVuSans-Bold.ttf"])
  m.FS.writeFile("/fonts/" + f, fs.readFileSync(path.join(root, "node_modules/dejavu-fonts-ttf/ttf", f)));
m.FS.writeFile("/fonts/fonts.conf", `<?xml version="1.0"?><fontconfig><dir>/fonts</dir></fontconfig>`);
m.FS.writeFile("/brick.scad", fs.readFileSync(path.join(root, process.env.SCAD || "Klemmbaustein.scad"), "utf8"));
const t = Date.now();
const rc = m.callMain(["/brick.scad", "--backend=manifold", "-o", "/out.stl", ...defs.flatMap(d => ["-D", d])]);
console.log(log.join("\n"));
console.log("rc", rc, (Date.now() - t) + "ms");
if (rc === 0) { const b = m.FS.readFile("/out.stl"); fs.writeFileSync(out, b); console.log("wrote", out, b.length, "bytes"); }
