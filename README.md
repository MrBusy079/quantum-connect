# Quantum Connect

**Quantum Connect** is your personal, open-source multi-device ecosystem rebuilt from the ground up in the style and layout of **Motorola Smart Connect / Hello UI**.

**Live Web Hub (PWA):** https://quantum-connect-744513474436.us-east1.run.app  
**Downloads (Windows, macOS, Linux, Android APK):** [Latest GitHub Releases](https://github.com/MrBusy079/quantum-connect/releases/latest)

---

## Features
- **Hello UI Theme Engine**: Obsidian Dark & Daylight Light themes + 6 Hello UI accent palettes (Quantum Indigo, Cobalt Blue, Magenta Pulse, Emerald Mint, Amber Sunset, Monochrome Slate).
- **Customizable Home Dashboard**: Glowing active-device hero card, battery/connection telemetry, Instant Hotspot & Lock PC controls, paired device switcher, and customizable experience tiles.
- **QR Code & 6-Digit PIN Pairing**: Scan from your phone or pair manually across Windows, macOS, Linux, Android, iOS, Tablets, and TVs.
- **Mobile Desktop Mode**: Fullscreen floating multi-window desktop workspace (Notes, File Station, Gallery, Calculator, Quantum Shell, Wallpaper Switcher, Start Launcher, Taskbar).
- **App Streaming**: Launch phone apps in resizable windows with native `scrcpy` pop-out support via the embedded Desktop Bridge.
- **Phone Mirror**: Live peer-to-peer WebRTC screen mirroring with Back/Home/Recents controls, rotate, volume, screenshot-to-File-Station, and native ADB/`scrcpy` mirroring.
- **Webcam Mode**: Stream your phone camera over WebRTC (720p/1080p/4K), lens flip, mirror, Subject Auto-Tracking framing, soft-focus blur, audio mute, and snapshots.
- **Cross Control**: Visual screen-edge arrangement editor (Left/Right/Top/Bottom), Shared Mouse & Keyboard / Extend Display / Duplicate Display modes, live cursor glide pad, and keyboard relay.
- **Share Hub**: Drag-and-drop cross-device tray for files, images, links, and text with instant real-time sync.
- **Smart Clipboard**: Two-way live synced clipboard history integrated directly with native OS clipboard on Desktop.
- **Files (File Station)**: Categorized cloud files (`Recents`, `Images`, `Videos`, `Documents`, `Downloads`) plus real local PC folder browsing (`PC Local`).
- **Notifications & Quick Reply**: Live mirrored notifications with per-app mute and inline replies.
- **TV & External Display Mode**: Big-button launcher for Mobile Desktop, TV & Cinema, Video Chat, Game Mode, and Mirror Display.
- **Quantum AI Search**: Natural-language search and device commands across files, Share Hub, clipboard, and apps.

---

## Repository Structure

| Folder | Description |
| --- | --- |
| `src/` & `server.js` | **Web App (PWA)** — React, Tailwind CSS, WebRTC peer-to-peer streaming, Firebase Auth & Firestore real-time sync |
| `desktop-app/` | **Native Desktop App (Electron)** — Windows (`.exe`), macOS (`.dmg`), Linux (`.AppImage` / `.deb`) with **embedded PC Companion Bridge** & System Tray |
| `android-app/` | **Android Companion App (Kotlin / Jetpack Compose)** — Installable `.apk` with `NotificationListenerService`, Share Sheet receiver, and WebRTC Hub |
| `pc-bridge/` | **Standalone CLI PC Bridge** — Lightweight Node.js bridge if you prefer running the Web App in your browser without the Electron Desktop App |
| `firestore.rules` | Least-privilege single-owner Firestore security rules (independently audited) |

---

## Building From Source

### Web App
```bash
npm install
npm run build
npm start
```

### Desktop App (Windows / macOS / Linux)
```bash
cd desktop-app
npm install
npm start          # Launch locally
npm run dist:win   # Build Windows .exe installer & portable
npm run dist:mac   # Build macOS .dmg
npm run dist:linux # Build Linux .AppImage & .deb
```

### Android APK
```bash
cd android-app
./gradlew assembleDebug
adb install app/build/outputs/apk/debug/app-debug.apk
```
