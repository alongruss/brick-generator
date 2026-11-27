@echo off
cd /d "%~dp0"
if not exist node_modules\openscad-wasm (
  echo Installing dependencies...
  call npm install
)
start "" http://localhost:8090/
node serve.mjs 8090
