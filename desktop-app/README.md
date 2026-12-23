# Quantum Connect — Desktop App (Windows, macOS, Linux)

Native **Electron** desktop wrapper for **Quantum Connect** with the **Local PC Companion Bridge** built directly into the main process — no separate terminal or CLI scripts needed.

## Features
- Native desktop window & **System Tray** icon (minimizes cleanly to tray just like Motorola Smart Connect).
- **Embedded PC Companion Bridge** automatically starts on `ws://127.0.0.1:52021` with native Electron OS clipboard sync, local folder sharing, ADB/`scrcpy` Phone Mirror & App Streaming, Cross Control input relay, and Lock PC.
- Auto-connects to the live Quantum Connect web hub with Google Sign-In popup support and camera/mic/screen permissions enabled.

## Build Installers

```bash
cd desktop-app
npm install
npm start          # Launch locally
npm run dist:win   # Windows Setup .exe & Portable .exe
npm run dist:mac   # macOS .dmg & .zip
npm run dist:linux # Linux .AppImage & .deb
```
