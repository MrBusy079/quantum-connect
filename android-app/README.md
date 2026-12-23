# Quantum Connect — Android Companion App (Kotlin / Jetpack Compose)

Companion Android app styled in the **Quantum Connect** dark obsidian Hello UI theme.

## Included Native Android Capabilities
- **Notification Listener Service (`QuantumNotificationListener`)**: Captures live Android notifications once granted Notification Access.
- **Android Share Sheet Receiver (`QuantumShareReceiverActivity`)**: Select **Share to Quantum Connect** from any Android app to drop links and text straight into Share Hub.
- **WebRTC Camera & Screen Permissions (`MainActivity`)**: Grants Camera & Microphone permissions cleanly to the live Quantum Connect Hub so Phone Webcam Mode and Screen Mirroring work smoothly.

## Build & Install

1. Open `android-app/` in **Android Studio**, or update `QUANTUM_HUB_URL` in `app/build.gradle.kts` to your live Quantum Connect URL.
2. Build and install via ADB:
   ```bash
   cd android-app
   ./gradlew assembleDebug
   adb install app/build/outputs/apk/debug/app-debug.apk
   ```
3. Open **Quantum Connect** on your phone, tap **Notif Sync** to enable Notification Access, and sign in with your Google account.
