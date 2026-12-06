# Pixel Fantasy Art Contract

Workers may READ this file and `tokens.css`. Do NOT edit either.

## Theme

Funny fantasy pixel art for a Werewolves party game. Comedy lives in drawings and frames: moon with a face, winking skull, crooked tavern panels, goofy 32×32 portraits. Visual-only restyle — no game logic changes.

## Hard rules

- Integer SVG coordinates only
- `shape-rendering="crispEdges"` on root `<svg>`
- CSS: `image-rendering: pixelated`, hard 4px stepped frames
- NO border-radius, blur, or smooth gradients
- Only palette colors from `tokens.css`
- Portraits & icons: viewBox `0 0 32 32`
- Scenes: tileable patterns, viewBox `0 0 64 64` (or larger multiples of 4)
- Titles ≥ 16px, body ≥ 12px, tap targets ≥ 44px

## Classes (use these exact names)

- `px-frame` — stepped wood/parchment panel
- `px-btn` — default pixel button
- `px-btn-danger` — destructive / force / kill
- `px-btn-yes` — approve / yes vote
- `px-btn-no` — cancel / no vote
- `px-input` — pixel text/number input
- `px-sprite` — 32×32 role/icon image (`width/height: 32px; image-rendering: pixelated`)
- `px-scene-night` — night sky background
- `px-scene-day` — day meadow background

## Role portrait URLs

Path: `/static/pixel/roles/{name_key}.svg`

Exact `name_key` filenames (24 roles — do NOT create Magic_User):

1. Villager.svg
2. Werewolf.svg
3. Seer.svg
4. Alpha_Werewolf.svg
5. Bodyguard.svg
6. Cupid.svg
7. Demented_Villager.svg
8. Fool.svg
9. Honeypot.svg
10. Hunter.svg
11. Backlash_Werewolf.svg
12. Lawyer.svg
13. Martyr.svg
14. Mayor.svg
15. Monster.svg
16. Prostitute.svg
17. Random_Seer.svg
18. Revealer.svg
19. Serial_Killer.svg
20. Sorcerer.svg
21. Tough_Villager.svg
22. Tough_Werewolf.svg
23. Wild_Child.svg
24. Witch.svg

## Scenes (`static/pixel/scenes/`)

- night-sky.svg
- day-meadow.svg
- wood.svg
- parchment.svg

## Icons (`static/pixel/icons/`)

- moon.svg (face, funny)
- sun.svg
- skull.svg (winking)
- scales.svg
- paw.svg
- ghost.svg
- crown.svg
- potion.svg

## Font

- `static/pixel/fonts/pixel.woff2` — local OFL pixel font (no CDN)
- `static/pixel/type.css` — `@font-face` only, family name `PixelFantasy`

## File ownership map (ONE file per agent — touch ONLY your file)

### Role SVGs (24)
- static/pixel/roles/Villager.svg
- static/pixel/roles/Werewolf.svg
- static/pixel/roles/Seer.svg
- static/pixel/roles/Alpha_Werewolf.svg
- static/pixel/roles/Bodyguard.svg
- static/pixel/roles/Cupid.svg
- static/pixel/roles/Demented_Villager.svg
- static/pixel/roles/Fool.svg
- static/pixel/roles/Honeypot.svg
- static/pixel/roles/Hunter.svg
- static/pixel/roles/Backlash_Werewolf.svg
- static/pixel/roles/Lawyer.svg
- static/pixel/roles/Martyr.svg
- static/pixel/roles/Mayor.svg
- static/pixel/roles/Monster.svg
- static/pixel/roles/Prostitute.svg
- static/pixel/roles/Random_Seer.svg
- static/pixel/roles/Revealer.svg
- static/pixel/roles/Serial_Killer.svg
- static/pixel/roles/Sorcerer.svg
- static/pixel/roles/Tough_Villager.svg
- static/pixel/roles/Tough_Werewolf.svg
- static/pixel/roles/Wild_Child.svg
- static/pixel/roles/Witch.svg

### Scenes (4)
- static/pixel/scenes/night-sky.svg
- static/pixel/scenes/day-meadow.svg
- static/pixel/scenes/wood.svg
- static/pixel/scenes/parchment.svg

### Icons (8)
- static/pixel/icons/moon.svg
- static/pixel/icons/sun.svg
- static/pixel/icons/skull.svg
- static/pixel/icons/scales.svg
- static/pixel/icons/paw.svg
- static/pixel/icons/ghost.svg
- static/pixel/icons/crown.svg
- static/pixel/icons/potion.svg

### Font (1 agent owns BOTH)
- static/pixel/fonts/pixel.woff2
- static/pixel/type.css

### Existing UI (8) — apply contract classes, do NOT invent a second palette
- templates/index.html
- templates/join_qr.html
- templates/lobby.html
- static/lobby.css
- static/lobby.js
- templates/game.html
- static/game.css
- static/game.js

## Forbidden

- Do not edit ART.md, tokens.css, app.py, roles.py, game_engine.py, or any `static/*.json`
- Do not change element ids, socket events, data-i18n keys, form names, or game behavior
- Do not use CDN fonts or remote image URLs
