import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { STLLoader } from "three/addons/loaders/STLLoader.js";

const SCAD_URL = "../Klemmbaustein.scad";
const PRESETS_URL = "../Klemmbaustein.json";
const STORE_KEY = "brick-gui-params-v1";

// ---------- UI labels (fallback: the comment in the .scad) ----------
const GROUP_LABELS = {
  "Brick": "Brick",
  "Text - general": "Text – general",
  "Top text": "Top text",
  "Side text / numbers": "Side numbers / text",
};
const LABELS = {
  nubs_cnt_x: "Studs along X",
  nubs_cnt_y: "Studs along Y",
  brick_height: "Height (1 = plate, 3 = brick)",
  nubs_on_top: "Studs on top",
  nubs_diameter_mod: "Stud diameter extra (mm)",
  strong_brick: "Strong brick",
  keyring_diameter: "Keyring hole diameter (0 = none)",
  text_font: "Font",
  text_language: "Language code",
  text_script: "Script",
  text_direction: "Direction",
  text_on_top: "Text",
  text_size_top: "Size",
  top_text_mode: "Mode",
  text_extrusion_factor: "Raised height (× 1.6 mm)",
  top_engrave_depth: "Engrave depth (mm)",
  text_offset_y: "Offset (mm)",
  side_text_mode: "Mode",
  side_text_depth: "Cut depth (mm)",
  side_text_offset_z: "Vertical offset (mm)",
  side_text_auto_fit: "Shrink to fit brick height",
};
const HINTS = {
  strong_brick: "Inner wall at every tube instead of every second one",
  nubs_diameter_mod: "Usually 0.1–0.2 for 3D printing",
};
const OPTION_LABELS = {
  engrave: "Cut in", emboss: "Raised", auto: "Auto",
  ltr: "Left → right", rtl: "Right → left",
  latin: "Latin", hebrew: "Hebrew", arabic: "Arabic", cyrillic: "Cyrillic", greek: "Greek",
};
const SIDE_LABELS = { front: "Front", back: "Back", left: "Left", right: "Right" };
const FONTS = [
  ["DejaVu Sans:style=Bold", "DejaVu Sans – Bold"],
  ["DejaVu Sans", "DejaVu Sans – Regular"],
  ["DejaVu Sans Condensed:style=Bold", "DejaVu Sans Condensed – Bold"],
  ["DejaVu Sans Mono:style=Bold", "DejaVu Sans Mono – Bold"],
  ["DejaVu Serif:style=Bold", "DejaVu Serif – Bold"],
];
const GUI_DEFAULTS = { text_font: "DejaVu Sans:style=Bold" };

// ---------- parse customizer parameters from the .scad ----------
function parseScad(src) {
  const params = [];
  let group = "Parameters", comment = [];
  for (const raw of src.split(/\r?\n/)) {
    const line = raw.trim();
    const g = line.match(/^\/\*\s*\[(.+?)\]\s*\*\/$/);
    if (g) { group = g[1]; comment = []; if (group === "Hidden") break; continue; }
    if (line.startsWith("//")) { comment.push(line.replace(/^\/\/\s?/, "")); continue; }
    const m = line.match(/^([A-Za-z_]\w*)\s*=\s*(.+?);\s*(?:\/\/\s*(.*))?$/);
    if (m && !line.startsWith("$")) {
      const [, name, rawVal, annot = ""] = m;
      const p = { name, group, desc: comment.join(" "), rawVal };
      if (/^".*"$/.test(rawVal)) { p.type = "string"; p.def = JSON.parse(rawVal); }
      else if (rawVal === "true" || rawVal === "false") { p.type = "bool"; p.def = rawVal === "true"; }
      else if (!isNaN(Number(rawVal))) { p.type = "number"; p.def = Number(rawVal); }
      else { comment = []; continue; } // expression, not a customizer parameter
      const a = annot.match(/^\[(.*)\]/);
      if (a) {
        const body = a[1];
        if (/^-?[\d.]+(:-?[\d.]+){1,2}$/.test(body)) {
          const n = body.split(":").map(Number);
          [p.min, p.step, p.max] = n.length === 3 ? n : [n[0], 1, n[1]];
        } else p.options = body.split(",").map(s => s.trim().replace(/^"|"$/g, ""));
      }
      params.push(p);
    }
    comment = [];
  }
  return params;
}

// ---------- state ----------
let scadSource = "", params = [], values = {}, lastStl = null;
const $ = s => document.querySelector(s);
const panel = $("#panel");

function loadStored() { try { return JSON.parse(localStorage.getItem(STORE_KEY) || "{}"); } catch { return {}; } }
function store() { try { localStorage.setItem(STORE_KEY, JSON.stringify(values)); } catch { } }
function defaults() { return Object.fromEntries(params.map(p => [p.name, p.name in GUI_DEFAULTS ? GUI_DEFAULTS[p.name] : p.def])); }

// ---------- UI building ----------
function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") e.className = v; else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (v !== undefined && v !== null && v !== false) e.setAttribute(k, v === true ? "" : v);
  }
  for (const k of kids.flat()) if (k != null) e.append(k);
  return e;
}
const inputs = {}; // name -> {get, set, field}

function setValue(name, v, { silent } = {}) {
  values[name] = v;
  inputs[name]?.set(v);
  if (!silent) changed();
}

function control(p) {
  const id = "p-" + p.name;
  const label = el("label", { for: id }, LABELS[p.name] || p.desc || p.name);
  const field = el("div", { class: "field", "data-name": p.name }, label);
  if (p.name === "text_font") p.options = FONTS.map(f => f[0]);

  if (p.type === "bool") {
    const inp = el("input", { type: "checkbox", id, role: "switch" });
    inp.addEventListener("change", () => setValue(p.name, inp.checked));
    field.append(el("span", { class: "switch" }, inp, el("span")));
    inputs[p.name] = { set: v => (inp.checked = v), field };
  } else if (p.options && p.options.length <= 3 && p.name !== "text_font") {
    const seg = el("div", { class: "seg", role: "group", "aria-label": label.textContent });
    const btns = p.options.map(o => {
      const b = el("button", { type: "button", "data-v": o }, OPTION_LABELS[o] || o);
      b.addEventListener("click", () => setValue(p.name, p.type === "number" ? Number(o) : o));
      return b;
    });
    seg.append(...btns);
    field.append(seg);
    label.removeAttribute("for");
    inputs[p.name] = { set: v => btns.forEach(b => b.setAttribute("aria-pressed", String(b.dataset.v === String(v)))), field };
  } else if (p.options) {
    const sel = el("select", { id }, p.options.map(o => el("option", { value: o },
      p.name === "text_font" ? FONTS.find(f => f[0] === o)?.[1] || o : OPTION_LABELS[o] || o)));
    sel.addEventListener("change", () => setValue(p.name, p.type === "number" ? Number(sel.value) : sel.value));
    field.append(sel);
    inputs[p.name] = { set: v => { if (![...sel.options].some(o => o.value === String(v))) sel.append(el("option", { value: v }, v)); sel.value = v; }, field };
  } else if (p.type === "number") {
    const num = el("input", { type: "number", id, step: p.step ?? "any", min: p.min, max: p.max });
    field.append(num);
    let rng = null;
    if (p.min !== undefined) {
      rng = el("input", { type: "range", min: p.min, max: p.max, step: p.step, "aria-label": label.textContent, dir: "ltr" });
      rng.addEventListener("input", () => setValue(p.name, Number(rng.value)));
      field.append(el("div", { class: "range" }, rng));
    }
    num.addEventListener("change", () => { const v = Number(num.value); if (!isNaN(v)) setValue(p.name, v); });
    inputs[p.name] = { set: v => { num.value = v; if (rng) rng.value = v; }, field };
  } else {
    const txt = el("input", { type: "text", id, dir: "auto" });
    txt.addEventListener("input", () => setValue(p.name, txt.value));
    field.append(txt);
    inputs[p.name] = { set: v => (txt.value = v), field };
  }
  if (HINTS[p.name]) field.append(el("div", { class: "hint" }, HINTS[p.name]));
  return field;
}

// front/back/left/right text + size as one compact table
function sidesTable(group) {
  const table = el("div", { class: "sides" },
    el("span", { class: "hdr" }, "Side"), el("span", { class: "hdr" }, "Number / text"), el("span", { class: "hdr" }, "Size"));
  for (const side of Object.keys(SIDE_LABELS)) {
    const tName = "text_on_" + side, sName = "text_size_" + side;
    const tp = group.find(p => p.name === tName), sp = group.find(p => p.name === sName);
    if (!tp || !sp) continue;
    const txt = el("input", { type: "text", id: "p-" + tName, dir: "auto", placeholder: "—" });
    const num = el("input", { type: "number", id: "p-" + sName, min: sp.min, max: sp.max, step: sp.step, "aria-label": SIDE_LABELS[side] + " size" });
    txt.addEventListener("input", () => setValue(tName, txt.value));
    num.addEventListener("change", () => { const v = Number(num.value); if (!isNaN(v)) setValue(sName, v); });
    inputs[tName] = { set: v => (txt.value = v) };
    inputs[sName] = { set: v => (num.value = v) };
    table.append(el("label", { for: txt.id }, SIDE_LABELS[side]), txt, num);
  }
  return table;
}

function quickNumbers() {
  const q = el("input", { type: "text", dir: "auto", placeholder: "Number", "aria-label": "Quick-fill number" });
  const ALL = ["front", "back", "left", "right"];
  const fill = (sides, val) => () => { for (const s of sides) setValue("text_on_" + s, val(), { silent: true }); changed(); };
  return el("div", { class: "quick" }, q,
    el("button", { type: "button", onclick: fill(ALL, () => q.value) }, "All sides"),
    el("button", { type: "button", onclick: fill(["front", "back"], () => q.value) }, "Front + back"),
    el("button", { type: "button", onclick: fill(ALL, () => "") }, "Clear"));
}

function buildPanel() {
  panel.innerHTML = "";
  const groups = [...new Set(params.map(p => p.group))];
  // show the side-number group right after the brick group
  groups.sort((a, b) => rank(a) - rank(b));
  function rank(g) { return g === "Brick" ? 0 : g.startsWith("Side") ? 1 : g.startsWith("Top") ? 2 : 3; }
  for (const g of groups) {
    const list = params.filter(p => p.group === g);
    const sec = el("section", { class: "group", "data-group": g }, el("h2", {}, GROUP_LABELS[g] || g));
    if (g.startsWith("Side")) {
      sec.classList.add("feature");
      sec.append(el("p", { class: "note" }, "Numbers or text on all four walls – cut into the wall or raised from it."));
      for (const p of list.filter(p => !/^text_(on|size)_(front|back|left|right)$/.test(p.name))) sec.append(control(p));
      sec.append(el("p", { class: "note warn", id: "through-note", hidden: true },
        "1.2 mm = cut through the whole wall (stencil). Closed parts of digits like 0, 4, 6, 8, 9 will fall out."));
      sec.append(el("p", { class: "note warn", id: "fit-note", hidden: true }));
      sec.append(sidesTable(list), quickNumbers());
    } else {
      if (g.startsWith("Top")) sec.append(el("p", { class: "note", id: "top-note" }, "Top text is shown only when studs on top are off."));
      for (const p of list) sec.append(control(p));
    }
    panel.append(sec);
  }
}

function syncUi() {
  for (const p of params) inputs[p.name]?.set(values[p.name]);
  const engrave = values.side_text_mode === "engrave";
  const depthLabel = inputs.side_text_depth?.field.querySelector("label");
  if (depthLabel) depthLabel.textContent = engrave ? "Cut depth (mm)" : "Raised height (mm)";
  $("#through-note").hidden = !(engrave && values.side_text_depth >= 1.2);
  // mirrors side_text_auto_fit in the .scad: max size = brick height - 2 * 0.8 mm
  const maxSize = Math.max(3.2 * values.brick_height - 1.6, 1);
  const shrunk = Object.keys(SIDE_LABELS).filter(s => values["text_on_" + s] && values["text_size_" + s] > maxSize);
  const fitNote = $("#fit-note");
  fitNote.hidden = !(values.side_text_auto_fit && shrunk.length);
  fitNote.textContent = `${shrunk.map(s => SIDE_LABELS[s]).join(", ")} text shrunk to ${maxSize.toFixed(1)} mm to fit the brick height.`;
  inputs.top_engrave_depth?.field.classList.toggle("hidden", values.top_text_mode !== "engrave");
  inputs.text_extrusion_factor?.field.classList.toggle("hidden", values.top_text_mode !== "emboss");
  document.querySelector('[data-group="Top text"]')?.classList.toggle("dim", !!values.nubs_on_top);
  const x = values.nubs_cnt_x * 8 - 0.2, y = values.nubs_cnt_y * 8 - 0.2, z = 3.2 * values.brick_height;
  $("#dims").textContent = `${values.nubs_cnt_x}×${values.nubs_cnt_y} · ${x.toFixed(1)} × ${y.toFixed(1)} × ${z.toFixed(1)} mm`;
}

// ---------- assets: from the dev server, or embedded by tools/build-single.mjs ----------
const EMBED = window.__BRICK_EMBED__;
const FONT_FILES = ["DejaVuSans.ttf", "DejaVuSans-Bold.ttf", "DejaVuSansCondensed-Bold.ttf", "DejaVuSansMono-Bold.ttf", "DejaVuSerif-Bold.ttf"];

async function embedded(id) { // base64(gzip(data)) in <script type="application/octet-stream" id=...>
  const b64 = document.getElementById(id).textContent.trim();
  const res = await fetch("data:application/octet-stream;base64," + b64);
  return new Uint8Array(await new Response(res.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
}
async function loadFonts() {
  if (EMBED) {
    const all = await embedded("fonts-gz");
    let off = 0;
    return EMBED.fontIndex.map(([name, len]) => [name, all.slice(off, (off += len))]);
  }
  return Promise.all(FONT_FILES.map(async f => [f, new Uint8Array(await (await fetch("../node_modules/dejavu-fonts-ttf/ttf/" + f)).arrayBuffer())]));
}
const loadScad = async () => EMBED ? EMBED.scad : (await fetch(SCAD_URL, { cache: "no-cache" })).text();
const loadPresetSets = async () => EMBED ? EMBED.presets : (await (await fetch(PRESETS_URL)).json()).parameterSets || {};

// renderer: a Web Worker when possible, otherwise the main thread
async function createRenderer() {
  const [fonts, url] = await Promise.all([loadFonts(),
    EMBED ? embedded("renderer-gz").then(b => URL.createObjectURL(new Blob([b], { type: "text/javascript" }))) : "renderer.js"]);
  try {
    const w = new Worker(url, { type: "module" });
    const waiting = new Map();
    let nextId = 0, failed;
    const ready = new Promise((ok, fail) => { failed = fail; w.onerror = e => { e.preventDefault(); fail(e); }; });
    w.onmessage = ({ data }) => { waiting.get(data.id)?.(data); waiting.delete(data.id); };
    w.postMessage({ type: "fonts", fonts });
    const r = {
      render: (code, defines) => new Promise(res => { const id = ++nextId; waiting.set(id, res); w.postMessage({ type: "render", id, code, defines }); }),
    };
    // warm-up render proves the worker can load OpenSCAD
    const test = await Promise.race([r.render("cube(1);", {}), ready]);
    if (!test.ok) throw new Error(test.log.join("\n"));
    w.onerror = null;
    return r;
  } catch (e) {
    console.warn("Worker unavailable, rendering on main thread", e);
    const mod = await import(url);
    mod.setFonts(fonts);
    return { render: mod.render };
  }
}

// ---------- rendering ----------
let scadRenderer = null;
let running = false, pending = false, debounce = 0;

function scadLiteral(p, v) {
  if (p.type === "string") return JSON.stringify(String(v));
  if (p.type === "bool") return v ? "true" : "false";
  return String(Number(v));
}
function defines() { return Object.fromEntries(params.map(p => [p.name, scadLiteral(p, values[p.name])])); }

function changed() {
  syncUi(); store();
  clearTimeout(debounce);
  debounce = setTimeout(requestRender, 350);
}
async function requestRender() {
  if (running || !scadRenderer) { pending = true; return; }
  running = true; pending = false;
  $("#busy").hidden = false;
  onRendered(await scadRenderer.render(scadSource, defines()));
}
function onRendered(data) {
  running = false;
  const warnings = data.log.filter(l => /WARNING|ERROR/.test(l));
  $("#log").textContent = data.log.join("\n");
  const status = $("#status");
  if (data.ok) {
    lastStl = data.stl;
    showStl(data.stl);
    $("#btn-stl").disabled = false;
    status.className = warnings.length ? "error" : "";
    status.textContent = warnings.length ? `Warning: ${warnings[0]}` : `Rendered in ${(data.ms / 1000).toFixed(1)} s`;
  } else {
    status.className = "error";
    status.textContent = "Render failed – see log";
    $("#log-wrap").open = true;
  }
  if (pending) requestRender(); else $("#busy").hidden = true;
}

// ---------- three.js viewer ----------
const wrap = $("#canvas-wrap");
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
wrap.append(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, 1, 0.5, 5000);
camera.up.set(0, 0, 1);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
scene.add(new THREE.HemisphereLight(0xffffff, 0x6e665a, 1.0));
const sun = new THREE.DirectionalLight(0xffffff, 1.2); sun.position.set(-60, -90, 140); scene.add(sun);
// head light: follows the camera, comes from upper left so engraved edges always cast contrast
const head = new THREE.DirectionalLight(0xffffff, 1.8);
head.position.set(-1, 1.4, 0.4); head.target.position.set(0, 0, -1);
camera.add(head, head.target); scene.add(camera);
const grid = new THREE.GridHelper(400, 50, 0x9a9285, 0xc9c2b4);
grid.rotation.x = Math.PI / 2; grid.material.transparent = true; grid.material.opacity = 0.5;
scene.add(grid);
const material = new THREE.MeshStandardMaterial({ color: $("#color").value, roughness: 0.45, metalness: 0.0 });
let mesh = null, fitted = false;

function showStl(buf) {
  const geo = new STLLoader().parse(buf instanceof Uint8Array ? buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) : buf);
  geo.computeVertexNormals();
  if (mesh) { mesh.geometry.dispose(); scene.remove(mesh); }
  mesh = new THREE.Mesh(geo, material);
  scene.add(mesh);
  geo.computeBoundingBox();
  const c = geo.boundingBox.getCenter(new THREE.Vector3());
  grid.position.set(c.x, c.y, -0.01);
  if (!fitted) { fit(); fitted = true; }
  else controls.target.copy(c);
}
const VIEWS = {
  iso: [-0.55, -1, 0.75], front: [0.12, -1, 0.3], back: [-0.12, 1, 0.3],
  left: [-1, -0.12, 0.3], right: [1, 0.12, 0.3], bottom: [0.3, -0.5, -1],
};
function fit(view = "iso") {
  if (!mesh) return;
  const box = mesh.geometry.boundingBox, c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
  const dir = new THREE.Vector3(...VIEWS[view]).normalize();
  // distance so the extent across the view fits
  const across = view === "left" || view === "right" ? Math.max(size.y, size.z) : view === "front" || view === "back" ? Math.max(size.x, size.z) : Math.max(size.x, size.y) * 0.85;
  const dist = (across / 2) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / Math.min(camera.aspect, 1) * 1.25;
  controls.target.copy(c);
  camera.position.copy(c).add(dir.multiplyScalar(dist + size.length() / 2));
  controls.update();
}
function resize() {
  const { clientWidth: w, clientHeight: h } = wrap;
  renderer.setSize(w, h, false); camera.aspect = w / Math.max(h, 1); camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(wrap);
renderer.setAnimationLoop(() => { controls.update(); renderer.render(scene, camera); });

$("#color").addEventListener("input", e => material.color.set(e.target.value));
document.querySelectorAll("[data-view]").forEach(b => b.addEventListener("click", () => fit(b.dataset.view)));

// ---------- downloads, presets ----------
function download(name, data, type) {
  const a = el("a", { href: URL.createObjectURL(new Blob([data], { type })), download: name });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function baseName() {
  const t = values.text_on_front || values.text_on_back || values.text_on_top || "";
  return `brick_${values.nubs_cnt_x}x${values.nubs_cnt_y}_h${values.brick_height}${t ? "_" + t.replace(/[^\p{L}\p{N}]+/gu, "") : ""}`;
}
$("#btn-stl").addEventListener("click", () => lastStl && download(baseName() + ".stl", lastStl, "model/stl"));
$("#btn-scad").addEventListener("click", () => {
  // bake the current values into the parameter block of the .scad
  let out = scadSource;
  for (const p of params) {
    const re = new RegExp(`^(\\s*${p.name}\\s*=\\s*)(.+?)(;.*)$`, "m");
    out = out.replace(re, (_, a, _v, c) => a + scadLiteral(p, values[p.name]) + c);
  }
  download(baseName() + ".scad", out, "text/plain");
});
$("#btn-about").addEventListener("click", () => $("#about").showModal());
$("#btn-reset").addEventListener("click", () => { values = defaults(); $("#preset").value = ""; changed(); });

async function loadPresets() {
  try {
    const sets = await loadPresetSets();
    const sel = $("#preset");
    for (const name of Object.keys(sets)) sel.append(el("option", { value: name }, name.replace(/_/g, " ")));
    sel.addEventListener("change", () => {
      const s = sets[sel.value]; if (!s) return;
      values = defaults();
      for (const p of params) if (p.name in s) {
        const v = s[p.name];
        values[p.name] = p.type === "bool" ? String(v) === "true" : p.type === "number" ? Number(v) : String(v);
      }
      changed();
    });
  } catch { /* presets are optional */ }
}

// ---------- start ----------
(async () => {
  createRenderer().then(r => { scadRenderer = r; requestRender(); }).catch(e => {
    $("#status").textContent = "Failed to load OpenSCAD: " + (e.message || e);
    $("#status").className = "error";
  });
  scadSource = await loadScad();
  params = parseScad(scadSource);
  const stored = loadStored();
  values = { ...defaults(), ...Object.fromEntries(Object.entries(stored).filter(([k]) => params.some(p => p.name === k))) };
  buildPanel();
  syncUi();
  loadPresets();
  requestRender();
})();
