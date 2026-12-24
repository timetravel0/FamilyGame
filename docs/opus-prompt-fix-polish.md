# Work order for Opus: FamilyGame fix and polish pass

You are working in `timetravel0/FamilyGame` (public, branch `master`,
starting commit `96adabf`). Read `SOLUTION.md` first, then play the game
yourself before changing anything: serve `project/` statically, open it at
390×844 with touch enabled, go title → character select → play level 1 to
game over or completion. The defects below were measured in exactly that
playtest on 24 December 2026; reproduce each one, fix the whole class, and
prove the fix by playing again. Screenshots and a green console are
evidence; a code reading is not.

The endpoint: a child opening this on an iPhone sees a finished game —
readable HUD, forgiving first level, fast first load, title screen as
beautiful as the game — ready to serve as a free public static site on
Cloudflare, like the owner's Tennis game. No new levels, characters or
mechanics in this pass: fix and polish what exists, in one batch.

## Ground rules

- **Play before and after.** Every milestone ends with a played run at
  390×844 (touch) and one desktop check. Chromium is not an iPhone:
  declare what Safari/touch hardware still has to prove, and leave the
  owner a two-minute iPhone checklist in the final report.
- **The art is the specification.** Painted backgrounds and character
  sprites are loved as they are. Compress and re-encode them; never
  redraw, restyle or replace them with generated imagery. Keep originals
  recoverable in git history.
- **Italian, warm, for children.** All player-facing text stays Italian.
  Difficulty decisions favour a child finishing level 1 over an adult
  being challenged.
- **Static-first.** The game must run from plain static files with no
  server: no `/api/*` call may 404 in the console, editor persistence
  falls back to localStorage cleanly and says so in the UI. Express/SQLite
  may remain for local development but nothing may require it.
- **Clean commits.** The repository is public: normal messages, no
  `[skip ci]`. One commit per milestone, version badge bumped and visible
  in game, report to the owner in Italian per milestone with evidence.
- **No publication by you.** Prepare the Cloudflare static deploy
  (wrangler config, build output, cache headers); creating the Worker and
  opening the public address are the owner's acts.

## Measured defects to fix (24 Dec 2026 playtest, 390×844)

1. **HUD text overlaps.** Top bar: `LIVELLO` and `STELLE 1/10` are drawn
   over each other; the Editor button covers the lives (`VITE` + hearts).
   Bottom bar: the objective (`RAGGIUNGI IL BORDO DESTR…`) collides with
   `SALTO PRONTO` and the controls hint is clipped by the touch buttons.
2. **Character select clips.** The fifth card (Famiglia) is cut off at the
   right edge; the selected character's name plate can disagree with the
   highlighted card after keyboard navigation.
3. **Title screen is flat.** Plain rectangles behind the title while the
   game itself is fully painted; keyboard-first instructions (`SPAZIO`,
   `SHIFT`, `ESC`) shown to touch players.
4. **First level kills too fast.** Running right with jumps: 7/10 stars,
   combo ×7, area 2/3, then lives exhausted and game over within seconds.
   For the target player this reads as unfair, not challenging.
5. **Heavy first load.** 8.68 MB across 127 requests before play; ~17 MB
   of PNGs in `project/` (level backgrounds 2.6–2.9 MB each, strips,
   sprite sheets), most of it not needed for the first screen.
6. **Static mode errors.** `GET /api/terrain` 404s in the console when
   served statically; the editor's persistence mode is invisible to the
   player.
7. **No version, no tests, no deploy shape.** Badge reads `v1.0` from
   June; nothing verifies the game still boots; no wrangler config, no
   cache strategy, README missing at repository root.

## Milestones

### M0 — Reproduce and baseline

Play the current build end to end at 390×844 and desktop; capture title,
select, gameplay, game over. Record load bytes/requests, time to first
playable frame, console errors, and where a blind run dies. This is the
baseline every later number is compared against. No code changes.

### M1 — HUD and layout at phone width

Fix the whole overlap class, not the three instances: top bar (level,
stars, timer, lives), bottom bar (objective, ability state, hints),
Editor button placement, ability chip (`DOPPIO SALTO`) clipping. Layout
must hold at 360, 390 and 430 px widths and in landscape, with touch
controls visible and with keyboard only. Character select: all five
cards fully visible or deliberately scrollable with a visible affordance;
name plate, stats and highlight always agree. Gate: screenshots at the
three widths, no overlapping or clipped text anywhere, played run.

### M2 — Title screen worthy of the game

Painted backdrop from the existing level art, family visible, one clear
touch-first call to action; instructions adapt to input (touch wording on
touch devices, keyboard wording otherwise). Version badge visible.
Gate: title screenshot beside gameplay screenshot — same visual language.

### M3 — A first level a child can finish

Measure before tuning: where damage comes from, lives, enemy speed and
contact rules, fall pits, timer. Then tune so a first-time child player
plausibly finishes level 1: more lives or gentler contact damage,
invulnerability window after a hit, checkpoints per area, stars that
teach jumping before enemies punish it. Keep later areas/level 2 as the
challenge. Prove it with scripted naive runs (run right, jump late,
never use ability) reaching the end of level 1, and state the numbers.
Do not make it trivial: stars and combo remain the mastery layer.

### M4 — Weight and loading

Budget: first playable frame under 2 MB transferred, whole game under
5 MB, no single asset over 500 KB without a written reason. Convert
backgrounds/strips to WebP (or AVIF where supported with fallback),
right-size sprites to displayed dimensions, lazy-load level 2 and editor
assets, preload only what the title and level 1 need, add cache headers
for the static deploy. Visual check at 390×844: no visible quality loss
against M0 screenshots. Report before/after bytes and requests.

### M5 — Static mode and editor honesty

Zero console errors served statically. Terrain/sprite persistence:
localStorage by default, server API only when it actually answers, and
the editor states which mode it is in and that edits live on this device.
Export/import of editor data as a file so work is never trapped.
Gate: static serve, play, edit, reload, edits persist, console clean.

### M6 — Deploy shape and safety net

`wrangler.jsonc` for a static Workers site named `familygame` (assets
from the built output, clean URLs, cache headers), build command that
produces exactly what ships, root `README.md` with how to play, how to
run locally and the deploy steps for the owner. A smoke check that boots
the built output headlessly, reaches gameplay and fails on console
errors — runnable locally in one command. Version bumped, badge in game
matches.

### M7 — Final gate

Full played run at 390×844: title → select each character → level 1
finished → level 2 entered → game over and restart → editor open, edit,
reload. Desktop keyboard run. Numbers table against M0: load MB,
requests, time to playable, naive-run outcome, console errors. Residuals
declared plainly, plus the owner's two-minute iPhone checklist and the
exact Cloudflare steps left for him. Report in Italian.

## Out of scope

No new levels, characters, enemies or mechanics; no multiplayer; no
accounts, chat or anything that collects children's data; no redrawn art;
no engine rewrite. If a fix seems to need one of these, stop and put it
in the report instead.
