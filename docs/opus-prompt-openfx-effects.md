# Opus prompt — FamilyGame effects pass with OpenFX

Repo: `timetravel0/FamilyGame`, branch `master`. Work autonomously to the
endpoint below. Stop only at the named stop points, which belong to Daniele.

## Why

On 26 Dec 2026 Daniele shared a reel about OpenFX
(https://github.com/selimagirel/openfx, live editor
https://openfx-vercel.vercel.app/) and asked whether it can improve
FamilyGame. OpenFX is a browser editor generating pixel-art game effects,
weapon animations and interface screens: 133 presets in 7 collections at
audit time, exporting PNG sprite sheets + JSON placement data, individual
frames, and layered PNGs with a layout manifest. No install, no account.

Endpoint: Famiglia in Avventura gains a coherent, joyful effects layer —
star pickup, jump/landing dust, dash trail, one ability effect per hero,
enemy-defeat poof, checkpoint and level-complete celebration, HUD feedback
— produced with OpenFX presets re-paletted to the game's own colours,
integrated through one small sprite-sheet player, measured for size and
frame cost, and proven by playing. Same game, same heroes, same levels:
this pass adds feedback and delight, not mechanics.

## Ground truth (verify first, other agents merge)

- Live at v1.15.0 public (26 Dec 2026 audit), PWA offline, portrait and
  landscape, four generic heroes (Papà/Mamma/Bimbo/Teen) with abilities,
  stars, enemies, touch, two levels, integrated editor.
- Backgrounds were judged not good by Daniele; `docs/opus-prompt-backgrounds.md`
  exists. Check whether it was executed before touching anything visual,
  and do not redo or regress it. Effects must sit on the current
  backgrounds, whatever state they are in, and the report must say which.
- OpenFX licence: MIT covers the original code; effects and interface
  routines are rendered locally in the browser. The preview character
  artwork (Onyx) is NOT granted for reuse, and the Armory icons are adapted
  from generated artwork. Therefore: use only effects you generate and
  re-palette yourself in the editor, never the Onyx character, never
  Armory weapon icons. Record provenance per asset in `docs/references.md`
  (preset name, palette changes, export date, OpenFX commit/version if
  shown) and credit OpenFX + MIT in the repo. No weapons or guns: this is
  a family game for children — celebration, magic and motion effects only.

## The style risk, decided up front

FamilyGame art is painted; OpenFX presets are pixel art. Dropped in raw,
they will clash. The pass therefore starts with a style proof, not a batch:

- M0 audit: play the current build, inventory every existing effect and
  feedback moment (pickup, jump, hurt, defeat, checkpoint, win, HUD), with
  screenshots at iPhone portrait and landscape sizes. Measure first-load
  bytes, precache size and frame time as the baseline.
- M1 style proof: generate exactly three candidate effects in OpenFX
  (star pickup, landing dust, one hero ability), re-palette each to the
  game's Purple Arcade colours, export sprite sheet + JSON, integrate
  behind the player from M2 in miniature, and screenshot them in-game at
  real size. Judge honestly: if pixel edges fight the painted art, soften
  by exporting larger and drawing with smoothing, reducing contrast, or
  choosing glow/particle presets over hard-edged ones — and say which
  route won and why, with the screenshots as evidence. Only then batch.
  If no route coheres, stop and report that with evidence instead of
  shipping a clash; Daniele decides.

## Milestones

- M2 Sprite-sheet player: one small module reading OpenFX JSON (frame
  rects, anchor, timing), play/loop/stop, flip with facing, scale to game
  units, no per-effect bespoke code. Unit-test the timing/anchor maths.
- M3 Core feedback set: star pickup burst, jump dust, landing squash-dust,
  dash/speed trail, hurt flash feedback that stays gentle for a child,
  enemy-defeat poof, checkpoint activation, level-complete confetti.
  Each effect: preset + palette recorded, sheet + JSON in the repo,
  triggered from the existing game events, never changing difficulty,
  physics or scoring.
- M4 Hero ability effects: one signature effect per hero, coloured to the
  hero, fired on ability use, readable at phone size without covering the
  hero. Names in Italian in any visible text; heroes stay generic.
- M5 HUD and screens, only where it coheres: star counter pop, heart/life
  feedback, button press feedback; nine-slice panels or a menu screen
  from OpenFX Screens/Panels only if the M1 style proof says panels match
  the painted look — otherwise skip and declare it.
- M6 Budget and PWA: total added asset weight declared, sprite sheets
  packed and compressed, precache updated so offline play keeps every
  effect, first playable frame not regressed beyond a stated budget,
  frame time measured before/after on the same scenes. Reduced-motion
  respect: effects never flash full-screen; keep amplitudes child-safe.
- M7 Played gate: play both levels end to end portrait and landscape,
  every effect seen in context, before/after screenshots of the same
  moments, version bump with visible badge, clean commit messages (never
  `[skip ci]` — Cloudflare Workers Builds honours it and skips the
  deploy), Italian report with a 2-minute iPhone checklist and named
  residuals. A merge is not live until Daniele sees the new badge.

## Hard rules

- No new levels, mechanics, enemies or difficulty changes. No weapons.
- No family names or private details anywhere visible; heroes stay
  Papà/Mamma/Bimbo/Teen.
- Existing art and backgrounds untouchable except compression; effects
  layer on top.
- Every exported asset has a provenance line; nothing from OpenFX enters
  the repo unrecorded, and no Onyx/Armory artwork at all.
- Declare what Chromium cannot prove: iPhone touch, Safari rendering and
  real frame rate are Daniele's test, with the badge named.
