# AutoDiag Browser — Development Log & Handoff

Last updated: 2026-12-13
Repository: https://github.com/mcficoo-coder/AutoDiag-Browser
Default branch: main
Current app version: 0.1.0

This file is the durable project handoff. Update it whenever a meaningful change, test, decision, or blocker occurs. A new ChatGPT conversation should read this file first, then inspect the current repository before continuing.

## 1. Project purpose

Build a Windows desktop browser for legacy automotive service applications and technical diagrams, initially targeting Peugeot/Citroën SEDRE 4.6.0.

Main goals:
- Open service applications hosted on localhost or a trusted local network.
- Display SEDRE SVG/SVGZ wiring schematics without Adobe SVG Viewer.
- Eventually support the interactive behavior of SEDRE schematics, not just static rendering.
- Keep browser navigation, compatibility tooling, and schematic viewing in separate testable modules.
- Preserve Electron security boundaries; do not globally disable Chromium web security or enable Node integration in remote content.

## 2. Technology stack

- Electron 39.x
- React 19
- TypeScript 5.9
- Vite 7
- electron-builder 26
- Windows 10 development environment
- Node/npm currently detected on the user's PC: Node.js 26.15.0 (2026-12-13)

README requirements currently say Node.js 20.19+ or 22.12+. Prefer a supported LTS release (Node 22.12+) for development if Node 26 causes compatibility issues.

## 3. Repository structure and implemented work

Initial scaffold committed:
- Electron main process and preload
- React UI with browser-like tabs/address bar
- SchematicViewer component
- Vite and TypeScript configuration
- Windows NSIS build workflow
- README and package scripts

Schematic viewer:
- Opens local SVG files.
- Supports SVGZ (GZIP-compressed SVG) using browser DecompressionStream.
- Parses SVG and sanitizes scripts, foreignObject, event-handler attributes, external hrefs and javascript references before static display.
- This is static rendering only. Interactive SEDRE link/hover behavior is not yet implemented.

Security baseline:
- Electron renderer has context isolation enabled and Node integration disabled.
- Browser page content is hosted in a sandboxed iframe.
- Do not weaken these protections without a specific reviewed design.

## 4. SEDRE investigation

User has SEDRE version 4.6.0, served locally at:
- http://127.0.0.1:6092

SEDRE's built-in SVG Viewer requests Adobe SVG Viewer 3.0, an obsolete plugin. Do not recommend installing untrusted copies of that plugin.

Observed schematic resource request (example only; resource identifier changes by selected diagram):
- /Sdr/svgLoader?r_code_image=T1&r_resource=e7e00239.svgz

Observed embed element:
- id="svgEmbed"
- type="image/svg+xml"
- resource URL supplied by SEDRE's svgLoader/svgLoader2 flow

A real SVGZ asset was downloaded by the user from an authenticated SEDRE session. Earlier analysis reported a GZIP header and valid SVG/XML content with paths, text, and interactive link/event attributes. Re-open the actual uploaded asset if exact structure or behavior needs to be confirmed; do not rely on this summary alone for implementation details.

Important:
- The SEDRE resource ID varies because different diagrams are selected.
- The user reported that no diagrams currently work in the old SVG viewer.
- An earlier direct cURL attempt returned HTTP 500 because session/request context was not reproduced. Do not reuse or expose the session cookie. Test downloads from the authenticated SEDRE browser session using same-origin credentials.

## 5. Current installation blocker (Windows)

User extracted the repository to:
E:\AUTI SOFTWARE\Peugeot service box\AutoDiag Browser\AutoDiag-Browser-main

Successful:
- npm install completed after removing unavailable dependency @electron/tsconfig from package.json.
- 400 packages were installed.
- TypeScript Electron compilation succeeds:
  npm run build:electron
- Vite starts successfully at http://localhost:5173/

Package fix already committed:
- Removed nonexistent @electron/tsconfig dependency from package.json.
- Commit: 3be74f5e227ef13f6952658d7082ddb851e94ba9

Current failure:
- Electron npm package is present, but its actual binary has not been downloaded/prepared.
- Running npm run electron:dev fails in node_modules/electron/index.js with:
  "Electron failed to install correctly, please delete node_modules/electron and try installing again"
- node_modules/electron/dist currently contains only the locales directory; no electron.exe.
- node_modules/electron/path.txt does not exist.
- Node.js shown in error output: v26.15.0.
- npm install printed a warning that install scripts were not covered by allowScripts for electron, electron-winstaller and esbuild.
- User ran npm install-scripts approve electron and npm rebuild electron; rebuild reported success but the binary still was not present.
- User ran node node_modules\electron\install.js; it exited silently and did not create electron.exe/path.txt.
- set ELECTRON reported not defined.
- npm config get ignore-scripts returned false.
- node -p "process.env.ELECTRON_SKIP_BINARY_DOWNLOAD" returned undefined.
- npm view electron@39.8.10 dist.tarball successfully returned:
  https://registry.npmjs.org/electron/-/electron-39.8.10.tgz
- npm config get registry returned:
  https://registry.npmjs.org/
- npx install-electron --no --verbose failed with:
  "npm error could not determine executable to run"
  Do not repeat this command; it was not a valid executable entry point in this environment.

Next diagnostic steps:
1. Inspect Electron package's install script and its debug output/logs; confirm which environment/config variable or download step causes silent exit.
2. Check network access to Electron's GitHub release binary URL and whether a proxy, firewall, antivirus, or npm policy blocks the binary download. The npm registry tarball being reachable does not prove GitHub release assets are reachable.
3. Check package install script behavior for Electron 39.8.10 specifically. Use official Electron package documentation/source; do not guess a binary URL if it can be derived from the package's install script.
4. Consider switching development environment to Node.js 22.12+ LTS if Node 26 is contributing.
5. Once Electron binary is installed, verify:
   - dir node_modules\electron\dist
   - type node_modules\electron\path.txt
   - npx electron --version
6. Then run npm run electron:dev.

Do not:
- Delete the whole project.
- Run npm audit fix --force.
- Install unofficial Electron binaries.
- Share SEDRE session cookies.
- Claim the Windows build or app has been successfully tested yet.

## 6. Useful development commands

From the repository root (the folder containing package.json):

    npm install
    npm run build:electron
    npm run electron:dev
    npm run dist:win

If npm reports missing package.json, the command prompt is in the parent folder; change into the extracted AutoDiag-Browser-main folder first.

## 7. Commit history / known milestones

- Initial Electron + React + TypeScript + Vite scaffold and Windows build workflow.
- SVGZ GZIP support commit: 2cc4d26ff00fdcd047f0c775bd4798ee93d5436f
- SVGZ byte-buffer handling commit: c4f164cf48e0d7953f97c8005b8a188160569406
- package script compile fix: 42b563bb28961afe28031c0aa13e1ca315a1f061
- Remove unavailable @electron/tsconfig dependency: 3be74f5e227ef13f6952658d7082ddb851e94ba9

## 8. Working method / handoff rules

- Treat this file as a progress log, not as proof that code currently matches the description. Inspect the current repository before changing code.
- Record each meaningful code change with its commit SHA and a short test result.
- Separate verified facts, hypotheses, and unresolved questions.
- When a user reports terminal output, diagnose from the exact output and ask for only the next useful check.
- Do not claim a feature, build, or test passed unless there is evidence.
