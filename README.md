# Battle Chess 3D ♞

Every capture is a battle. A full 3D chess game — fight the bot through 8 levels
(Peasant → Dragon King) or duel a friend on the same screen, with cinematic kill
animations, sound effects, hints, undo and a kill gallery.

**Play it two ways — same game, same code:**

| | Where | How |
|---|---|---|
| 🌐 **Web site** | [chess-war-red.vercel.app](https://chess-war-red.vercel.app) | Open in any browser. On Android Chrome you can also use **⋮ → Add to Home screen** to install it like an app. |
| 📱 **Android app (APK)** | [Latest release](https://github.com/hadj99/chess-war/releases/latest) | Download `battle-chess-3d-v1.0.0.apk`, open it on your phone and tap **Install**. Works offline. |

## Run locally (web)

```bash
npm ci
npm run dev      # dev server
npm run build    # production build -> dist/ (single self-contained index.html)
```

## Build the Android APK

Requirements: Node.js 22+, JDK 17, Android SDK (or open the project in Android Studio).

```bash
npm ci
npm run android:apk   # builds web + syncs Capacitor + assembles a debug APK
# APK lands at: android/app/build/outputs/apk/debug/app-debug.apk
```

Or open the native project directly:

```bash
npm run cap:open      # opens android/ in Android Studio
```

The `android/` folder is generated with Capacitor (`npx cap add android`) and is
committed to the repo. After changing web code, run `npm run cap:sync` to copy
the fresh web build into the app before building.

### How releases work

Pushing a tag like `v1.0.0` triggers the **Android APK** GitHub Actions workflow
(`.github/workflows/android.yml`), which builds the APK and publishes it as a
GitHub Release asset. Every push also builds an APK artifact (Actions → Artifacts)
so you can grab a test build without cutting a release.

## Tech

React + Vite + Tailwind, Three.js for the 3D board/pieces/effects, chess.js for
rules, a small custom engine (Web Worker, with a main-thread fallback for WebViews
that block workers) for the bot, and Capacitor to wrap the exact same web build
as a native Android app. All sound is synthesized with WebAudio — no asset files.
