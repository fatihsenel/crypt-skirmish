# Crypt Skirmish — Steam Desktop Build Guide (Electron)

This repository includes an isolated Electron desktop wrapper in [`desktop/`](../desktop/) that packages **Crypt Skirmish** for **Windows, macOS, and Linux / Steam Deck** without slowing down web/itch.io CI builds (`npm ci`).

## Quick Start

1. **Install Electron & `electron-builder` (one-time, isolated in `desktop/`)**:
   ```bash
   npm run desktop:setup
   ```
2. **Build the Steam web bundle (`dist-steam/`) & launch locally**:
   ```bash
   npm run desktop:dev
   ```
3. **Create unpacked SteamPipe depot builds (`release/`)**:
   ```bash
   npm run desktop:pack
   ```
   - macOS: `release/mac-arm64/Crypt Skirmish.app` & `release/mac/Crypt Skirmish.app`
   - Windows: `release/win-unpacked/`
   - Linux / Steam Deck: `release/linux-unpacked/` (plus `AppImage` with `npm run desktop:dist`)

## What the Desktop Wrapper Provides

- **Privileged `app://crypt-skirmish/` Local Protocol** ([`desktop/main.mjs`](../desktop/main.mjs)): Serves `dist-steam/` directly from disk with full ES module, Web Audio MP3, GLB model, and persistent `localStorage` support (no `file://` CORS issues and no web Service Worker).
- **Steam Overlay & Immediate Audio**: Enables `--autoplay-policy=no-user-gesture-required` and `--in-process-gpu` on Windows (or `--steam-overlay`) for Steam Overlay (`Shift+Tab`) compatibility.
- **Persistent Window State & Display Controls** ([`desktop/windowState.mjs`](../desktop/windowState.mjs), [`src/ui/desktopShell.js`](../src/ui/desktopShell.js)): Defaults to `1280×800` (Steam Deck native), remembers window bounds, toggles fullscreen via `F11` / `Alt+Enter`, and exposes **Windowed / Borderless / Fullscreen**, resolution presets, **Saves Folder**, and **Quit to Desktop** inside **Settings** (previewable in a browser via `?desktop=1`).
- **Security**: `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, path-traversal protection on `app://`, and external links routed to the OS browser.
