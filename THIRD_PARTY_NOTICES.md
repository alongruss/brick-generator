# Third-party notices

The single-file build (`brick-generator.html`, published on the Releases page) bundles the components below.
Each keeps its own license.

| Component | Used for | License | Source |
|---|---|---|---|
| Customizable interlocking brick (lego-like) – OpenSCAD, by its original author on Printables | Basis of `Klemmbaustein.scad` / `Klemmbaustein.json` | CC BY-NC 4.0 | https://www.printables.com/model/594467-customizable-interlocking-brick-lego-like-openscad |
| OpenSCAD | CAD engine | GPL-2.0-or-later | https://github.com/openscad/openscad |
| openscad-wasm 0.0.4 | WebAssembly build of OpenSCAD | GPL-2.0 | https://github.com/openscad/openscad-wasm · https://www.npmjs.com/package/openscad-wasm |
| three.js 0.170.0 | 3D preview | MIT | https://github.com/mrdoob/three.js |
| DejaVu fonts 2.37 | Fonts for text | Bitstream Vera license + public domain changes | https://dejavu-fonts.github.io · https://www.npmjs.com/package/dejavu-fonts-ttf |

## GPL source availability
The OpenSCAD WebAssembly module inside the single-file build is unmodified `openscad-wasm` 0.0.4 from npm.
Its complete corresponding source code is available at the links above; the build script that packs it
is `tools/build-single.mjs` in this repository.

## Trademark
LEGO® is a trademark of the LEGO Group, which does not sponsor, authorize or endorse this project.
