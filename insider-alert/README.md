# INSIDER ALERT – The Trusted Employee

The game remains a vanilla HTML/CSS/JavaScript Canvas application. The root
`index.html` is the desktop-browser entry point; Capacitor packages a generated
copy in `www/`.

## Web and desktop

```powershell
npm install
npm run serve
```

Open `http://localhost:5173/` to play the original desktop version. WebNative's
**Start Debugging** action detects the `serve` script and starts it with its
configured host and port (8100 by default). To run the same server options
manually:

```powershell
npm run serve -- --host --port=8100
```

The Vite server is only for browser development; the native bundle is still
generated into `www/` by `npm run build`, and the root browser game remains
independent of Capacitor.

## Android

Install Android Studio, a supported Android SDK, and JDK 21 or newer. From the
project root:

```powershell
npm install
npm run sync:android
npm run open:android
```

Android Studio can run the app on an emulator or connected device. The Gradle
wrapper can also produce build artifacts:

```powershell
Set-Location android
.\gradlew.bat assembleDebug
.\gradlew.bat assembleRelease
.\gradlew.bat bundleRelease
```

The debug APK is written to
`android/app/build/outputs/apk/debug/app-debug.apk`. Release APK/AAB
distribution requires a release signing configuration and a protected
keystore; configure signing in Android Studio or local Gradle properties and
never commit signing credentials.

## iOS (macOS and Xcode required)

The iOS project is generated and synchronized, but iOS builds cannot be run on
Windows. On a Mac with Xcode installed:

```sh
npm install
npm run sync:ios
npm run open:ios
```

In Xcode, select an iPhone/iPad simulator or device, set the Apple development
team and signing options, then run the app. For distribution, use **Product >
Archive** and follow Apple's signing and App Store workflow. An IPA is not
generated on Windows.

## Capacitor assets and offline behavior

The game uses local Canvas drawing and synthesized Web Audio; it has no remote
runtime assets or online gameplay dependencies. Build the web bundle before
syncing native projects. Existing `insider-alert-save-v1` browser saves are
migrated into Capacitor Preferences on first native launch; native saves are
mirrored back to localStorage when available.

Source icon and splash artwork is in `assets/`. Regenerate the Android/iOS
icons and splash screens after changing it:

```powershell
npm run assets:generate
npm run sync:android
npm run sync:ios
```

Android and iOS are configured for landscape gameplay. Android Back closes
open panels, pauses an active game, and asks before exiting from the pause/menu
state. The game saves and pauses when the app is backgrounded and resumes
automatically if it was active before backgrounding.
