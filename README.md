# Battle Chess

Animated 3D chess with bot, same-screen, and online room-code modes.

## Run locally

```sh
npm ci
npm run dev -- --host 0.0.0.0
```

## Online play

Choose **Online → Create a room**. Share the six-character code or copy the invite link; your friend chooses **Online → Join** or opens the link. The host plays White and should keep their tab open. Rooms use public MQTT-over-WebSocket relays; no account or shared Wi-Fi is needed. The game reconnects automatically and synchronizes legal moves, with a two-player limit. Public relays are for casual play; do not send sensitive information.

## Audio

Choose from seven official BLEACH OST recordings in the main menu, in-game Options, or the Kill Gallery. Music streams through YouTube’s official embedded player; if a browser or region blocks playback, use **Player** or the official YouTube link. The selection and music mute preference are saved on the device. Combat samples are bundled locally and have separate attack, impact, and death cues for each piece; music ducks during battles.

## Verify and deploy

```sh
npm test
npm run build
```

GitHub Actions checks the current Arena branch. Vercel can deploy the static `dist/` output with the Vite preset; the site and audio do not require a server or credentials. The room relay is external.

For browser checks, install Chromium with `npx playwright install chromium`, start the dev server, and run `npm run test:browser`. `CHROMIUM_PATH` can point to an existing Chromium executable.

See [CREDITS.md](CREDITS.md) for music licensing and attribution.

## Accounts, learning and looks

- **One login for the app and the site** — create an account with a username and password; the friend list and friend code follow you to any device. Only a salted PBKDF2 digest is stored, on the same relays that carry the online games.
- **Coach (AI)** — a built-in teacher that answers questions about pieces, rules, tactics, plans and endgames, plus a ten-lesson course. Everything runs offline.
- **Dictionary** — 110+ chess terms with examples, searchable and grouped by Pieces, Rules, Tactics, Strategy, Endgame, Notation and Culture.
- **Seven worlds** — each is its own place, not a recolour: Torchlit Dungeon, Sun Temple, Astral Void, Night Forest, Sky Court, Volcano Core and Glacier Cave, each with its own scenery, light and air.
- **Eight boards and twelve piece designs** — six of the designs are new bodies (spiked, colossus, wisp, clockwork, chibi, shard). All of it lives in **Settings**, not in the game menu.
- **Real icons** — the interface uses vector icons (Lucide) instead of emoji.

## Community features

- **Friends** — share your friend code, add each other once, then see who is online and invite them to your room again and again.
- **Chat** — a room chat for the two players and anyone watching.
- **Spectating** — open a room code read-only (or tap 👀 on a friend's name) to watch their live match.
- **No draws** — on by default: no stalemate/50-move/threefold draw ends the game; play continues until checkmate, or until a side left with only its King cannot move.
- **Your own music** — paste any YouTube link in the music box and it becomes a selectable track.
- **Themes** — 6 boards, 5 worlds, 6 piece sets, switchable live from the menu or the in-game Options.

## Android app (APK)

The same build is wrapped with Capacitor and shipped as an installable APK:

- **Download:** [latest release](https://github.com/hadj99/chess-war/releases/latest) → `battle-chess-3d-v1.2.0.apk`
- On your phone, open the APK and tap **Install** (allow "Install unknown apps" for your browser/files app if asked).
- Everything — board, pieces, bot, room codes, bundled audio — is inside the APK, so it also works offline. Online rooms still need internet.
- No "PC or phone?" screen: the app always opens in the phone layout, and the website picks it automatically from the device.
- Web version: https://chess-war-red.vercel.app — on Android Chrome you can also use **⋮ → Add to home screen**.

Build it yourself (Node 22+, JDK 17/21, Android SDK or Android Studio):

```sh
npm ci
npm run android:apk   # web build + cap sync + gradle assembleDebug
# APK: android/app/build/outputs/apk/debug/app-debug.apk
```

Opening the native project: `npm run cap:open`. After changing web code, run `npm run cap:sync` before building.

### Releases

`.github/workflows/android.yml` builds the APK on every push (artifact) and, when a
`v*` tag is pushed, attaches the APK to a new GitHub Release automatically.

```sh
git tag v1.0.0 && git push origin v1.0.0
```
