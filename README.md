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
