# Manager-driven UI theme (hotel owner customises the client look) — design

**Date:** 2026-12-18
**Repos:** `octane` (client, the new part) + `all-in-1-manager` (the editor UI)
**Status:** draft for approval — no code written

## Problem

A hotel owner can already change *what* the client does (204 keys in `config/hotel.jsonc`, 3 `ui.*`
switches) but not *how it looks*. The look is compiled CSS: changing the window blue means editing
`src/css/habbo/HabboTheme.css` and rebuilding the client. An owner on a managed server has no way to
do that, and a fork per hotel is the thing the manager exists to avoid.

Goal: the owner picks colours (and a few sizes) in the All-in-1 Manager, presses Apply, and players
see the new look **at their next reload, with no client rebuild**.

## What already exists (do not rebuild it)

**Manager — the whole transport is done.** `source/crates/remote/src/client_config.rs` (941 lines) +
`source/crates/app/src/views/client_config.rs` (1037 lines):

- `list` / `load` / `save` over SSH against `<octane>/public/configuration`;
- a save writes **both** `public/configuration` (what the next build copies) and `dist/configuration`
  (what the hotel serves, `Cache-Control: no-store`) — this is why no rebuild is needed;
- sha256 check that the file did not change on the server since it was loaded, and a `.bak-<time>`;
- `jsonc_layout` / `comments` / `write_with_comments` keep a JSONC file's comments across a save;
- `add_from_example` merges keys a hotel's file lacks from the shipped `.example`;
- the view already renders a config file **as a form** (sections, switches, numbers, text, groups,
  search) with the file's own comments as notes (`struct Notes`, `fn hint`).

**Client — the token layer is already two-tier and already mostly used.**

| | |
|---|---|
| `var(--…)` uses in `src/css` | 11 801 |
| hex colours written inline | 4 468 |
| declared custom properties | 719 |

`:root` blocks that matter: `src/css/habbo/HabboTheme.css` (51 — the palette),
`src/css/habbo/HabboSkin.css` (118 — nine-slice button images),
`src/css/handheld/HandheldTokens.css` (77 — phone), `src/css/octanecard/OctaneCardView.css` (12 — window chrome).

The chrome layer derives from the palette, e.g.
`--octane-card-header: var(--habbo-blue, #418db0)`. Custom properties resolve at use time, so
overriding `--habbo-blue` **inline on `:root`** wins over the stylesheet and propagates through
`--octane-card-*` into every rule that uses them. No per-rule change needed for the tokens that already chain.

**Client — the config→DOM bridge has three precedents.**
`ui.handheld.glass.blur` → `data-handheld-glass` on `<html>` (`src/api/handheld/handheldWatcher.ts`),
`src/api/user/profileAccentTheme.ts` writes a custom property on `:root`, `App.tsx` writes
`--octane-app-width/height`.

**AIR native text follows the palette for free.** `NativeLabel` takes its colour from the computed
style (`CssNativeText.tsx` parses `getComputedStyle(host).color`), so canvas-drawn labels re-colour
with the CSS. No extra work.

## Scope (decided)

- **Hotel-wide**, not per player. One theme per hotel, served from its configuration.
- **A fixed allowlist of tokens**, not free CSS. Arbitrary CSS text from a served file is an
  injection surface and unmaintainable; rejected.
- **Colours and a few sizes** in phase 1-2. Re-coloured button bitmaps in phase 3.
- Room/avatar rendering (PixiJS) is out of scope — it is not CSS.

## Approach

### 1. Keys: the registry, not a hand-written file

`configuration-keys.json` is the single list of config keys; `yarn config:examples` generates from it
both `public/configuration/config.example/*.jsonc` and `src/api/configuration/configurationDefaults.json`
(registered at boot by `GetConfiguration().registerDefaults`). So:

- add a `theme` category to `configuration-keys.json`;
- add a fifth entry to `CONFIG_FILES` in `scripts/config-registry.mjs`:
  `{ name: 'theme', about: 'The look: window colours, text, buttons, sizes.', categories: ['theme'] }`
  → the file becomes `config/theme.jsonc` and `config.example.jsonc` lists it;
- run `yarn config:examples`.

Two things fall out of this for free: every key gets a stock default (a hotel that never sets a theme
key keeps today's look exactly), and **the manager's existing form editor renders the new file with
its comments as hints before any manager work is done at all**.

### 2. Key names and the token map

`ui.theme.<group>.<name>`, one key per exposed token. The map lives in **one** client file,
`src/api/theme/themeTokens.ts`, as a frozen record `key → { property, kind }`:

| Group | Keys (→ property) |
|---|---|
| `window` | `frame` → `--habbo-blue`, `frame.light`, `frame.highlight`, `frame.dark`, `header` → `--habbo-blue-header`, `header.border`, `border` → `--habbo-frame-border` |
| `surface` | `base` → `--habbo-surface`, `warm`, `panel`, `grid`, `grid.active` |
| `tab` | `base` → `--habbo-tab`, `active` |
| `text` | `base` → `--habbo-text`, `muted` |
| `accent` | `select`, `select.outer`, `close`, `close.hover`, `toolbar`, `success`, `danger`, `bc`, `bc.outer` |
| `button` | `buy.top`, `buy.mid`, `buy.bottom`, `buy.border`, `buy.text` |
| `purse` | `credit`, `diamond`, `ducket`, `hc`, `hc.dark`, `hc.text`, `help`, `logout`, `settings` |
| `card` | `frame` → `--octane-card-frame`, `focus`, `radius`, `shadow` |
| `size` | `frame.side`, `frame.header`, `tab.height`, `purse.width`, `purse.height` |

`card.*` is listed separately on purpose: `--octane-card-frame: #376275` is a literal, not a
`var(--habbo-…)`, so it does not follow the palette and needs its own key.

### 3. The bridge, and where it runs

New `src/api/theme/applyTheme.ts`, pure apart from one DOM write:

```ts
export const applyTheme = (read: (key: string) => unknown, root: HTMLElement): ThemeReport
```

For each entry of the map it reads the key, validates by `kind`, and on success calls
`root.style.setProperty(property, value)`. A value that fails validation is **skipped** (the
stylesheet value stands) and collected in the report; the caller logs the report once through
`OctaneLogger`. It never removes a property and never writes anything the map does not name.

Called from **`src/bootstrap.ts`**, right after `await configLoad` and before
`appModule.then(({ mountApp }) => mountApp())`. That is the only place where the configuration is
loaded and React has not painted yet — no flash of the stock palette.

### 4. Validation (the part that must not be sloppy)

The configuration is a file served by the hotel; treat its values as untrusted text.

| kind | accepted | rejected |
|---|---|---|
| `color` | `#rgb`, `#rrggbb`, `#rrggbbaa`, `rgb()/rgba()` with numeric args only | everything else, incl. named colours and any function |
| `length` | `^\d+(\.\d+)?(px\|rem\|em\|%)$`, capped per token | negative, unitless, `calc()` |
| `shadow` | `<x> <y> <blur> rgba(n,n,n,a)` only, offsets ≤ 32px | any other grammar |
| `image` (phase 3) | relative path, `^[\w./-]+\.(png\|gif)$`, no `..`, no scheme — resolved against the hotel's own asset base | any absolute URL, `data:`, `url()` text |

A custom property cannot execute script, but a value that reaches `border-image-source` makes the
browser fetch whatever address it names, so `image` never takes free text. There is no `ui.theme.css`
key and there will not be one.

### 5. Bitmap buttons (phase 3, and it is mechanical)

`HabboSkin.css` holds 118 image tokens, and its own comment records the rule AIR uses for style 5/6:
*the grey shiny skin multiplied per channel by the element colour (channel × tint / 255)* — the
repo already ships ~20 pre-generated tint sets made that way.

So a custom button colour does not need an artist: the manager can generate the slice set itself.
`image = 0.25` with the `png` feature is **already** a dependency of the manager workspace. Phase 3 =
apply the transform to the grey slices, upload the set under the hotel's assets, point the
`--habbo-skin-*` tokens at it. Until then a custom palette keeps the stock grey/blue buttons, which
looks deliberate rather than broken.

### 6. What a palette cannot reach, and the order to fix it

~27% of the colours are inline hex. The first screens a player sees come first:

| File | inline hex | priority |
|---|---|---|
| `catalog/CatalogView.css` | 434 | 1 |
| `login/LoginView.css` | 130 | 1 |
| `hotelview/HotelView.css` | 90 | 1 |
| `navigator/NavigatorView.css` | 76 | 1 |
| `chat/Chats.css` | 81 | 2 |
| `friends/FriendsView.css` | 192 | 2 |
| `room/RoomWidgets.css` | 82 | 2 |
| `user-profile/UserProfileView.css` | 110 | 3 |
| `WiredView.css`, `game-center/`, `emustats/`, `floorplan-editor/` | 167 / 174 / 74 / 66 | 4 (staff + secondary) |

Tokenising is a mechanical, behaviour-free edit (replace a hex with `var(--token, #hex)`), done per
file as its own small PR, not as part of this one.

## Manager side

New view `source/crates/app/src/views/ui_theme.rs`, registered in `views/mod.rs` with its sidebar
entry and i18n strings in `i18n.rs` (all nine languages).

- **No new remote module and no new SSH script**, therefore **no new golden file**: it calls
  `remote::client_config::{list, load, save, write_with_comments, jsonc_layout, add_from_example}`.
  If a later phase needs its own script, that phase adds its golden file.
- Left: the groups above. Right: one row per key — `color_edit_button_srgba` plus a hex field,
  numbers for `size.*`, each row showing the stock value and a reset.
- A **preview** panel drawn in egui: a mock hotel window (header, tabs, surface, a buy button, the
  purse) painted from the chosen values. The manager already draws its own hotel scene, so this is
  in house style and needs no client round-trip.
- A **contrast check** on text-vs-surface and header-vs-header-text (WCAG ratio), shown as a warning,
  not a block — it is the owner's hotel.
- **Presets**: "Habbo classic" is the stock registry values; the owner's own saved themes and
  export/import of a `theme.jsonc` through `rfd`.
- Apply = write `config/theme.jsonc` through the existing save path (public + dist + backup).

### Migration of a hotel that already runs

- Layered layout (has `config.jsonc`): `config/theme.jsonc` is new, so `config.files` must gain it.
  The view reads `config.jsonc`, appends the entry when missing, and saves it through the same path.
- Legacy layout (`renderer-config.json` + `ui-config.json`, no `config.jsonc`): there is no
  `config.files`; the view writes the theme keys into `ui-config.json` instead. The client needs no
  branch for this — `GetConfigurationValue` reads the merged store either way.

## Testing

- `src/api/theme/applyTheme.test.ts` — each validator accepts/rejects per the table; a rejected value
  leaves the property unset and lands in the report; a full palette sets exactly the mapped
  properties and nothing else.
- `src/api/theme/themeTokens.test.ts` — **drift guard**, in the shape of
  `src/css/handheld/HandheldTokens.test.ts`: every property the map names is actually declared in a
  `:root` block under `src/css/`. Without this the map silently rots when CSS is renamed.
- `yarn config:examples` regenerates with no diff beyond the new file; `yarn verify:jsonc` passes.
- CI gates (`.github/workflows/ci.yml`): `yarn knip`, `yarn lint:hooks`, `yarn test --run`,
  `yarn typecheck`, `yarn build`. **`knip` matters here**: `themeTokens.ts` and `applyTheme.ts` must be
  reachable from a real import (the `bootstrap.ts` call) or the build fails as dead code.
- Manager: unit tests on key→token mapping and hex round-trip; `cargo clippy`; the existing
  `client_config` golden files must be unchanged.
- Runtime: the client cannot be driven headless (PixiJS/WebGL + SSO), so the visual check is
  Claude-in-Chrome against the real `localhost:5173` session, per `CLAUDE.md`.

## Phases

| Phase | Repo | Deliverable |
|---|---|---|
| 1 | octane | `theme` category + `config/theme.jsonc` + `themeTokens.ts` + `applyTheme.ts` + bootstrap call + tests. Owner can theme by editing the file **or through the manager's existing config form**. |
| 2 | all-in-1-manager | `ui_theme.rs`: pickers, preview, contrast check, presets, `config.files` migration. |
| 3 | both | Tint pipeline for `--habbo-skin-*`; tokenise the priority-1 CSS files. |

Phase 1 is self-contained and ships value on its own; phase 2 is what makes it pleasant.

## Risks

1. **Unthemed flash** — avoided by applying in `bootstrap.ts` before `mountApp()`. If the bridge ever
   moves into React, the flash comes back.
2. **Unreadable themes** — the preview and the contrast warning, not a restriction.
3. **Map drift** against the CSS — the drift-guard test above.
4. **Partial reach** — ~27% inline hex; phase 3, priority order above. Say so in the manager's UI
   rather than letting an owner think the theme is broken.
5. **`url()` as an exfil vector** — no free-text image values, ever.

## Branch

`claude/festive-feynman-3ya2tc` in both repos.
