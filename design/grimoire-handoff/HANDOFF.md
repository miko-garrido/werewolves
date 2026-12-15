# Werewolves grimoire: implementation handoff

Build this design in the miko-garrido/werewolves repo, on a new branch from `master`
(suggested name: `grimoire-ui`). Do not commit to `master`. Show the diff before pushing.

Design with every screen: https://claude.ai/artifact/RYQCbiZFD7Cds66hWyrLtU
(private to Cindy; the same screens are in `screens/`)

## What is in here

| Folder | Use |
|---|---|
| `scene/engine.js` | Readable three.js source for the table, book, page turns and lighting. Built with three 0.187.0 |
| `scene/grimoire.min.js` | The same file bundled, exposes `window.Grimoire` |
| `prototype/pages.html` | Markup of every page. `{{...}}`, `<sc-if>` and `<sc-for>` are the design tool's template syntax, not Jinja |
| `prototype/logic.js` | Prototype behaviour. Reuse tabs, page flow and layout. Throw away the game simulation |
| `prototype/book.css` | All styles. `{{A:name}}` means the file `name` in `art/` or `textures/` |
| `art/` | Ink drawings. Sprite sheets below |
| `textures/`, `fonts/` | Book materials, and three OFL typefaces with licences |

Bundle command: `npx esbuild engine.js --bundle --minify --format=iife --global-name=Grimoire --outfile=grimoire.min.js` (needs `three` and `esbuild`).

Sprite sheets: `portraits.webp` and `thumbs.webp` are 6 columns x 4 rows in the order of `roles.json`.
`scenes.webp` is 3 rows: night, day, trial. `emblems.webp` is 8 columns: moon, sun, skull, candle, scales, ghost, potion, paw.

## Rules

- Visual change only. Keep `app.py`, `game_engine.py` and `roles.py` behaviour as it is.
- Keep all existing Socket.IO event names and payloads in `static/lobby.js` and `static/game.js`.
- The repo has no frontend build step. Commit the bundled scene and put everything under `static/grimoire/`.
  Leave `static/pixel/` in place so the current look can be restored or compared.
- Use the strings in `static/*.json`. Never hardcode the prototype's English. Check all six languages;
  the fonts are Latin only, so Chinese needs a system fallback.
- Keep the current text sanitising (`purify.min.js`) for names, chat and log entries.

## Things the prototype does not solve

1. `/`, `/lobby` and `/game` are separate page loads. Play the opening once, then start with the book already
   open on later pages (`jumpOpen(true)`), for example with a sessionStorage flag.
2. Other players, votes, timers and results are faked in `logic.js`. Drive them from the server events:
   `game_state_sync`, `phase_change`, `accusation_update`, `lynch_vote_started`, `game_over` and the rest.
   The candle (`burn(0..1)`) must follow the server timer.
3. Ticking PG Mode, Solo win, Ghost Mode or Admin-only chat only changes the checkbox. Send the real settings events.
4. Werewolves choosing a victim together, and the server's extra choices per role, need the real data in `game.js`.
5. Only the admin may see admin controls. The prototype always shows them.
6. Without WebGL the pages must still work flat. The prototype's `flat` state does this. Keep it.
7. Respect `prefers-reduced-motion` (pass `reduce: true`) and test on a mid-range phone and in the `android/` app.

## Suggested order

1. Static files, fonts, styles and the scene on the sign-in page.
2. Lobby, Characters and House rules, wired to `lobby.js`.
3. Night, Accusation, Lynch Vote, Game Log and Game Over, wired to `game.js`.
4. Pass-and-Play, then languages, phones and the flat fallback.

Finish each step with a real game in several browser tabs (minimum 4 players) before starting the next.
