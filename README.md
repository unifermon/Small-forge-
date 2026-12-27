# Small Forge

A cozy fantasy blacksmith game.

- `web/index.html` is the game.
- `game/` holds the newest release. The PC app checks `game/version.json` when it starts and every minute while it is open, and downloads the game if it is newer.
- `app/` is the Windows app around the game.

**Release a new version:** change `web/index.html`, run `node tools/release.mjs`, commit and push to `main`.

**Build the .exe** (only when `app/` changes): `npm install`, then `npm run exe`.

The fonts Almendra and Uncial Antiqua are used under the SIL Open Font License (see `app/fonts`).
