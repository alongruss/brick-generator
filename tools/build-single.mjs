// Builds dist/brick-generator.html: the whole GUI (three.js, OpenSCAD WASM, fonts, .scad, presets) in ONE file.
// Works when opened straight from disk (file://), no server needed.
// Usage: node tools/build-single.mjs
import { build } from "esbuild";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const p = (...a) => path.join(root, ...a);
const FONT_FILES = ["DejaVuSans.ttf", "DejaVuSans-Bold.ttf", "DejaVuSansCondensed-Bold.ttf", "DejaVuSansMono-Bold.ttf", "DejaVuSerif-Bold.ttf"];

const bundle = async (entry, format) => (await build({
  entryPoints: [p("gui", entry)], bundle: true, format, minify: true, write: false,
  target: "es2022", logLevel: "warning", legalComments: "none",
})).outputFiles[0].text;

const gzB64 = buf => zlib.gzipSync(buf, { level: 9 }).toString("base64");
const safeScript = s => s.replace(/<\/script/gi, "<\\/script").replace(/<!--/g, "<\\!--");

console.log("bundling…");
const [rendererJs, appJs] = await Promise.all([bundle("renderer.js", "esm"), bundle("app.js", "iife")]);

const fonts = FONT_FILES.map(f => [f, fs.readFileSync(p("node_modules/dejavu-fonts-ttf/ttf", f))]);
const embed = {
  scad: fs.readFileSync(p("Klemmbaustein.scad"), "utf8"),
  presets: JSON.parse(fs.readFileSync(p("Klemmbaustein.json"), "utf8")).parameterSets || {},
  fontIndex: fonts.map(([n, b]) => [n, b.length]),
};

let html = fs.readFileSync(p("gui/index.html"), "utf8");
const css = fs.readFileSync(p("gui/style.css"), "utf8");
html = html
  .replace(/\s*<script type="importmap">[\s\S]*?<\/script>/, "")
  .replace(/<link rel="stylesheet" href="style.css">/, () => `<style>\n${css}</style>`)
  .replace(/<script type="module" src="app.js"><\/script>/, () => [
    `<script type="application/octet-stream" id="renderer-gz">${gzB64(Buffer.from(rendererJs))}</script>`,
    `<script type="application/octet-stream" id="fonts-gz">${gzB64(Buffer.concat(fonts.map(f => f[1])))}</script>`,
    `<script>window.__BRICK_EMBED__ = ${safeScript(JSON.stringify(embed))};</script>`,
    `<script>${safeScript(appJs)}</script>`,
  ].join("\n  "));

fs.mkdirSync(p("dist"), { recursive: true });
html = html.replace("<!doctype html>", `<!doctype html>
<!--
  Brick Generator - https://github.com/alongruss/brick-generator
  App code: MIT License (c) Alon Gruss.
  Brick model: adapted from "Customizable interlocking brick (lego-like) - OpenSCAD" by its original author on Printables
    https://www.printables.com/model/594467-customizable-interlocking-brick-lego-like-openscad
    CC BY-NC 4.0 (https://creativecommons.org/licenses/by-nc/4.0/) - non-commercial use only.
  Bundles: OpenSCAD via openscad-wasm (GPL-2.0, source: https://github.com/openscad/openscad-wasm),
           three.js (MIT), DejaVu fonts (Bitstream Vera license). See THIRD_PARTY_NOTICES.md in the repository.
-->`);
const out = p("dist", "brick-generator.html");
fs.writeFileSync(out, html);
console.log(`wrote ${path.relative(root, out)}  (${(fs.statSync(out).size / 1048576).toFixed(1)} MB)`);
