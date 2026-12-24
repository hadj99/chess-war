# Battle Chess

Animated 3D chess with bot, same-screen, and online room-code modes.

## Run locally

```sh
npm ci
npm run dev -- --host 0.0.0.0
```

## Online play

Choose **Online → Create a room**. Share the six-character code or copy the invite link; your friend chooses **Online → Join** or opens the link. The host plays White and should keep their tab open. Rooms use public MQTT-over-WebSocket relays; no account or shared Wi-Fi is needed. The game reconnects automatically and synchronizes legal moves, with a two-player limit. Public relays are for casual play; do not send sensitive information.

## Verify and deploy

```sh
npm test
npm run build
```

GitHub Actions deploys the current Arena branch to GitHub Pages. The workflow enables Pages if necessary and publishes `dist/`. The site and audio are static; the room relay is external and does not require a server or credentials.

For browser checks, install Chromium with `npx playwright install chromium`, start the dev server, and run `npm run test:browser`. `CHROMIUM_PATH` can point to an existing Chromium executable.

See [CREDITS.md](CREDITS.md) for music licensing and attribution.
