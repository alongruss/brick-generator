# Brick Generator

Generate interlocking, LEGO®-compatible bricks for 3D printing, with **numbers or text cut into (or raised from) any side**.
A browser GUI runs OpenSCAD locally through WebAssembly: change parameters, see the 3D preview update, download an STL.

## Quick start

**Try it online:** https://alongruss.github.io/brick-generator/

**Offline:** download `brick-generator.html` from the [Releases](https://github.com/alongruss/brick-generator/releases) page and open it in Chrome, Edge or Firefox.
It is one self-contained file (about 8 MB): no install, no server, works offline.

**From source:**

```sh
npm install
npm start          # http://localhost:8090
```

On Windows you can also double-click `start-gui.bat`.

## Features
- Bricks and plates of any size: studs along X/Y, height (1 = plate, 3 = brick), optional studs, stud-size tweak for printing, strong inner walls, keyring hole.
- **Side numbers / text** on the front, back, left and right walls:
  - **Cut in** (engraved) or **raised** (embossed)
  - Depth control: 0.2 to 1.2 mm. The wall is 1.2 mm thick, so 1.2 cuts all the way through (stencil).
  - Vertical offset and automatic shrinking to the brick height
  - Quick fill: put one number on all sides or on front and back
- Top text (raised or cut in) when the studs are off.
- Hebrew is detected automatically per text (right-to-left, correct letter order).
- Live 3D preview with front, back, left, right and bottom views.
- Presets, settings remembered between visits, STL download, and `.scad` download with your values baked in for desktop OpenSCAD.

## Project layout

| Path | What |
|---|---|
| `Klemmbaustein.scad` | The brick model (OpenSCAD customizer parameters at the top) |
| `Klemmbaustein.json` | Presets in OpenSCAD customizer format |
| `gui/` | Browser GUI. Parameters are read from the `.scad` file automatically. |
| `gui/renderer.js` | Runs OpenSCAD (WebAssembly) inside a Web Worker |
| `tools/build-single.mjs` | Builds `dist/brick-generator.html` (`npm run build`) |
| `tools/render.mjs` | Command-line render for testing: `node tools/render.mjs out.stl 'text_on_front="42"'` |
| `serve.mjs` | Tiny static server for development |

## Using the model in desktop OpenSCAD
Open `Klemmbaustein.scad` and use the Customizer panel. The new side-text parameters are in the **Side text / numbers** section.
The GUI uses DejaVu fonts. Desktop OpenSCAD falls back to a default font if DejaVu is not installed.

## Credits and license
- The brick model is based on [“Customizable interlocking brick (lego-like) – OpenSCAD”](https://www.printables.com/model/594467-customizable-interlocking-brick-lego-like-openscad) by its original author on Printables, licensed under [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/).
  The modified model files (`Klemmbaustein.scad`, `Klemmbaustein.json`) are licensed under **CC BY-NC 4.0** too ([LICENSE-MODEL](LICENSE-MODEL)): **no commercial use**.
- The application code (`gui/`, `tools/`, `serve.mjs`, `start-gui.bat`) is under the [MIT License](LICENSE).
- Bundled third-party software (OpenSCAD/openscad-wasm under GPL-2.0, three.js, DejaVu fonts) is listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

LEGO® is a trademark of the LEGO Group, which does not sponsor, authorize or endorse this project.
