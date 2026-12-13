# AutoDiag Browser

A Windows desktop browser focused on legacy automotive service applications and technical diagrams, initially targeting Peugeot/Citroën SEDRE.

## Goals

- Open service applications hosted on localhost or a trusted local network.
- Provide a dedicated SVG schematic viewer with zoom, fit, rotation and file loading.
- Add compatibility tooling for legacy web applications in isolated, testable modules.
- Keep browser navigation and diagram viewing as separate features.

## Stack

Electron, React, TypeScript, Vite and electron-builder.

## Development

Requirements: Node.js 20.19+ or 22.12+ and npm.

```bash
npm install
npm run electron:dev
```

Build the application and Windows installer:

```bash
npm run dist:win
```

## Current status: 0.1.0

Initial application shell and standalone SVG viewer. The first demo schematic is synthetic test content, not Peugeot service documentation.

SEDRE compatibility must be validated against the actual installed version, its local server, browser scripts and SVG assets before claiming support.

## Development handoff

See [DEVELOPMENT_LOG.md](DEVELOPMENT_LOG.md) for the current project status, implementation history, verified tests, known issues, next steps and handoff notes. Update this file as development progresses so work can continue in a new chat.

## Security

Remote/local page content is kept in an isolated iframe in the renderer. Electron Node integration remains disabled. The application does not globally disable Chromium web security or silently bypass origin restrictions. Only use trusted local service applications and networks.
