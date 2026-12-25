# Opus prompt — FamilyGame PWA, full offline

You are Opus, working autonomously on `timetravel0/FamilyGame` (public
repo, master, v1.14.0 at last check — verify HEAD and version in M0; if
reality differs, reality wins). Mission: make Famiglia in Avventura an
installable PWA that plays fully offline, following the proven SL Tennis
pattern (repo `timetravel0/Tennis`, `public/sw.js`): network-first
navigation, atomic version-coherent precache, cache-first only for
versioned/immutable files. Daniele's children play this on iPhone; the
win is: icon on the home screen, tap, play — also with no network.

## Ground truth (verify in M0)

- Static site: `project/` is the source, `tools/build.mjs` builds `dist/`,
  Cloudflare Workers serves `dist/` (`wrangler.jsonc`, name `familygame`).
- v1.13.0 already preloads all images before starting, with real progress
  and retry. `project/_headers` already marks `/assets/*` and fonts
  immutable for a year. `index.html` has theme-color and Apple web-app
  meta, but there is no manifest and no service worker.
- The terrain editor (`terrain-editor.html/js`) is a tool for Daniele,
  not part of the children's game.
- Commit messages on master must stay clean (never `[skip ci]`):
  Cloudflare Workers Builds honours it by skipping the deploy. GitHub
  Actions minutes are exhausted until 1 Jan 2027: run tests locally.

## Hard rules

1. With a network, the child always gets the version that is live now.
   The cached copy is only for when the network does not answer.
2. An update never interrupts a game in progress. New version activates
   at the menu or on next launch, with a gentle Italian notice.
3. Saves/progress in local storage survive every update and cache purge.
   Prove it with a test.
4. No accounts, no chat, no external links, no analytics. Nothing new
   that a parent would have to approve.
5. Badge/version stays visible and truthful; the service worker cache
   name carries the same version the badge shows.

## Milestones

### M0 — Audit
Verify HEAD, version, build output, total dist size and file count,
current preload behaviour played end to end at iPhone size. Measure cold
load today; this is the baseline M4 must beat or match.

### M1 — Manifest and icons
`manifest.webmanifest` (name Famiglia in Avventura, short name, Italian,
standalone, theme/background from the game palette, orientation matching
the current landscape fullscreen play) plus 180/192/512 icons derived
from existing game art — no new invented artwork, no text baked into the
icon. Apple touch icon and meta aligned. In-game, one discreet Italian
hint for parents on how to add to the home screen, shown once, dismissible,
never blocking play.

### M2 — Service worker, full offline
Build step stamps the version into `sw.js` and generates the precache
list from the real `dist/` output — never a hand-maintained list.
Precache the whole game (HTML, JS, CSS, fonts, images, audio) atomically:
page and code must declare the same version or nothing is kept (Tennis
rule). Exclude the terrain editor and its assets from precache and from
runtime caching. Navigation network-first with ~4s patience, fallback to
cached shell. Immutable assets cache-first. Old caches deleted on
activate. Registration must not delay first paint or the preload screen.

### M3 — Safe update flow
When a new version is ready: notice at the menu only ("Nuova versione
pronta" + button), reload on tap or next launch. Kill-switch: a
documented way to ship a self-unregistering `sw.js` if a bad worker ever
reaches children. `_headers` updated so `sw.js` and the manifest are
never cached stale, while immutable assets stay immutable.

### M4 — Proof
Automated offline test in the existing test style: load online, go
offline, reload, play a level start to finish (bots/touch tests still
green). Update test: serve v-next, verify notice appears at menu, saves
intact after update. Full suite (`npm run test:all`) green, quoted.
Version bump minor, badge updated, README section in Italian for parents
(install + offline + update behaviour), final report in Italian with
measured sizes: precache total MB, cold vs warm load.

## Stop points
Stop and report if precache total exceeds 50 MB, if offline play cannot
be proven by test, or if the update flow can interrupt a game. Do not
publish anything beyond the normal master merge; Daniele's iPhone test
(icon install, airplane-mode play) is the final gate and is his.
