# Quantum Connect — Local PC Companion Bridge

Runs locally on **Windows, macOS, or Linux** to connect your computer's native OS features directly into your **Quantum Connect** web app.

## Features
- **Two-Way OS Clipboard Sync**: Automatically syncs `Ctrl+C` / `Cmd+C` between your desktop and Quantum Connect Smart Clipboard.
- **Native Android Phone Mirroring & App Streaming**: Uses `adb` + `scrcpy` (no root required) to mirror any Android phone or stream individual apps into resizable desktop windows.
- **Real Local Folder Sharing**: Browse your chosen PC folder directly from Quantum Connect's File Station (`PC Local` tab).
- **Cross Control Input Relay & Lock PC**: Forward typed text to your ADB-connected Android phone or lock your workstation remotely.

## Quick Start

```bash
cd pc-bridge
npm install
npm start
```

Optional environment variables:
- `QC_BRIDGE_PORT=52021` — WebSocket port (default `52021`)
- `QC_SHARED_DIR=/path/to/folder` — Folder shared with File Station (default your home directory)

## Optional: Wireless Android Setup (No USB Cable Needed)
1. Enable **USB Debugging** on your Android phone and plug it in once.
2. Run:
   ```bash
   adb tcpip 5555
   adb connect <YOUR_PHONE_WIFI_IP>:5555
   ```
3. Unplug the USB cable — Quantum Connect will now detect your phone wirelessly over Wi-Fi for **App Streaming** and **Phone Mirror**!
