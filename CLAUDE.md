# Claude Code — project memory for Octane

This file is read automatically by Claude Code at session start. It captures
the conventions and current state of this branch so a new session can hit
the ground running.

## TL;DR

This client carries a long-running React 19.2 modernization: React 19
idioms + supporting infrastructure (TanStack Query, Zustand, Vitest,
React Compiler, error boundaries), god-hook splits, and logic-bug audits.

**Working base is now `main`** (tracking `duckietm/Octane`). The earlier
`feat/react19-modernization` long-running branch was superseded — feature
work now ships as small focused PRs against `duckietm:Dev`, staged through
Dev then merged to main. (`feat/react19-modernization` still exists on the
fork as backup; do not force-push it.)

**Navigator modernization landed** (merged to main 2026-05-28, PRs
#168/#169/#170): the 492-line `useNavigator` god-hook was split into
`useNavigatorStore` + `useNavigatorData`/`useNavigatorUiState`/
`useNavigatorSearch` filters (wired-tools layout), door lifecycle extracted
to `src/hooks/rooms/widgets/useDoorState.ts`, 9 UI flags moved to a Zustand
`navigatorUiStore`, search migrated to a query hook, and 5 sub-views wrapped
in `WidgetErrorBoundary`. **Caveat**: duckietm patched `useNavigatorSearch`
post-merge (`05d71dd1`) — see the `useOctaneQuery` fragility note below.

When syncing upstream, expect conflicts in `App.tsx` / `bootstrap.ts` /
`LoginView.tsx` on React 19 imports — always keep the modernized version.

Local-dev game assets are served by a small Vite plugin (`sirv` middleware
mounted on `/nitro-assets` and `/swf`, reading from
`E:\Users\simol\Desktop\DEV\Nitro-Files`) — NOT by symlinking inside
`public/`. The symlink path triggers chokidar on ~177k files and the dev
server hangs for minutes on Windows. See `vite.config.mjs` and the
`.gitignore` note.

Detailed status, decisions, and next steps live in **`docs/ARCHITECTURE.md`** —
read that before starting anything non-trivial.

## Commands

| Goal | Command |
|---|---|
| Dev server | `yarn start` |
| Production build | `yarn build` |
| Serve production build | `yarn preview` (defaults to http://localhost:4173) |
| Bundle treemap | `yarn build:analyze` → `bundle-stats/bundle.html` (gitignored) |
| Initial bundle size | `yarn size` after a build (`--check` fails over the gzip budget in `bundle-budget.json`; CI runs it) |
| Lint (rules of hooks included, CI gate) | `yarn lint` (Biome) |
| Type-check (TS 7 native, fast) | `yarn typecheck` |
| Test (Vitest, once) | `yarn test` |
| Test (watch) | `yarn test:watch` |

## Setup walkthrough

1. **Clone the renderer SDK as a sibling of this repo.**
   `vite.config.mjs` resolves the `@octane/*` aliases against
   `../octane-renderer` (preferred) or `../renderer` (legacy). If neither
   exists, the dev server and build now fail fast with a message
   pointing here.

   ```sh
   cd ..                            # parent of octane
   git clone <renderer-repo> octane-renderer
   cd octane-renderer && yarn install
   ```

   `pixi.js` resolves to the renderer's `node_modules`, so
   `vite.config.mjs` also checks that the installed copy matches the
   version the renderer's `package.json` pins and fails fast telling you
   to rerun `yarn install` there. Re-run it whenever the renderer bumps
   Pixi.

2. **Install client deps.**
   ```sh
   cd ../octane
   yarn install
   ```

3. **Materialize the runtime configuration.** `public/configuration/`
   ships `.example` files. Copy the ones you need without the `.example`
   suffix and point them at your game server (websocket URL, asset
   base URL, UI texts, etc.). The dev server doesn't fail if these are
   missing but the client renders a blank/error screen at runtime.

4. **Run.**
   - Dev: `yarn start` (Vite, HMR, includes the renderer source).
   - Production preview: `yarn build && yarn preview`.

The renderer SDK (`@octane/renderer`) is consumed via a filesystem
link to a sibling working tree — `../octane-renderer` (preferred) or
`../renderer` (legacy). Without it, `yarn typecheck` reports TS2307 across
the codebase — that's expected on a sandbox without the renderer, not a
regression.

## Runtime verification

This client can't be driven **headless** — the room renders via PixiJS/WebGL,
which hangs in a headless browser, and login needs an SSO session. To verify a
change at runtime, use the **Claude-in-Chrome extension** against the user's
real, logged-in `localhost:5173` session: it shares the browser's SSO cookie
(auto-login) and uses the real GPU. Toolbar buttons are canvas (not in the
accessibility tree) — locate them by screenshot/zoom, then click by coordinate.
The `preview_*` (headless) tools can't bind 5173 here and won't get past
login/WebGL, so they're not usable for in-game verification.

## Stack snapshot

- React 19.3, `react-dom` 19.3, `@types/react` 19.3.x.
- TypeScript: TS 6 (`typescript`) for the tools that need its JavaScript API (`@typescript-eslint/parser`,
  peer `<6.1`), and **TS 7** (the `typescript7` alias of `typescript@7`, run as
  `node node_modules/typescript7/bin/tsc`) for the `typecheck` script.
- UI primitives: Base UI (`@base-ui/react`, imported per subpath). Radix UI is no longer a
  dependency. Use the `src/common/` wrappers instead of native controls or hand-rolled
  ARIA widgets:
  `Checkbox`, `Radio` (a controlled one-item `RadioGroup`, drop-in for
  `<input type="radio" checked onChange>`), `Select` (drop-in for `<select>` + `<option>`,
  change event keeps `target.value`), `NumberInput` (drop-in for `type="number"`, event keeps
  `target.value` / `target.valueAsNumber`, role spinbutton, hover/focus up-down overlay), `Slider`, `FloatingPopover`,
  `TabBar`, `InlineDialog` (dialog mounted inline; `modal="trap-focus"` for the catalog confirms), `CollapsibleSection`,
  `ToggleButton` (every `aria-pressed` two-state button, incl. `InfiniteGrid.Item`), `ListSelect` (Base UI Select with the
  caller's own trigger/classes, for custom drop menus), `SuggestInput` (text input + Autocomplete list, replaces `<datalist>`),
  `HierarchicalDropdown` (AIR's fly-out menu: a Base UI Menu whose branch rows open a column beside them; pick rows in tests
  with `src/test-utils/chooseHierarchicalOption.ts`),
  `Slider` with `orientation="vertical"`. `Hint` (in `common/Tooltip.tsx`) gives an icon-only control a tooltip without a
  wrapper element: use it instead of a `title` attribute and keep an `aria-label`. A `div role="button"` is never right:
  use `BaseButton` / `ToggleButton` (unless the region contains its own button).
  Radios that share a `name` keep native group behaviour (arrow keys, one tab stop).
  `<button>` is `BaseButton` (Base UI Button, still a native `<button>`; it sets `type="button"` unless a
  `type` is passed, so form submit buttons need an explicit `type="submit"`). Deliberately native: text
  `<input>` and `<textarea>` (Base UI `Input` is a plain input; there is no textarea primitive), and the
  draggable-window dialogs (`UserSettingsView`, `LayoutMiniCameraView`: Dialog.Popup needs a Dialog.Portal,
  which mounts one render late, but `DraggableWindow` looks up its handle and measures its size once at
  mount, and the camera preview effect needs its canvas at mount).
  Skin them through the `octane-*` classes (`.octane-checkbox[data-checked]`,
  `.octane-radio`, `.octane-select-trigger`, `.octane-number-input`): CSS written for
  `input[type=...]` / `select` must be mirrored onto those classes. Base UI roots render as
  `<i>` so a window's generic `span` / `input` rules do not hit them. In tests, read
  `aria-checked` / `aria-disabled` (not `.checked` / `.disabled`), pick options with
  `src/test-utils/selectOption.ts`, and use `getByRole('checkbox'|'radio', { name })` rather
  than `getByLabelText` for wrapped boxes (the label also matches the hidden input).
- Vite 8 + `@vitejs/plugin-react` 6 + `babel-plugin-react-compiler` 1.0.
- Biome for lint and format, the Rules of Hooks included (`correctness/useHookAtTopLevel`). ESLint is retired.
- TanStack Query 5 (`@tanstack/react-query`; the devtools package is no longer installed).
- Zustand 5.
- Vitest 5 + jsdom + `@testing-library/react` + `@testing-library/jest-dom`.
- `react-error-boundary` 6.

## Layout convention (DO NOT CHANGE)

Established by the team and recorded in `docs/ARCHITECTURE.md` proposal #3
(rejected the `src/features/` alternative). Stay on this layout — every PR
that violates it will need to be reworked.

```
src/components/<area>/<feature>/         → views (.tsx only)
  e.g. src/components/room/widgets/doorbell/DoorbellWidgetView.tsx

src/hooks/<area>/<feature?>/             → hooks, FLAT files, no per-feature subfolder
  e.g. src/hooks/rooms/widgets/useDoorbellState.ts
       src/hooks/rooms/widgets/useDoorbellActions.ts
       src/hooks/rooms/widgets/useDoorbellWidget.ts (deprecated shim)

src/api/                                 → cross-cutting helpers (LocalizeText, composers, formatters)
src/common/                              → reusable UI primitives + error boundary
src/state/                               → Zustand stores (cross-feature only)
src/**/*.test.{ts,tsx}                   → Vitest suites co-located next to their subject (e.g. `Foo.ts` + `Foo.test.ts`)
src/octane-renderer.mock.ts               → hand-written renderer-SDK stub for tests (aliased over `@octane/renderer`)
src/test-setup.ts                        → Vitest setupFiles entry (jest-dom matchers, etc.)
```

When splitting a god-hook the convention is **3 files, all flat in the
hooks barrel directory**:

- `use<Feature>State.ts` — state + event subscriptions + derived values
- `use<Feature>Actions.ts` — pure imperative actions (no state writes)
- `use<Feature>Widget.ts` — deprecated wrapper that composes the two and
  preserves the old return shape so existing consumers don't break

See `useDoorbellState`/`useDoorbellActions`/`useDoorbellWidget` as the
canonical pattern.

## Patterns to use

### `useSessionSnapshots` (renderer snapshot pattern, React-side — OPT-IN)

For state that lives on a renderer Manager and is invalidated through
`OctaneEventType.*_UPDATED`, the file
`src/hooks/session/useSessionSnapshots.ts` exposes eight consumer hooks
backed by `useSyncExternalStore`:

```ts
const userData = useUserDataSnapshot();           // SessionData
const room    = useActiveRoomSessionSnapshot();   // RoomSession
const ignored = useIgnoredUsersSnapshot();        // ReadonlyArray<number> (user ids)
const isIgn   = useIsUserIgnored(userId);         // boolean, memoized
const badges  = useGroupBadgesSnapshot();         // ReadonlyMap<number,string>
const badge   = useGroupBadge(groupId);           // string, memoized
const vols    = useVolumesSnapshot();             // sound volumes
const users   = useRoomUserListSnapshot();        // ReadonlyArray<IRoomUserData>
```

Each hook has defensive `typeof method === 'function'` guards against
a stale renderer bundle and degrades to a frozen default snapshot if
the renderer doesn't expose the matching getter (kept module-level so
React's bailout still works on the degraded path).

**Adoption status: three pilot consumers shipped (commit `d28819d`,
2026-05-19).** `useSessionInfo` reads userFigure / respectsLeft /
respectsPetLeft from `useUserDataSnapshot`; `useChatWidget.ownUserId`
reads from the snapshot directly; `AvatarInfoWidgetAvatarView` flips
its Ignore/Unignore menu via `useIsUserIgnored`.

The legacy `use-between` dispatcher proxy could not execute
`useSyncExternalStore` hooks and caused the original snapshot crash.
The project now uses `useSharedHook`, whose source runs in a normal
React host and publishes its snapshot through a Zustand vanilla store.
Shared sources must be registered at module scope so the root registry
can mount them before their first consumer renders.

```ts
const useSessionInfoState = () => {
    const [chatStyleId, setChatStyleId] = useState(0);
    // … useMessageEvent, actions …
    return { chatStyleId, /* actions */ };
};

export const useSessionInfo = () => {
    const shared = useSharedHook(useSessionInfoState);
    const userData = useUserDataSnapshot();
    return { ...shared, userFigure: userData.figure, /* etc */ };
};

registerSharedHook(useSessionInfoState);
```

Regression guard: `src/hooks/session/useSessionSnapshots.test.tsx`
and `src/state/useSharedHook.test.tsx` cover snapshot and shared-source
lifecycle behavior. A CI gate (`yarn lint` →
`react-hooks/rules-of-hooks: error`) blocks any future commit that
reintroduces hook-order issues.

### `useOctaneEventState` / `useMessageEventState`

For "derived state from a single event" replace the two-step
`useState + useOctaneEvent(e => setState(...))` with a single call:

```ts
const foo = useOctaneEventState(SomeEvent, e => e.payload, initial);
const data = useMessageEventState(SomeParser, e => e.getParser()?.field ?? null, null);
```

The selector is held in a `useLayoutEffect`-refreshed ref so the listener
stays registered across renders. Both hooks are exported from
`src/hooks/events`.

### `useOctaneQuery`

For composer/parser request-response pairs:

```ts
const { data } = useOctaneQuery<SomeParser, SomeData>({
    key: ['octane', 'domain', 'request', ...args],
    request: () => new SomeComposer(args),
    parser: SomeParser,
    select: e => e.getParser()?.data,
    accept: e => e.getParser()?.correlationKey === args, // optional, for shared event bus
    staleTime: 60_000,
});
```

Already wired up; `QueryClientProvider` is mounted in `src/index.tsx`.

Companion `useOctaneEventInvalidator(eventType, queryKey, accept?)` —
import from `src/api/octane-query`. Subscribes to the renderer event
and invalidates the query slot on every push, so server-driven
refresh paths work the same as the initial request/response (e.g.
ClubGiftInfoEvent firing again after the user claims a gift).

**⚠️ Fragility — do NOT use `useOctaneQuery` for primary visible data.**
The one-shot listener inside `awaitOctaneResponse` (register listener →
await one matching response → remove itself) is fragile against
renderer-bundle quirks: for some parsers the event fires but the listener
never matches, so the promise never resolves and `query.data` stays
`undefined` forever — the UI shows the server's response arriving in logs
but renders blank. This bit **ModTools Room/CFH chatlog** (reverted to
`useMessageEvent + useEffect`) and then **Navigator search** (P2 shipped
with `useOctaneQuery`, duckietm reverted it in `05d71dd1` to the god-hook
pattern). **Rule: reserve `useOctaneQuery` for config / secondary fetches
where a brief blank is tolerable. For anything that is the primary visible
content of a panel, use `useMessageEvent + useState/useEffect`** — that's
what the rest of the codebase does and it's robust.

### Singleton-filter split for Zustand-backed shared hooks

When a hook backs many consumers but most only need either state OR
actions (not both), split it without breaking the shared-singleton
guarantee:

```ts
// internal: state + actions in one closure
const useFooStore = () => {
    const [ data, setData ] = useState(...);
    // listeners, effects, actions ...
    return { data, doThing };
};

// public: read-only filter (a selector: re-renders only when `data` changes)
export const useFooState = () => useSharedHook(useFooStore, (state) => ({ data: state.data }));

// public: imperative filter
export const useFooActions = () => useSharedHook(useFooStore, (state) => ({ doThing: state.doThing }));

// public: whole source, or only the fields a caller names
export const useFoo = createSharedFieldsHook(useFooStore);

registerSharedHook(useFooStore);
```

`useSharedHook` ensures all entry points read the same Zustand
store, while the registered source owns listeners and effects once.

**Re-renders.** `useSharedHook(source, select?)` compares what the consumer
reads shallowly (zustand `useShallow`). Without a selector that is the whole
source output, so the consumer re-renders on every change of any field.
Hooks built with `createSharedFieldsHook` (useWired, useRoom, usePurse,
useFriends, useHelp, useInventory*, useHousekeepingStore, useAvatarEditor,
useCollectibles, useModTools, ...) and `useWiredTools` /
`useTranslation` take the names of the fields a caller reads:
`const { roomSession } = useRoom('roomSession');`. **Always name the fields**
when destructuring; a bare `useFoo()` is for callers that really need the
whole object. Action-only callers of the notification hook use
`useNotificationActions()`; only `NotificationCenterView` reads the alert lists.
Tests that mock `@/state/useSharedHook` must also mock `createSharedFieldsHook`
(`(hook) => () => hook()`); test mocks of `useFoo: () => ({...})` ignore the names
and keep working.

### Zustand stores

For cross-feature UI state (avoid module-level `let`):

```ts
import { createOctaneStore } from '@/state/createOctaneStore';

export const useFooStore = createOctaneStore<FooState>()((set) => ({
    ...
}));
```

Components subscribe to slices, not the whole store:

```ts
const value = useFooStore(s => s.value);
```

Adoptions: `src/components/navigator/views/navigatorRoomCreatorStore.ts` (create-room lockout) and `src/components/wired-tools/wiredCreatorToolsUiStore.ts` (UI-only flags for the WiredCreatorTools panel — tab nav, modal/popover open, monitor + variable-manage filters).

### Session lifecycle (per-player module state)

`src/api/octane/session/SessionLifecycle.ts` is the one place that says a player's session ended: the connection closed
for good after a sign-in (`disconnected` / `failed`; a `reconnecting` of the same player is not an end) or another player
signed in in the same tab. `useSessionLifecycle` (mounted once in `App`) feeds it the connection state and the player id.
A module that keeps something for the signed-in player at module level (a cache, a half-received packet list, a pending
placement) registers its reset at import:

```ts
let previousRoomId: number | null = null;

onSessionReset(() => {
    previousRoomId = null;
});
```

`src/api/octane/session/ModuleState.test.ts` fails on any new module-level `let` that neither registers with the
lifecycle nor is listed there with its reason (id counters, lazy loaders, pointer input state, auth). Registered so far:
inventory placement, pet inventory fragments, the camera's full-roll alert, the moderation
disclaimer timer, the badge leaderboard and the emulator stats caches.

### `WidgetErrorBoundary`

Wrap any in-room widget tree so a crash degrades gracefully (logs to
OctaneLogger, falls back to `null`). Already applied at `RoomWidgetsView`
as an umbrella; per-widget wrapping is a follow-up.

```tsx
<WidgetErrorBoundary name="ChatWidget">
    <ChatWidgetView />
</WidgetErrorBoundary>
```

### Form Actions

Login / Register / Forgot in `src/components/login/LoginView.tsx` use
`useActionState` + `useFormStatus`. The legacy non-Action versions in
`src/components/login/components/{Register,Forgot}Dialog.tsx` and
`shared.ts` have been **removed** (dead code).

### Configuration pre-init in bootstrap

`src/bootstrap.ts` calls `await GetConfiguration().init()` **before**
importing `./index`. Otherwise the first paint dumps a flood of
"Missing configuration key" warnings while components synchronously
read `asset.url`, `login.endpoint`, … against an empty store before
`prepare()`'s deferred init lands.

### Asset serving in dev

Game assets (`bundled/`, `c_images/`, `gamedata/`, `swf/...`) are NOT
copied or symlinked under `public/`. They're served by a custom Vite
plugin (`octaneAssetsServer` in `vite.config.mjs`) that mounts `sirv`
on `/nitro-assets` and `/swf`, reading from
`E:\Users\simol\Desktop\DEV\Nitro-Files\`. sirv is a connect-style
middleware that bypasses chokidar entirely, so the ~177k asset files
never enter the watch graph. The plugin also wires the same handler
into `configurePreviewServer` so `yarn preview` keeps working.

## What's wired up and what isn't

| Adopted | Pilot sites |
|---|---|
| Renderer snapshot consumer hooks (`useSessionSnapshots`) | `useSessionInfo` (userFigure / userRespectRemaining / petRespectRemaining via `useUserDataSnapshot`), `useChatWidget.ownUserId` (via `useUserDataSnapshot`), `AvatarInfoWidgetAvatarView` Ignore/Unignore (via `useIsUserIgnored`), `ModToolsView` selected-user presence dot (via `useRoomUserListSnapshot` — green when still in the active room, gray when they've left). The 8 hooks (userData / activeRoomSession / ignoredUsers / groupBadges / soundVolumes / roomUserList / isUserIgnored / groupBadge) keep their typeof-guard defensive fallbacks for stale-renderer paths. |
| Reactive event-driven local state (companion to snapshots — when there is no manager-snapshot to read from yet) | `AvatarInfoWidgetAvatarView` Give/Remove Rights — local `controllerLevel` initialized from `avatarInfo.targetRoomControllerLevel`, kept reactive via `useMessageEvent<FlatControllerAddedEvent>` / `FlatControllerRemovedEvent` filtered by `parser.data.userId === avatarInfo.webID`, plus optimistic bump on click so the moderate submenu flips immediately. Same shape as `useIsUserIgnored` but the source is the renderer event bus, not a snapshot getter — use this when adding a manager-side snapshot for the same data isn't justified. |
| `useOctaneEventState` + companions (Reducer, ExternalSnapshot) | `OfferView`, `useAvatarInfoWidget` (figure/badges/group reducer), `useInventoryFurni` (pure reducers + fragments useRef) |
| `useOctaneQuery` + `useOctaneEventInvalidator` | `CatalogLayoutRoomAdsView`, `ModToolsChatlogView`, `CfhChatlogView`, `useGiftConfiguration`, `useUserGroups`, `useClubOffers(windowId)`, `useSellablePetPalette(breed)`, `useMarketplaceConfiguration`, `useClubGifts` (with invalidator) |
| Zustand | `NavigatorRoomCreatorView` (`useRoomCreatorStore`), `WiredCreatorToolsView` (`useWiredCreatorToolsUiStore` — every panel-lifecycle-relevant flag, snapshot, selection, highlight, inline editor, picker chain hoisted; what's left in the component as `useState` is genuinely transient: keepSelected, globalClock, roomEnteredAt, selectedMonitorErrorType, selectedMonitorLogDetails) |
| God-hook split (state + actions + shim) | `doorbell`, `poll`, `furni-chooser`, `user-chooser`, `friend-request`, `chat-input` |
| God-hook split (Zustand-backed shared source + state filter + actions filter + shim) | `wired-tools`, `translation`, `notification`, `friends`, `catalog` (three-way: `useCatalogData` / `useCatalogUiState` / `useCatalogActions` — all 48 consumers migrated, deprecated `useCatalog` shim removed) |
| Navigator modernization (merged to main 2026-05-28, PRs #168/#169/#170) | 492-line `useNavigator` god-hook split into a Zustand-backed shared `useNavigatorStore` + flat filters `useNavigatorData` / `useNavigatorUiState` / `useNavigatorSearch`; door bell/password lifecycle extracted to `src/hooks/rooms/widgets/useDoorState.ts` (dual-subscribes `GetGuestRoomResultEvent` + `GenericErrorEvent` alongside the nav store, each filtering by branch/errorCode); 9 UI flags + `currentTabCode`/`currentFilter` in Zustand `navigatorUiStore` (`src/hooks/navigator/navigatorUiStore.ts`); all 5 Navigator sub-views wrapped in `WidgetErrorBoundary`; old shim deleted. **`useNavigatorSearch` was reverted by duckietm (`05d71dd1`) from `useOctaneQuery` to `useMessageEvent + useEffect`** — see the useOctaneQuery fragility note. Specs/plans under `docs/superpowers/`. |
| `WidgetErrorBoundary` | `RoomWidgetsView` umbrella + per-widget wrap on all 13 room widgets and all 20 furniture widgets (so a crash in one widget no longer takes down its siblings) |
| Vitest | 207/207 cases — pure helpers (incl. 4 new on `getPetPackageNameError`) + 2 Zustand store suites (`navigatorRoomCreatorStore`, `wiredCreatorToolsUiStore` with 45 cases including the picker-chain hoists) + 2 component-/hook-level pilots (WidgetErrorBoundary, useDoorbellState) on top of the renderer-SDK mock at `src/octane-renderer.mock.ts`, 34 cases on the catalog pure helpers, 4 contract cases on the catalog filters. **Tests are co-located** under `src/`, alongside their subject. |
| Form Actions | Login / Register / Forgot (LoginView.tsx) |
| Upstream `origin/Dev` absorbed (merge `779a98c`) | Through `b2318b9` (2026-05-18): JSON5, user-settings reset password/email/username, wear-badge popup fix, login screen fix, About, offer-selection refactor |

| Not yet | Notes |
|---|---|
| Split `useChatWidget` / `useAvatarInfoWidget` (data/actions) | Both state-driven via events with no clean imperative actions to extract — split still skip-motivated, but `useAvatarInfoWidget` got a typed `__octaneAvatarClickControl` accessor + module-scope DEBOUNCE const in 2026-05-18 (commit `05ff7df`). `useChatWidget.ownUserId` reactive migration re-applied 2026-05-19 in `d28819d` via `useUserDataSnapshot`. |
| Split `usePetPackageWidget` / `useWordQuizWidget` / `useChatCommandSelector` (data/actions) | Data/actions split remains a bad fit, but all three got real modernization in 2026-05-18 instead: usePetPackageWidget → useReducer + extracted `getPetPackageNameError` pure helper + 4 tests; useWordQuizWidget → fixed stale-closure bug in `setUserAnswers` updater + `useRef` for the timeout handle; useChatCommandSelector → module-level `let` cache replaced with a Zustand store. |
| Migrate more consumers to renderer snapshot hooks | **Unblocked.** Three pilot consumers shipped 2026-05-19 (`d28819d`), pattern documented above. Next candidates: any code reading from `GetSessionDataManager().userId / userName / clubLevel / securityLevel`, `GetRoomSessionManager().getActiveSession()`, or `GetSoundManager().<volume>` synchronously — those don't re-render today when the value changes. CI gate `yarn lint` and `src/hooks/session/useSessionSnapshots.test.tsx` guard hook correctness. |
| Widen the component / hook test coverage | Mock layer is in place (`src/octane-renderer.mock.ts`) and 3+ hook/component pilots pass. Good follow-up targets: `LoginView` Form Actions happy/error paths, `OfferView` with `useOctaneQuery`. (Acceptable only as a side-effect of a real change — coverage growth on its own is deprioritized per session feedback.) |

## Known open logic bugs

None on this branch. The two previously-open races are closed:

- `MainView` CREATED/ENDED race → fixed in `9d10e52` via a session-aware
  reducer pattern.
- `LayoutFurniImageView` / `LayoutAvatarImageView` async fetch race →
  fixed in `97c9717` via `requestIdRef` guard on the async callback.

See `docs/ARCHITECTURE.md` "Recently fixed" for fix shapes.

## House rules

- **Never merge a branch that violates the layout convention** above.
  The hooks-adapter approach that put hooks under `src/components/...` is
  wrong and a recurring temptation.
- **Skip-motivated god-hook splits are fine** — when a hook's actions
  mutate internal state, document the reason and move on rather than
  forcing a bad split.
- **`yarn test` must stay green**. `yarn typecheck` + `yarn test --run`
  must both pass.
- **Every line of code follows the Biome rules**: see "Code rules" below. `yarn lint` must report no errors.

## Code rules (all code, new and changed)

All code in `src/`, tests included, works like this. The rules are errors in `biome.json`. Never lower a rule or
switch it off to get a change through: fix the code, or give the reason on the line.

- **No `any`** (`noExplicitAny`), tests and mocks included: name the type, use `unknown` and narrow it, or
  cast a test stub to the type it stands in for.
- **No non-null `!`** (`noNonNullAssertion`): check the value, return early, or use `?.` / `??`.
- **HTML goes through `HtmlContent`** (`src/common/HtmlContent.tsx`), never through `dangerouslySetInnerHTML`. Pass the
  string as it came and pick the `policy` by who could have written it: `text` for anything a player, staff member or the
  server can fill in, `hotel` for the hotel's own texts, `links` for hotel texts with `event:` links, `page` for help
  pages, `formatted` only for markup this client built from escaped text. When in doubt: `text`.
- **A list `key` is the item's identity** (`noArrayIndexKey`): an id, a code, a name. The index is only right when the
  position is the identity (the slots of a grid, the steps of a ruler), and then the line says so.
- **A click handler works with the keyboard too** (`useKeyWithClickEvents`): use `BaseButton` / `ToggleButton`. A plain
  element with `onClick` is only for what the keyboard reaches another way, and the line says how.
- **An element with an interactive role takes focus** (`useFocusableInteractive`), or the line says what holds the
  focus instead (an option of a list its text field drives, a read-only table).
- **An `<svg>` is decoration (`aria-hidden="true"`) or a named image** (`role="img"` with a label)
  (`noSvgWithoutTitle`), and `aria-hidden` never sits on something that can take focus (`noAriaHiddenOnFocusable`).
- **A name needs a role that takes one** (`useAriaPropsSupportedByRole`): `aria-label` on a plain `div` or `span` is not
  read. Give a picture, dot or bar `role="img"`, make a named block a `<section>`.
- **A `<label>` is tied to its field** (`noLabelWithoutControl`): around it, or `htmlFor` with an `id` built from
  `useId()`. Text above a value that is only shown is not a label.
- **A role is the element it stands for** (`useSemanticElements`): `role="group"` is `<fieldset className="... min-w-auto">`
  (`min-w-auto` always: a fieldset otherwise refuses to become smaller than its content, and a row of chips stops
  scrolling), `role="list"` / `"listitem"` are `<ul>` / `<li>`, `role="button"` is `BaseButton`. Keep the role only when
  the element cannot do it (a button inside a button, table roles on a CSS grid, rows a scroller places), and say so.
- **An element that only listens says why** (`noStaticElementInteractions`): a frame that hears Enter for its fields, a
  drop target, a surface the pointer draws on.
- **No class with only static members** (`noStaticOnlyClass`): `export const Foo = { ... }`, with what was private as
  module-level `const` and functions above it. A module-level `let` still has to register with the session lifecycle or
  be listed in `ModuleState.test.ts`. An object is no type: use `typeof Foo` or a type of its own.
- **Tailwind classes in their short, current form**: `bg-linear-to-r` (not `bg-gradient-to-r`), `wrap-break-word` (not
  `break-words`), the important mark at the end (`p-0!`, not `!p-0`), and the scale instead of a value it has (`pl-7.5` for
  `pl-[30px]`, `rounded-t-sm` for `rounded-t-[4px]`, `-my-px` for `-my-[1px]`, `bg-black/6` for `bg-black/[0.06]`).
- **Animations import from `motion/react`**, not `framer-motion`. Tailwind runs as the Vite plugin (`@tailwindcss/vite` in
  `vite.config.mjs`); there is no `postcss.config.js`.
- **Tests wait for what they read**: something drawn a render later is read inside `await waitFor(...)` or with
  `findBy...`, or the test fails only when the machine is busy.
- **An assignment is a statement of its own** (`noAssignInExpressions`): never inside a condition, a `&&` chain, a `return`
  or an arrow body. Use `if`, and `for (const match of text.matchAll(pattern))` instead of a `while ((match = ...))` loop.
- **No `fit` / `.only`** left in tests (`noFocusedTests`); a local function is not called `fit` either.
- In tests `useKeyWithClickEvents`, `noLabelWithoutControl` and `noStaticElementInteractions` are off; every other rule counts.
- `autoFocus` is fine on a field the user just opened (`noAutofocus` is off).

An exception is one line above the code, with the real reason, never "needed" or "false positive":

```tsx
// biome-ignore lint/suspicious/noArrayIndexKey: the nine slots are positions of the trade grid, empty ones included
```

## Where everything lives

- Architecture doc: `docs/ARCHITECTURE.md`
- Test runner config: `vitest.config.mts` (separate from `vite.config.mjs`)
- Test setup: `src/test-setup.ts`
- Test convention: co-located under `src/` next to the subject (`src/<path>/Foo.ts` ↔ `src/<path>/Foo.test.ts`). No separate `tests/` tree.
- React Query adapter: `src/api/octane-query/createOctaneQuery.ts`
- Zustand factory: `src/state/createOctaneStore.ts`
- Error boundary: `src/common/error-boundary/WidgetErrorBoundary.tsx`
- Event hooks (`useOctaneEvent`, `useMessageEvent`, `useOctaneEventState`,
  `useMessageEventState`): `src/hooks/events/`
- Wired-tools split (types/constants/helpers + 3 tab views):
  `src/components/wired-tools/`
- User account settings (cherry-picked from upstream PR #126):
  `src/components/user-settings/UserAccountSettingsView.tsx`
- Access-token persistence helper (used by login + remember + rotate):
  `src/api/auth/accessToken.ts` (`persistAccessTokenFromPayload`)
- Asset middleware: `octaneAssetsServer()` in `vite.config.mjs`
- Configuration pre-init: `src/bootstrap.ts` (`await GetConfiguration().init()`
  before `import('./index')`)
- Catalog pure helpers: `src/hooks/catalog/useCatalog.helpers.ts`
  (`buildCatalogNodeTree`, `findNodeById` / `findNodeByName`,
  `getNodesByOfferIdFromMap`, `getOfferProductKeys`,
  `normalizeCatalogType`, `resolveBuilderFurniPlaceableStatus`)
- Catalog three-way filter split: `useCatalogData` /
  `useCatalogUiState` / `useCatalogActions` in
  `src/hooks/catalog/useCatalog.ts` (all 48 consumers migrated;
  deprecated `useCatalog` shim removed)
- Navigator hooks: `src/hooks/navigator/` — `useNavigatorStore.ts`
  (internal closure), `useNavigatorData.ts` / `useNavigatorUiState.ts` /
  `useNavigatorSearch.ts` (filters), `navigatorUiStore.ts` (Zustand UI
  flags + `setTab`/`setFilter`). Door lifecycle: `src/hooks/rooms/widgets/useDoorState.ts`.
  Specs/plans: `docs/superpowers/specs/2026-05-2*-navigator-*.md`
- Avatar editor thumbnails: `src/api/avatar/avatarThumbnailUrls.ts` (blob/object-URL cache, canvas shaping)
  behind `AvatarEditorThumbnailsHelper`. Part thumbnails go render target -> canvas -> one PNG encode;
  they are never turned into a `data:` URL in between. The LRU budgets real image bytes (48 MB, was
  200 MB of base64 characters) and revokes evicted URLs after a grace period, so a render already in
  flight keeps its image. A browser without `toBlob`/`createObjectURL` falls back to a data URL.
- Avatar editor rules (AIR's): palettes, colours per layer and empty categories are the pure helpers in
  `src/api/avatar/AvatarEditorParts.ts`; `useAvatarEditor` only goes to the first tab when it opens; the preview's effect is
  `useAvatarEditorEffect` (picked, else given by the room, else worn); club locks read `useClubMemberLevel()`, which updates when
  the club is bought; a look put on in the editor calls `useNftWardrobe().dropOutfit()` or a picked collectible is saved instead.
- Floorplan editor preview panel defaults to the flat `FloorplanPreviewSVG`; the 2D/3D switch in its head mounts
  the WebGL view on demand and remembers the choice in localStorage (`octane.floorplan.preview3d`), so legacy
  devices never pay for a second GL context unless asked.
- Floorplan editor 3D preview (PixiJS 8, own WebGL context): `src/components/floorplan-editor/views/Floorplan3DView.tsx`
  (React panel + orbit controls) over `src/components/floorplan-editor/scene3d/`
  (`FloorplanScene.ts` instanced heightmap mesh + GLSL, `heightmap.ts` tile columns
  and camera, `mat4.ts`). PixiJS is `await import`ed so the editor bundle and jsdom
  never load it unless the panel is open; Vitest aliases `pixi.js` to `src/pixi.mock.ts`.
- Floorplan editor look (official-client "Éditeur Sol" layout): scoped `.octane-floorplan-window`
  styles in `src/css/floorplan-editor/FloorplanEditorView.css` (imported from `src/index.tsx`);
  labels fall back to English through `src/components/floorplan-editor/state/localize.ts`
  when the external texts lack a key.
- Wired creator tools paged windows: `src/components/wired-tools/WiredRoomLogsView.tsx` (room log,
  `WiredRoomLogsPageComposer` / `WiredLogPageEvent`) and `WiredVariableOwnersView.tsx` (holders of a
  variable, `WiredVariableHoldersPageComposer` / `WiredVariableHoldersPageEvent`), both on
  `WiredPagedTable.tsx` + `WiredPaging.helpers.ts` (pure paging and rate limiter) and
  `src/hooks/wired-tools/useWiredPageRequests.ts`. The "Manage" button of the Variables tab opens the
  owners window; its "Manage" links feed the existing holder detail panel in `WiredCreatorToolsView.tsx`.
- Wired settings tab (`src/components/wired-tools/WiredToolsSettingsTabView.tsx`): permissions and timezone go
  through the official `WiredMenuPermissionsSaveComposer`, reload/rollback through `WiredRoomStateActionComposer`
  (store actions `saveRoomTimezone`, `reloadRoomWired`, `rollbackRoomWired`). Client config: `wired.timezones`
  (comma list; empty = browser list), `wired.selfdonation.enabled` shows the sandbox donation button that opens
  `WiredSelfDonationView.tsx` (`SelfDonationMessageComposer`; the server gates on `hotel.selfdonation.enabled` + `acc_debug`).
- Wired variable fx (layout codes 130-135, `wf_xtra_varfx_*`, with `wf_xtra_var_fx_*` as aliases): one editor
  `src/components/wired/views/extras/WiredExtraVariableFxView.tsx` (prop `category`) on the pure tables and
  param/token codecs in `src/api/wired/WiredVariableFx.ts`, which mirror the server's `WiredVariableFxStyles` /
  `WiredExtraVariableFx`. The four server packets (`WiredVariableFxConfigs/ConfigsRemoved/Status/StatusRemoved`)
  feed `src/hooks/wired/wiredVariableFxStore.ts` through `useWiredVariableFxEvents`; `WiredVariableFxView`
  (`src/components/room/widgets/wired-fx/`, mounted in `RoomView`, renders nothing) drives
  `useWiredVariableFxRoomDrawing` / `wiredVariableFxRoomDrawing.ts`, which decide visibility and hand each holder its
  stack through `IRoomEngine.setRoomObjectVariableFx`. The renderer draws it as AIR does, a sprite in the avatar / pet /
  furni visualization (`Octane-Renderer/packages/room/src/object/visualization/variablefx/`, 150 ms fade in, 350 ms
  out, the habbicon as the stack's layer-100 entry); each value is painted by the renderer's port of AIR's painters
  (`VariableFxVisualizer` / `VariableFxRendererRegistry`, `renderers/*`, AIR's `variablefx_*` PNGs in
  `Octane-Renderer/packages/assets/src/assets/variablefx/images`, loaded as `local://variablefx`), wrapped per value by
  `src/api/wired/WiredVariableFxVisualizer.ts`. Colour / width ids are AIR's (`WIRED_FX_COLOR`, `WIRED_FX_WIDTH`,
  per-style options in `wiredVariableFxAppearance`). The editor is laid out as AIR's (style beside its title, a framed live preview drawn by the same painter through `WiredVariableFxPreview.tsx` with AIR's zoom and randomize from `src/api/wired/WiredVariableFxPreview.ts`, a "Configurations:" box of named rows, collapsed visibility / advanced range / stack order sections) and puts the user / furni switch in the header through `WiredBaseView`'s `headerOption`; `src/css/room/WiredVariableFx.css` holds only the editor, under `octane-wired-fx-editor*` (`ui-css-ownership.test.ts`). Only `custom:<id>`
  variable tokens are offered for overrides/audience, since that is what the server resolves.
- Wired setup quick menu (`src/components/wired/views/WiredBaseView.tsx`, the ≡ button): copy / paste /
  paste-into / clear picks / reset / save-without-closing, backed by `useWired` (`clipboardEntry`,
  `copyWiredToClipboard`, `pasteWiredFromClipboard`, `resetWiredToDefault`, `clearWiredPicks`,
  `saveWiredAndKeepOpen`) and the pure helpers in `src/api/wired/WiredClipboard.ts`. Paste and reset work by
  handing the views a cloned definition object (prototype kept, data fields replaced), so every view re-reads
  it through its `[trigger]` effect; the clipboard is one entry per holder+code for the session.
- AIR text (pixel-exact labels): `src/common/native-text/` holds the port of AIR's glyph rasteriser (`NativeText`).
  `NativeLabel` draws a text in the font its computed CSS asks for (`resolveCssNativeFont`: every Ubuntu face becomes AIR's
  Ubuntu, Volter stays Volter, unsupported faces / letter spacing stay browser text), keeping the CSS line height and wrap width;
  `nativeTextChildren` turns text-only children into one label and is wired into `Text`, `BaseButton` (so `Button` too), window
  titles (`OctaneCardHeaderView`) and tabs (`OctaneCardTabsItemView`). `CssNativeText` is the fixed-style variant used by the
  catalogue. Config `ui.native.text.enabled` (default true) turns it off; jsdom never draws it (tests see plain text, enable it with
  `forceNativeTextEnabled`). `NativeTextTree` wraps a view's returned JSX and labels every text-only element in it (inputs, selects,
  code, running text with inline markup and component-owned text excluded); the login views, navigator, inventory,
  every other view under `src/components` use it, except the room chat bubbles and the windows that already draw NativeText (`GroupNativeLayout`, mod-tools native
  layouts, the catalogue's CssNativeText). The SKIP list keeps form fields, code and SVG text out; text beside elements without text of their own (a checkbox, radio,
  icon) gets labels too. `Select` / `ListSelect` draw the value, options (keyed by highlighted / selected state) and group labels
  natively; the select sizer measures in the regular Ubuntu cut (`.octane-select-sizer.is-native`). Chat bubbles use `ChatNativeContent`
  (`room/widgets/chat`): the name and message laid out together by `layoutNativeRuns` (one AIR TextField, wrapped at the bubble's
  max-width), styles read from the bubble CSS; markup (links, mentions, colour tags), emoji, name prefixes/icons and translations
  stay browser text. `NativeTextRasterCache` reuses finished rasters (16 MB LRU). Rasters (Ubuntu and Volter) are drawn at the device pixel ratio itself (`getNativeTextRasterScale`; on a fractional ratio such as Windows 125 % at the nearest whole font size, halves down: Volter 9 px as 11 px) and shown `pixelated`, so they are never resampled; only the letter-spaced canvas path keeps the next whole scale. A one-line label in a `text-overflow: ellipsis` box that its drawn raster overflows is shortened with "..." (`fitNativeText`); boxes sized to their text are left alone. Never wrap a `.map` callback's keyed element (the key
  must stay on the returned element): the outer view's tree already covers it.
- Catalogue purchases: every path answers through `src/hooks/catalog/catalogPurchaseAlerts.ts` (AIR's alert per refusal). A page with
  its own buy button renders `views/CatalogConfirmedPurchaseView.tsx` (confirm, send, outcome) instead of a copy of that flow;
  `CatalogOfferConfirmView` is the plain question for what is no catalogue offer (marketplace, targeted offer), with its phone twin.
  A bought product flies to the toolbar through `views/flyPurchaseToToolbar.ts`. What is left of a limited furni is polled into the
  store and read with `useLimitedItemsLeft(offer)`. `isAccountSafetyLocked()` (`src/api/user/accountSafetyLock.ts`) disables buying.
- Phone ("handheld") shop and inventory, in the Octane handheld look (`src/css/handheld/HandheldTokens.css`): both sit in the
  shared `src/common/handheld/HandheldSheetFrame.tsx` (deep-blue header, scrolling pill tabs, cream sheet; `HandheldSheet.css`).
  Shop: `src/components/catalog/views/handheld/HandheldCatalogView.tsx` (tabs, page list, page; `useHandheldCatalogBrowser`),
  the default page is `views/page/layout/HandheldCatalogLayoutDefaultView.tsx` (own tile grid + bottom product panel that reuses
  the stepper / purchase widgets); every other layout keeps its AIR content inside a `.octane-catalog-window` wrapper. Inventory:
  `InventoryView` renders the frame, every tab ends in `views/HandheldInventorySelectionView.tsx` (bar with the main action; the
  preview and the other actions open from it, always open in landscape). Neither shell carries the AIR window class, so the AIR
  rules scoped to `.octane-catalog-window` / `.octane-inventory-window` do not reach them.
- Phone avatar editor and profile, same look and frame: `AvatarEditorView` renders `HandheldSheetFrame` with picture tabs
  (`HandheldSheetTab.image`) and the wardrobe button in the header; each category view has a phone branch
  (`HandheldLooksPartsView.tsx`: chips, 5-column part grid with the tile class `octane-handheld-looks__part`, palettes; wardrobe,
  effects, popular looks, collectibles) styled by `HandheldLooks.css`. Upright: stage, category, colours, save; on its side:
  grid | colours | avatar + save. Profile: `UserProfileView` renders the frame (tabs profile / groups, the accent on the header,
  the user's window background as `.octane-handheld-profile__backdrop`), `UserContainerView` the cards (banner + framed picture
  with pose as the hero, friends, three cells); `ProfileCustomizeView` is a frame too, its tabs the pills (`HandheldProfile.css`).
  The shared `Button` carries `!important` utilities in a cascade layer, so phone sheets shape it with `height` + `clip-path`.
- Phone reward track, same look and frame (`src/css/handheld/HandheldRewardTrack.css`): `RewardTrackView` keeps the state, the link
  tracker and the actions and, on a phone, hands them to `src/components/quests/HandheldRewardTrackView.tsx` instead of drawing the
  AIR window. Points in the header, tabs Rewards / Tasks, chips to switch between active tracks, a summary card; the road is a list
  of stops read top to bottom (`src/api/quests/RewardTrackMilestones.ts`: free and premium prize of a threshold side by side, the
  rail's fill per row as `--hh-fill`), with a sticky claim button; a task opens its levels and tip as a page of the sheet (upright)
  or beside the list (on its side). Bars use `useRewardTrackProgressBar` in thousandths, so live progress animates as on the
  desktop. The premium purchase is a card over the sheet; the staff editor keeps its desktop content in a scrolling container.
  Cards (`OctaneCard`, `OctaneCardView`) consume every `DraggableWindow` prop and hand it on; none may reach the DOM
  (`src/layout/OctaneCard.test.tsx`).
- Phone drawer of whatever is selected in the room (furni, wall item, pet, bot, player), dark glass like the HUD and the chat
  composer (`src/css/handheld/HandheldDrawer.css`): the shell is `src/common/handheld/HandheldInfoDrawer.tsx` (head with picture,
  name, fold and close; details; action grid; a peek of head + one row of actions in portrait, pulled or tapped open; a full-height
  panel at the right in landscape; `isPage` / `onBack` for sub-pages). `AvatarInfoWidgetView` renders it on phones:
  `InfoStandWidgetFurniView` with its `handheld` prop hands its panel and every button to `infostand/HandheldFurniDrawerView.tsx`
  (sections Item / Shop / Wired / Staff), units go through `infostand/HandheldUnitDrawerView.tsx`, whose actions are the very
  context menus of the desktop: inside `HandheldDrawerContext`, `ContextMenuView` / `ContextMenuListItemView` /
  `ContextMenuHeaderView` render their rows as drawer buttons (`icon` / `tone` props of a row are for the drawer only), and the
  pet / rentable-bot infostands portal their own buttons into the drawer's `actionsSlot`. Pet commands and the bot name / motto /
  speech forms are pages of the same shell. Add an action to the desktop menu or infostand and the drawer has it.
  The staff build tools are a page of their own (`infostand/HandheldBuildToolsView.tsx`): while they are on, the furni's drawer
  is replaced by a low panel of nothing but tile steps, turning and height (a corner card in landscape), so the furni stays in view.
- Phone windows of the Me menu (the head on the dock; its popup is `ToolbarMeView` inside `HandheldToolbarView`). In the phone
  frame (`HandheldSheetFrame`): settings (`UserSettingsView`: its `AirSettingsFrame` is a sheet on phones, the menu a list of rows,
  every section a page with a way back; the rows are the desktop's `air-settings-*` ones, restyled by `HandheldSettings.css`, the
  volume slider a bar with a round knob), the badge creator (`BadgeCreatorView`: the same editor stacked, canvas as wide as the
  screen, a finger draws through the canvas' touch handlers, `HandheldBadgeCreator.css`) and the talent track
  (`components/talent/HandheldTalentTrackView.tsx`, which `TalentTrackView` hands the track to: levels as a list, a level's rewards
  and tasks as a page upright or beside the list on its side, `HandheldTalent.css`). Reflowed sheets in their AIR card: quests and
  daily tasks (`HandheldProgress.css`). Fixed AIR frames drawn smaller or bigger as a whole (`HandheldFrames.css`): achievements,
  the guide tool (282 px wide there, never below its real size and up to 1.35x, its chat a fixed height), collectibles, the group
  forums and the talent level-up card; a frame whose own stylesheet squeezes it to the viewport gets `max-width: none` there, or
  its right edge is cut off instead of the frame being scaled. Octane's own flow windows (account, translation, Discord settings)
  stay at their real size with 16 px fields and finger-sized buttons (`HandheldWindows.css`). The shared `Button` sets padding,
  text size and min-height with important utilities, so a phone rule sizes it with `height`. A field inside a scaled window is
  `calc(16px / var(--octane-handheld-scale, 1))`. The header of the layout `OctaneCard` carries `.octane-card-close-hit` like the
  common card header. `navigator/search/<tab>[/<text>]` opens that tab (`parseNavigatorSearchLink`).
- Phone forums (`groupforum/toggle` from the Me menu, `groupforum/<group>` from group info), same look and frame
  (`src/css/handheld/HandheldForum.css`). `GroupForumView` keeps every state, packet, link and right and, on a phone, hands its
  five views to `groups/views/forums/HandheldGroupForumView.tsx` as the pages of one sheet instead of three windows: the lists
  are the tabs (the desktop's quick links, unread forums counted on "mine"), a strip names the list or the open forum (badge to
  the group, Settings for who may change them). Each desktop view (`GroupForumListView`, `...ThreadListView`, `...ThreadView`,
  `...ComposeView`, `...SettingsView`) branches on `useIsHandheld()` after its hooks and hands its data and handlers to its
  `HandheldGroupForum*View` twin, so a rule or packet changed there changes both. Upright one page at a time
  (`handheldForumPanes`: settings over composer over thread over threads; a covered page stays mounted and hidden), on its side
  two: threads | thread, or thread | composer / settings. Cards scroll with the pages under the last one (none for a single
  page), the actions sit in a bar at the bottom; a thread row's lock / pin / hide / report open from its "..." button, a
  message's quote / hide / report are named chips. `forumMessageLook` decides the look and the hide action as on the desktop;
  `forumMessageBlocks` sets quoted (">") lines apart, and typed text is a `<pre>` so it stays browser text. The forum rules
  in `HandheldFrames.css` (scaled desktop frame) are kept but no forum window reaches them on a phone any more.
- Phone wired creator tools (`src/css/handheld/HandheldWiredTools.css`): `WiredCreatorToolsView` hands its tab props to
  `wired-tools/handheld/HandheldWiredToolsView` (sheet, tabs as pills; "Pick in room" and the eye put it aside behind the peek bar
  until the room selection changes). The extra windows branch on `useIsHandheld()` into `HandheldWiredPage` (Back; `side` puts a
  detail page at the right on its side; `aside` puts the filters in their own column), and `WiredPagedTable` renders
  `HandheldWiredPagedList` (cards and a pager; a column's `handheld` is `'title' | 'meta' | 'action' | 'hidden'`).
- Phone collectibles (`src/css/handheld/HandheldCollectibles.css`): `CollectiblesHubView` and every tab view branch on
  `useIsHandheld()` after their hooks and hand data + handlers to `components/collectibles/HandheldCollectibles*View.tsx` twins
  (level and balances in the header, tabs as pills, tiles that open as a page or beside the list, the main action in a bottom
  bar); the reward box is a centred card (`HandheldCollectiblesRewardBoxView`).
- Phone camera (`src/css/handheld/HandheldCamera.css`): `CameraWidgetCaptureView` / `CameraWidgetEditorView` /
  `CameraWidgetCheckoutView` hand their state to `HandheldCamera*View` twins. The viewfinder is a full-screen layer whose only
  clear part is the unscaled 320 px viewfinder on whole pixels (the capture area is read from its place on screen); a finger
  inside it pans the room. Editor and checkout are frame sheets; "Clear all" is the editor's `clear_effects` action. The room thumbnail camera
  (`common/layout/HandheldMiniCameraView`) is the same layer with a clear 110 px frame; the room info steps aside while it is open,
  since a covered room is not drawn.
- Day and night hotel view (`hotelview.daynight.enabled`, default off; `src/css/hotelview/HotelDayNightScene.css`): `HotelView`
  draws `hotel-view/HotelDayNightSceneView.tsx` in place of the scene's background and side artwork (slots, drape and
  Hall of Fame stay; the avatar is left out unless `hotelview.daynight.avatar.enabled`). `src/api/hotel-view/DayNightScene.ts` is the whole schedule: one stack of pictures per half hour (sky, back
  tints, hotel, door, front / light tints with blend mode and opacity) in the pixels of the 3000 x 1185 artwork, plus the
  clickable rooms (`hotelview.daynight.rooms`, room ids). The pictures are not in the client: they live in the
  repository's `gamedata/hotelview/` folder, are uploaded to the asset server and load from `hotelview.daynight.assets.url`
  (`${asset.url}/hotelview`). On phones `HandheldHotelView` gets it as `sceneArt` in place of its backdrop and side art:
  the view's `fitted` mode scales the stage into its box (`getDayNightFit`: the focus area whole, centred, on the bottom) and
  lays a finger-sized tap area over each configured room (`getDayNightTapAreas`); the card list lets taps through
  where it shows no card (`data-scene-art`).
  On the desktop `HotelDayNightMomentPicker` (bottom right) lets a player pick the time of day (`DAY_NIGHT_MOMENTS`, one
  half hour each); the choice is kept per device in `hotelDayNightMomentStore` (localStorage) and handed to the scene as
  `slot`, over the clock. Phones have no picker and follow the clock.
  Living details (`hotelview.daynight.effects.enabled`, default on; `src/api/hotel-view/DayNightAmbience.ts` says what each half
  hour has): stars as box-shadows of three twinkling dots, a shooting star, moon, sun with turning rays (rises and sinks at the
  left), fireflies over the tints, a ghost that drifts past now and then in the night (a random one of the 16 in the sprite sheet
  `src/assets/images/hotelview/daynight_ghosts.png`, 64 x 64 cells cut out with `object-position`, a different one each pass through
  the flight's `animationiteration`; `DayNightGhost.ts` holds the cells and the pick, and mirrors number 9, the only one drawn looking right); all plain elements inside the half hour's `.octane-daynight-stack`. When the half hour changes
  to another look, the old stack stays on top and fades out (`useLeavingSlot`). Reduced motion turns the movement off.
- Hotel view Christmas decoration (scene editor switch "Christmas decoration", `christmasEnabled` on the scene: a trailing
  boolean of the landing and save-scene packets, column `hotelview_landing_settings.christmas_enabled`, default off):
  `hotel-view/HotelViewChristmasView.tsx` (mounted in `.octane-hotel-view` and as `HandheldHotelView`'s `overlay`, follows the open
  editor) starts `src/api/hotel-view/HotelChristmasScene.ts`, a see-through PixiJS canvas loaded on demand, all pixel art in the
  hotel's style (`CHRISTMAS_PIXEL` = 2 CSS px, outlines, nearest textures, whole-number resolution, `roundPixels`): falling snow in
  three depths, a string of blinking lights with icicles, a snow bank of round mounds on the scene's ground (lit from the upper
  left, shaded by slope, twinkling glints), Santa's sleigh every 45 s (the hotel's own side-view pictures in
  `src/assets/images/hotelview/christmas/santa_sleigh_{left,right}.png`, loaded as plain browser images (not Pixi's `Assets`, whose worker
  loader can be blocked; a failure is logged), nearest, at the art's
  pixel size; the reindeer were moved ahead of the sleigh, up to its runner level, on reins and the sleigh's hidden runner filled in;
  each file is a sheet of 6 running frames, legs swinging and bodies bobbing, played at 10 a second) with a soft light behind it and a gold glitter trail of pixels and sparkles from its runners, wind gusts every 32 s,
  two waving curtains of northern lights (additive columns, `christmasAuroraColumn`) and, standing in the bank at the
  sleigh's pixel size, a shaded five-tier tree with snow, a garland, blinking lights, a glowing star and presents (right).
  Pixel maps and maths are in `ChristmasScene.ts`. The view also renders an SVG filter (`HOTEL_VIEW_SNOW_CAP_FILTER_ID`) that
  `HotelViewChristmas.css` puts on the side and drape art through `:has(> .hotelview-christmas)`: snow caps on every top surface,
  found from the picture's own alpha (no pixel reads, so cross-origin art works). Reduced motion keeps it still; without WebGL
  (and in jsdom) the canvas stays empty and only the caps show. Never on the day and night hotel's layers: their cut edges
  come out as long white lines.
- Phone hotel view (`src/css/handheld/HandheldHotelView.css`): `HotelView` hands the scene, the slot content
  (`renderSlotContent`) and its editor forms to `hotel-view/HandheldHotelView.tsx`: the art as a picture across the top with the
  slots as glass cards scrolling over it (on its side scene left, cards right), a green home-room button, staff pencils opening
  the editors as a sheet. Drag-placing slots stays desktop-only.
- Phone mod tools (`src/css/handheld/HandheldModTools.css`): `ModToolsView` keeps the tracker, links and state and, on a phone,
  shows the tracker's windows as pages of one sheet (`mod-tools/handheld/HandheldModToolsView`; tabs = Start + open tools; page
  order in `api/mod-tools/handheldModPages.ts`; toggling an open window brings its page to the front). Each view branches on
  `useIsHandheld()` after its hooks into a `HandheldMod*` twin inside `HandheldModPage`; pages stay mounted while hidden;
  `ModConfirmView` / `NativeAlertView` are cards over the sheet.
- Phone housekeeping (`src/css/handheld/HandheldHousekeeping.css`): `HousekeepingPanel` hands its props to
  `housekeeping/HandheldHousekeepingView` (start list of sections under the global search, each section a page, beside the list on
  its side). The pages are the desktop's own (`views/shell/HousekeepingTabContent`); server lists, the permission matrix and the
  word filter branch into card lists (`pickHousekeepingListCardFields`); forms mark their Save row `hk-form-actions`.
- Phone achievements, mentions and build height (`HandheldAchievements.css`, `HandheldMentions.css`, `HandheldBuildHeight.css`):
  `AchievementsView` hands its data to `achievements/HandheldAchievementsView` (summary, category tiles, achievement cards; order and
  reward rules shared in `api/achievements/AchievementDisplay.ts`); `MentionsView` to `mentions/HandheldMentionsView`;
  `BuildHeightWidgetView` renders `room/widgets/HandheldBuildHeightView`, a build-tools-style drawer panel that steps aside from
  another open drawer through the drawer's `className`.
- Phone wheel of fortune (`src/css/handheld/HandheldFortuneWheel.css`): `FortuneWheelView` keeps its state, packets and spin and
  hands its wheel `stage` (shared with the desktop, so slice maths and landing are the same) to
  `fortune-wheel/HandheldFortuneWheelView` (upright as wide as the screen, on its side height-fitted at the left); the win is
  `WheelWinReveal handheld` as a centred card; the staff settings are a page (`HandheldFortuneWheelSettingsView`) over the
  still-mounted wheel, so a running spin still lands. The loading screen leaves the hotel logo off on phones (`Handheld.css`).
- Phone room settings and related windows (`src/css/handheld/HandheldRoomSettings.css`): `NavigatorRoomSettingsView` and each tab,
  `NavigatorRoomInfoView`, `NavigatorRoomCreatorView`, `NavigatorEnforceCategoryView` and `RoomFilterWordsWidgetView` branch on
  `useIsHandheld()` after their hooks into `Handheld*` twins (tabs in `room-settings/HandheldRoomSettingsTabs.tsx`, shared rows and
  cards in `HandheldRoomSettingsParts.tsx`): sheets with tabs as pills, a save-state strip from `RoomSettingsSavedEvent`, 44 px check,
  radio and person rows; the delete and category questions are centred cards with the desktop's text and packets.
- Phone chat history (`src/css/handheld/HandheldChatHistory.css`): `ChatHistoryView` keeps the links, scrolling and ignore confirm
  and hands them to `chat-history/HandheldChatHistoryView`, a tall frame sheet ending above the composer (and the keyboard), one
  sticky-headed section per room visit (`api/chat-history/ChatHistorySections.ts`) with the room's own bubbles; on its side a
  rooms list on the left scrolls to a room.
- Phone shop dialogs (`src/css/handheld/HandheldShopDialogs.css`): each catalogue dialog branches on `useIsHandheld()` after its hooks
  into a twin built from `catalog/views/handheld/HandheldShopDialogParts.tsx`: confirms (purchase, HC, club gift, marketplace tokens)
  are `HandheldShopCard`s over the shop sheet; gift wrapping, marketplace offer, HC benefits, targeted offer, special items and
  dragon adoption are `HandheldShopSheet`s with a bottom action bar; the staff catalogue manager is a scrolling `handheldSheet`.
- Phone inventory dialogs and small windows (`HandheldInventoryDialogs.css`): delete furni, trade name-scam warning and the ad
  window are centred phone cards; `ChatWidgetWindowView` hands its virtualised rows and filters to `HandheldChatWidgetWindowView`
  (a panel under the room chip, above the composer and keyboard); `ChatInputMentionSelectorView` adds `is-handheld` for a glass
  44 px list above the composer.
- Phone room extras (`HandheldRoomExtras.css`): soundboard (sheet docked over the room, pads as tiles, star = right-click), trax
  machine (songs / editor / sound-set pages, a sideways-scrolling 36 px timeline, Erase toggle), rare values, seasonal calendar and
  raid protection hand their state to `Handheld*` twins in sheets; the door, room link and finished quest are
  `common/handheld/HandheldCenterCard` cards. Phone-only sheets keep no `@keyframes` (the token test reads `0%` as a selector):
  reuse those in `index.css`.
- Phone wired editor (`src/css/handheld/HandheldWiredEditor.css`): `WiredBaseView` renders `wired/views/HandheldWiredEditorView` on
  phones: a sheet docked over the room (at the right on its side) with type icon and name, the eye, the quick menu as an action
  sheet and close; the box's own sections (`renderSections`, as on the desktop, always the Illumina style) are cards restyled by
  CSS; Save / Cancel in a bottom bar. "Pick furni in the room" and any selection toggle put the sheet aside behind the peek bar
  until Done. Variables Explorer and WIRED Link branch into `Handheld*` twins built from the wired tools' phone parts.
- Phone help & reporting (`src/css/handheld/HandheldHelp.css`): `HelpView` renders `HandheldHelpSheet` (`help/HandheldHelpParts.tsx`,
  step bar from `api/help/HelpReportProgress.ts`); the help centre and every report step branch into twins shown as pages with a
  Back / Continue bar; my reports, sanction status, the Guardians' notices and the name change are `HandheldCenterCard`s; the Habbo
  Way, safety booklet and quiz are sheets (`help/habbo-way/HandheldHabboWayViews`).
- Phone furniture widgets (`HandheldFurniWidgets.css`, `HandheldFurniDialogs.css`, views in `room/widgets/furniture/handheld/`):
  room tools (dimmer, background toner, stack height, area hide) are low glass panels (`HandheldFurniToolPanel`), the content
  windows (YouTube / Vimeo / playlist editor / wall photo / crafting, wired chest, earnings) are sheets with a bottom bar, the
  small dialogs and confirms (notes, gift, mystery box / trophy, surprise box, love lock, football gate, recolour, wired reward,
  context-menu confirms, credit exchange, rentable space, mannequin, pet / monster plant breeding) are `HandheldCenterCard`s.
  The video views pass their own player element, so the player API is unchanged.
- Phone performance (`src/api/handheld/handheldRoomRendering.ts`, wired in `App.tsx` / `useRoom.ts`): on phones the room canvas
  resolution is capped (`room.render.handheld.max_resolution`, default 2, through the renderer's `GetDesiredResolution(max)`;
  room art sits on whole CSS pixels, so a ratio-3 screen shows the same pixels from 2.25x fewer), the room is drawn at most
  `room.render.handheld.max_fps` (default 60) times a second, and not at all while an opaque full-screen phone sheet covers it
  (`useHandheldRoomCover` in `DraggableWindow`: placed sheet, not put aside, computed background opaque, so the camera viewfinder
  and dim card layers keep the room drawn). `RoomDrawGate` only skips `renderer.render`; `RoomEngine.update` and packets run
  every frame. An empty stage (no room) is cleared once and then not redrawn, on every layout. The phone glass has no backdrop
  blur by default (`--hh-blur: none`); `ui.handheld.glass.blur` puts `data-handheld-glass="blur"` on `<html>` for the frosted look.
  A hidden tab needs nothing: Pixi's ticker runs on requestAnimationFrame, which the browser stops.
- Phone groups (`src/css/handheld/HandheldGroups.css`): the creator, manager, each tab, the badge editor, members and group details
  branch on `useIsHandheld()` after their hooks into `groups/views/handheld/Handheld*` twins. Creator and manager are sheets with a
  step bar or tab pills and a bottom bar (Back / Next / Buy with price; Save calls the tab's own `closeAction`); the badge editor
  keeps a sticky live badge and layer chips; members are cards with a "..." card of the desktop actions; created, HC required and
  alerts are `HandheldCenterCard`s. The order of the own lists is `sortOrder` in `groupsOverviewStore`
  (`api/groups/GroupListSort.ts`); who may invite is `canInviteToGroup` (the server's `ownerOnlyInvitations` counts for private
  groups); the manager's Reset goes back to `openedColors` / `openedBadgeParts` of `IGroupData`.
- Phone leftovers (`HandheldLeftovers.css`, parts in `common/handheld/HandheldPageParts.tsx`): quests, daily tasks, the account /
  translation / Discord settings and the guide tool hand their state to `Handheld*` twins in one sheet (the guide tool's views
  branch into `guide-tool/views/HandheldGuideToolPages.tsx`; report is a page over the session; an eye puts the sheet aside). The
  phone shop shows an Admin cog beside the purse for staff with `acc_catalogfurni`; it flips the same `adminMode`.
- Phone versions of the last desktop-only windows, each a `Handheld*View` twin beside its desktop view (which keeps the
  state and packets and branches on `useIsHandheld()` after its hooks): first login setup (sheet), NUX offers and the room
  event editor (cards) in `HandheldOnboarding.css`; HC centre, campaign calendar (day tiles, Open = `octane.handheld.calendar.open`)
  and Octanepedia in `HandheldClub.css`; room polls, New Year resolutions (cards) and the nickname icon customiser (sheet,
  pill tabs) in `HandheldPlayerWidgets.css`; badge leaderboard, user/furni chooser (steps aside to show the room) and wired
  label settings in `HandheldRoomTools.css`; emulator stats, the furni editor (its Edit page is the desktop view reflowed)
  and the wired contract editor in `HandheldStaffTools.css`. The :about / :info (server statistics) and :octane / :client
  alerts are centred cards (`HandheldOctane*AlertView`, `HandheldAbout.css`); their texts and the server text parser are in
  `src/api/octane/OctaneAbout.ts`, shared with the desktop alerts. All six sheets are in `HandheldTokens.test.ts`.
- Games (SnowStorm and the rest) live on the CMS, not in the client: the CMS page that embeds the client (iframe `#nitro`
  on `/game/nitro`) shows a games overlay over it. The toolbar button (`game.center.enabled`), the hotel view and the friend
  bar still fire `games/toggle` / `games/show` (`games/hide` closes); `components/game-center/CmsGamesView.tsx` (renders
  nothing, mounted in `MainView`) runs `hooks/game-center/useCmsGames.ts`, which posts `octane:games-hello` to the parent once
  (the only message to `'*'`), remembers the origin of a parent that answers `octane:games-available` (messages from anything
  but `window.parent` are ignored) and posts `octane:games-toggle` / `-open` / `-close` to that origin only; the parent's
  `octane:games-state` says whether the overlay is open. Without such a parent the links open `game.center.url` (http(s),
  resolved against the client's address; empty does nothing) in a new tab. Message names and checks are in
  `src/api/game-center/CmsGames.ts`. The friend bar's game notifications stay (generic friend activity).
- Split giant views (behaviour unchanged, each piece tested). Wired creator tools: inspection value helpers
  `WiredInspectionDisplay.helpers.ts`, the typed-value commit `WiredInspectionEdit.ts`, the inspection lists
  `WiredInspectionVariables.ts`, the monitor numbers `WiredMonitorDisplay.helpers.ts`, the Manage panel
  `WiredVariableManage.helpers.ts`; hooks `useWiredInspectionSelection`, `useWiredMonitorFeed`, `useWiredCreatorToolsLinks`
  (src/hooks/wired-tools). Login: `components/RegisterDialog`,
  `ResetDialog`, `ForgotDialog`, `LoginDialogShared`, `utils/loginLocale`. Furni editor: `FurniEditorEditForm`,
  `FurniEditorEditParts`. Infostand: `InfoStandFurniParts`; wired chest: `FurnitureChest.helpers`. A component moved
  out of a view wraps its own JSX in `NativeTextTree` (the parent's tree does not reach into another component's
  markup); a test that reads a view's source text must read the files split out of it too.
- Hotel livecam (CMS page `/game/livecam`, client opened with `?livecam=<ticket>`): `bootstrap.ts` takes the ticket
  without the sign-in question; `App` sees a `livecam.` ticket (`api/livecam/LivecamStatus.ts`), mounts
  `components/livecam/LivecamView.tsx` instead of `MainView`, leaves the stored login, heartbeat and token renewal alone,
  and stops the renderer's reconnect (a ticket works once; a retry would count as a failed login). `useLivecam` follows
  the server's `LivecamStatusEvent` (10325) into the room on air; the view shows the room, every name above its avatar
  (`LivecamNameTagsView`), the chat bubbles (the server already scrambled them), a LIVE badge with a countdown and, top
  right, a clock with the hotel (`hotel.name`) and room (`LivecamClockView`). The engine's cinematic camera
  (`useLivecamCamera`; the route is worked out in `api/livecam/LivecamTour.ts`) looks at the middle of a room that fits the
  screen; a bigger one is split into islands of floor (at most 3 empty tiles between keeps them together, fewer than 4 tiles
  are left out), each toured along its top, right, bottom and left over views that floor fills to at least
  `LIVECAM_FILL` (65 %, or of the best view where the floor is too narrow), with quick hops from island to island.
  Between two rooms floor tiles sweep over the picture (`LivecamCurtainView`, `api/livecam/LivecamCurtain.ts`): the old
  room is left once they cover it, and they open when the new room's furniture is in (`useLivecamRoomReady`).
  Nothing in it takes the pointer. Server side: `polaris.hotel.livecam`, table `livecam_rooms`, `hotel.livecam.*`.
- Chat bubbles (`src/css/chat/Chats.css`): the pictures in `src/assets/images/chat/chatbubbles` are AIR's `style_*_chat_bubble_*` art and
  the numbers its regpoints (slice, margins, colour, pointer, text size). Style 0 with a known shirt colour is `.is-tinted` (picture
  `bubble_0_tint.png` over `.octane-chat-tint`); the staff star has a second picture for more than one line (`data-multiline`, set by
  `markMultiline`). 38 keeps our border (AIR's has a gap); 18, 39-53 and the soundboard bubble are our own.
- Renderer-SDK mock for Vitest: `src/octane-renderer.mock.ts`
  (aliased over `@octane/renderer` via `vitest.config.mts`).
  Hosts the explicit `OctaneLogger` mock, the `mockEventDispatcher` /
  `clearMockEventDispatcher` helpers used by hook tests, the
  `RoomSessionDoorbellEvent` stub (`mockEventDispatcher.subscribe` too, so the `useSessionSnapshots` hooks re-render
  when a test dispatches `SESSION_DATA_UPDATED`; a stubbed `getUserDataSnapshot` must return one stable object), and a long list of placeholder
  classes/enums kept around just so the `src/api/*` barrel cascade
  imports without throwing. **Grow this file when a new test needs a
  symbol; prefer real deterministic stubs over `vi.fn()`.**

## Furni names (furnidata-driven)

Furni name/description are furnidata-driven (`FurnitureData` by classname) — the
client does NOT get furni display names from the server. The 3 furni surfaces
refresh live on the window event `octane-localization-updated`: catalog
(`useCatalog.ts`), inventory (`useInventoryFurni.ts`), infostand
(`useAvatarInfoWidget.ts`). The renderer's `FurnitureDataReload` packet (header
10047) dispatches that event on server-pushed furnidata changes — no client code
needed.
