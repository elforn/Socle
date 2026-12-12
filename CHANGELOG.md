# Changelog

All notable changes to Socle are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).
Versions follow [Semantic Versioning](https://semver.org/).

---

## [1.8.5] — 2026-12-12

### Fixed
- The scaffolded `README.md` linked "Built with Socle" to
  `github.com/<your-username>/socle` — the app developer's own account, via the
  `%%GITHUB_USER%%` token. Socle is always at one address, so the link 404'd
  for every app that had not forked the library. It now points at
  `https://github.com/elforn/Socle`.
- `/contribute` told app developers to "open an issue on the Socle GitHub
  repository" without saying where. It now links to the issue tracker.

### Changed
- The scaffold CLI no longer prompts for a GitHub username. That answer was
  consumed by exactly one token — the broken README link above — so once the
  link was fixed the prompt had no remaining use. One fewer question at
  scaffold time; generated projects are otherwise identical.
- `/generate-claude`'s command table now states that it maps library commands
  to their scaffold counterparts rather than inventorying
  `scaffold/.claude/commands/`, and names the four commands there that are
  scaffold-native with no library source. The table previously described
  itself as "the record of every decision made", which read as a promise of
  completeness it does not keep.

---

## [1.8.4] — 2026-12-12

### Changed
- The scaffolded `CLAUDE.md` now states that events replay in dispatch order,
  including events dispatched in the same millisecond, and that a store test
  may reload and assert a computed result. The app template documented
  `dispatch`/`subscribe` without ever saying what order the log replays in, so
  the guarantee added in 1.8.3 was invisible to app developers. Also points at
  `occurredAt` as the field to read for display.

---

## [1.8.3] — 2026-12-12

### Fixed
- `core/strings.js` no longer persists `'en'` as if the user had chosen it.
  The old boot call `setLocale(getLocale())` wrote the fallback to
  `localStorage` on a fresh device, so "never picked a language" became
  indistinguishable from "picked English" — permanently. An app that later
  shipped a French pack, or added `navigator.language` detection, could not
  tell the two apart and would keep existing users in English. `setLocale`
  now writes only when there is a choice to record: resolving to `'en'` with
  nothing stored (a first boot, or a request for an unregistered locale)
  leaves storage untouched. An explicit switch back to English after a
  locale *is* stored still persists.
- `core/strings.js` now keeps `<html lang>` in sync with the active locale.
  Nothing set it before, so a French or Catalan app still got English
  hyphenation, font selection, `text-transform: uppercase` casing rules and
  speech synthesis. `setLocale` sets `document.documentElement.lang`, guarded
  for non-DOM environments.
- `core/store/store.js` replayed events recorded in the same millisecond in a
  random order, so state after a reload could differ from the live state that
  produced it. `getAll` returns the `events` store in primary-key order — and
  the key is a random UUID — so a `recordedAt` tie left the pair in that
  random order. A dispatch sequence as ordinary as create-then-modify could
  come back from a reload inverted. `recordedAt` is now strictly increasing
  per device (bumped by 1ms on a tie, seeded at boot from the highest stamp in
  the log), which is what its documented role as the ordering key always
  implied; `occurredAt` is untouched. Reported from a downstream app that had
  hit it in production.
- `_sortEvents`' comparator returned `-1` for both `(a,b)` and `(b,a)` when
  `recordedAt` and `deviceId` were both equal, and for any `null`-versus-named
  `deviceId` pair. An inconsistent comparator makes `Array.sort` output
  engine-dependent. It now returns `0` on a true tie and compares `deviceId`
  totally. This was not the cause of the replay bug, but it made the result
  unpredictable rather than merely wrong.
- `put` and `del` in `core/idb/idb.js` resolved on request success rather than
  transaction commit, so `dispatch` reduced and notified subscribers before
  the write was durable. If the transaction later aborted — quota being the
  realistic case over a 12-hour session — live state held an event the log did
  not. Both now resolve on `oncomplete` and reject on `onabort`. The rejection
  carries `tx.error` where IDB sets it (a request-level failure) and a real
  `Error` naming the store otherwise — on a commit-time abort both `tx.error`
  and `req.error` are empty, so the obvious `tx.error ?? req.error` would
  reject with `undefined`.
- `core/store/store-simple.js` now logs a failed persist from `setState`
  instead of dropping it. `setState` is synchronous by contract so the failure
  cannot be returned to the caller, but the write is no longer a floating
  promise whose rejection goes nowhere. Before the durability fix above, a
  commit-time failure resolved as success here, which is why it was invisible.

### Changed
- The active locale is applied at module load, from `localStorage`. The
  `setLocale(getLocale())` call in `app/main.js` is no longer needed and has
  been removed from the scaffold.

### Note for apps
The boot call is now a harmless no-op, so nothing breaks if you leave it —
but **delete `setLocale(getLocale())` and its import from `app/main.js`**,
because on a device that has never chosen a language it is the one remaining
path that stamps `'en'` into storage. Any app that set
`document.documentElement.lang` itself should drop that line too.

`navigator.languages` detection is deliberately **not** included: no app has
shipped it, and the library does not add behaviour for an unobserved problem.
The storage fix is what makes it implementable later — an app can now add it
in `main.js` by checking `localStorage.getItem('locale')` directly.

Nothing to do for the replay-ordering fix — it applies on update, and existing
events are untouched. Two things to know: `recordedAt` is no longer an exact
`Date.now()` reading (a second event in the same millisecond is stamped 1ms
later), so read `occurredAt` for anything user-facing; and events already
stored with tied `recordedAt` values keep their ambiguity, because an order
that was never recorded cannot be recovered. If you worked around the old
behaviour — pairing events by id, or restructuring tests to avoid aggregates
after a reload — you can drop that.

---

## [1.8.2] — 2026-12-10

### Fixed
- `<segmented-control>`: a label too long for its segment was clipped at
  **both ends** with no ellipsis — `Direct Elimination` rendered as roughly
  `rect Eliminat`, with nothing marking the truncation or saying which end was
  missing. Two causes: `text-overflow: ellipsis` sat on the flex container
  rather than the element whose own inline content overflows (and it is not
  inherited), and the label was a flex item with `min-width: auto`, so it
  refused to shrink below its text. Labels now truncate from the end with an
  ellipsis, and segments still share the track equally.

### Note for apps
An ellipsis appearing on a real device is a signal, not a feature: `Ép…`
identifies nothing. It means the segmented control is the wrong control for
that data — use a list or a dropdown, which show the whole label.

---

## [1.8.1] — 2026-12-10

Two fixes to `<segmented-control>`, both found by trying it against real
accents and inside a real sheet.

### Fixed
- The selected segment is now marked by an **underbar** as well as the accent
  label. Colour alone was not enough: an app sets its own accent, and across
  ten plausible brand colours the raw accent cleared 3:1 against the segment
  surface for only six of them — and colour is no cue at all to someone who
  does not separate that hue from grey. The bar is a shape, so it reads
  whatever accent you pick. It is absolutely positioned and does not move the
  label.
- Reference app: the theme picker sat flush against the bottom and side edges
  of its sheet, which made the spacing look lopsided — 13px above it, 0 below.
  The sheet is `padding: 0` because its menu rows are full-bleed, where
  touching an edge reads as intentional; a boxed control does not. It now gets
  the same inset the rows get.

### Note for apps
`<segmented-control>` carries no outer margin, like every element here —
spacing it is your layout's job. If you place it in a sheet or dialog with
`padding: 0`, give it the inset the surrounding content has.

---

## [1.8.0] — 2026-12-10

Adds `modules/ui/`, the first opinionated UI element set, and consolidates the
four separate copies of the pointer-gesture machine into one primitive in
`core/`. Also tightens the border-radius scale, which changes how every app
looks on update — see **Changed** before upgrading.

### Added
- **`modules/ui/`** — new optional module, `npx socle add ui`. One
  self-registering element per file and no barrel/index, so the build only
  bundles the elements you actually import.
  - `<swipe-row>` — swipe-to-reveal list row. `commit="tap"` (default) never
    completes the action from the swipe itself and requires an explicit tap on
    the revealed control; use it for anything destructive. `commit="release"`
    completes on crossing the threshold and releasing, for lighter reversible
    actions. `driven` hands all input to a host that already owns the gesture.
    Pairs with `withUndo()` in your own code — see `docs/swipe-row.md`.
  - `<segmented-control>` — 2–4 short mutually exclusive options on one track
    (a view filter, System/Light/Dark). Options are a data property, so the
    component owns the radio inputs and native grouping gives it one tab stop
    with arrow-key cycling.
  - `<toggle-switch>`, `<check-box>`, `<radio-option>` — wrappers around a real
    `<input>` inside a real `<label>`, so keyboard and focus behaviour is
    native. See `docs/form-controls.md`.
- **`core/pointer-gesture.js`** — `attachPointerGesture(element, handlers,
  options)`. The gesture machine `modules/gestures/` is now a thin adapter over.
  App code should keep using the `Gestures` mixin or `Gestures.attach`; this is
  for a module that needs gestures and so cannot import another module.
- `onSwipeCancel` joins the gesture vocabulary. An interrupted drag delivers no
  `pointerup`, so `onSwipe` never fires — without this, anything `onSwipeMove`
  had moved stayed stranded mid-transform. **If you implement `onSwipeMove`,
  implement `onSwipeCancel`.**
- `modules/gestures/gestures.js` now exports `LONG_PRESS_DELAY`.

### Changed
- **New token `--color-accent-text`.** Accent-coloured text at body size,
  darker than `--color-accent-dark` because text is judged at 4.5:1 where a
  mark or a border needs 3:1 — Socle's own accent is 2.72:1 on white and fails
  as a label. **If you change `--color-accent`, set this too**; it cannot be
  derived from the accent (measured against ten plausible brand colours: a
  fixed darkening fails for two in light and four in dark). See
  `docs/theming.md` → Accent-coloured text.
- `.claude/ui.md`'s segmented-control section specified `--radius-full` on both
  the track and the active segment, which stopped matching the buttons and
  cards it shares a sheet with once the radius scale tightened. It now
  describes the shipped component.
- **Border radius is tighter: `--radius-sm/md/lg/xl` go from `6/12/20/28` to
  `4/8/14/20`.** Every component using these tokens looks slightly less rounded
  after you update. To keep the old values, or any others, put them in the
  `<style>` block of your own `index.html` — it is developer-owned, so `socle
  update` never overwrites it, and it wins on cascade order:
  ```html
  <style>
    :root { --radius-md: 12px; --radius-lg: 20px; }
  </style>
  ```
  `docs/theming.md` now documents this for every token. Never edit
  `_lib/core/styles/tokens.css` directly — it is replaced on update.
- A confirmed hold now pulses `navigator.vibrate(40)` for `onLongPress` as well
  as hold-drag activation. Remove any `navigator.vibrate` call of your own from
  a long-press handler or it will double-fire.
- `modal-dialog`'s sheet handle commits a dismiss drag as soon as it moves,
  instead of after 18px. The handle has nothing tappable on it, so the wait was
  pure lag; it should feel more responsive, not different.
- Gesture handlers are collected from the instance at `connectedCallback` as
  before, and all existing handler names behave identically. No migration
  needed for app code.

### Fixed
- An interrupted swipe (`pointercancel` mid-drag) notified nothing, leaving
  moved content stranded. Now reports `onSwipeCancel`.
- `onSwipe` reported horizontal metrics (`dy: 0`, velocity from `dx`) even for a
  vertical gesture. Both `onSwipe` and `onSwipeMove` now report along the axis
  the gesture owns.
- `e.direction` was derived from `dx` in every handler, so a vertical gesture
  reported `null` for the direction it meant — and `'left'`/`'right'` for
  sideways drift it had already decided not to act on. It is now named along the
  owned axis everywhere: `'up'`/`'down'` for a vertical gesture.
- A second finger on a gesture surface fed its coordinates into the first
  finger's gesture, so a stray thumb or a pinch attempt made the drag jump.
  Moves, releases and cancels from any other pointer are now ignored; the
  browser still handles the pinch, as it always did.
- A `touch-action` set by a gesture is restored when the gesture detaches, so a
  consumer that attaches and detaches on its own state cannot leave an axis
  conceded for a gesture that is no longer there.
- `core/test-setup.js` printed Node's `ExperimentalWarning: localStorage is not
  available` once per worker process on every test run, on Node 22+. Reading the
  global at all — even `typeof localStorage` — invokes a lazy getter that emits
  it. The fake is now assigned unconditionally, which goes through the setter
  and is silent. Reported by a downstream app. Note `'localStorage' in
  globalThis` is **not** the fix: it reports true for a global that throws on
  first use, so the fake would be skipped exactly when it is needed.
- `<swipe-row>`'s selected-row background was translucent (`--color-accent-subtle`)
  and sat directly over the solid reveal colour, so a selected row bled red
  through and read muddy. Now uses the opaque `--color-accent-light`.
- Reference app: the theme picker was three hand-rolled rows with a tick; it is
  now a `<segmented-control>`, and keeps itself in sync when the theme changes
  from outside the sheet (an OS flip in system mode) rather than showing a
  stale selection on reopen.
- Reference app: deleting a goal by swipe had no undo at all, while deleting the
  same goal from its dialog did. All three lists now offer undo, and restore the
  goal's progress rather than bringing it back at 0%.
- Reference app: hold-dragging a *failed* goal moved a progress fill that was
  hidden, so nothing was visible until release.

---

## [1.7.4] — 2026-12-06

Fixes a gesture-cancellation bug reported by a downstream app (BladeNCode / Point
Capture): a pure hold-to-score surface (`onTap`/`onLongPress` only, no competing
`onSwipe`/`onHoldDragStart`) lost long presses to ordinary hand tremor during a
500ms hold.

### Fixed
- `modules/gestures/gestures.js` — `_gestureMove` (the `Gestures` mixin) and
  `onMove` (`Gestures.attach`) both gated the tracking-phase move-cancel check on
  `TAP_THRESHOLD` (18px) unconditionally, even when the component defines neither
  `onSwipe` nor `onHoldDragStart`. 18px is well within normal hand tremor and grip
  drift over a 500ms hold, so the long-press timer was cleared and the gesture
  marked `cancelled` on ordinary movement — silently dropping both `onLongPress`
  and the `onTap` that would otherwise fire on release. Added
  `LONG_PRESS_MOVE_THRESHOLD` (56px), used only in the branch where no competing
  gesture is defined; `TAP_THRESHOLD` is unchanged for components that do
  implement `onSwipe`/`onHoldDragStart`, where the tighter tolerance disambiguates
  correctly.

---

## [1.7.3] — 2026-11-22

Fixes the router for apps deployed to a GitHub Pages project page
(`user.github.io/repo-name/`) rather than a domain root. Reported against a real
deployment by a downstream app (BladeNCode / Point Assaut), which was serving its
own not-found page on every load.

### Fixed
- `core/router/router.js` — `matchRoute`/`app-router.js`'s `_route()` matched
  routes against raw `location.pathname`, so an app served under a prefix (e.g.
  `/point-assaut/`) never matched its `/` route and always fell through to `*`.
  `navigate()` pushed prefix-free paths to `history.pushState`, so in-app
  navigation appeared to work and then 404'd on the next hard reload. Added
  `setBasePath(base)` (call once in `main.js`, before `router.routes` is
  assigned, with the already-injected `__BASE_PATH__`) and `currentPath()`
  (prefix-stripped `location.pathname`, used by the router for matching).
  `navigate()` now re-adds the prefix before pushing. Routes and `navigate()`
  calls elsewhere in app code stay prefix-free — this is additive; an app at a
  domain root is unaffected. `reference-app/app/main.js` and
  `scaffold/app/main.js` now call `setBasePath(__BASE_PATH__)`.
- `reference-app/utils/build.js`, `scaffold/utils/build.js` — added an `OUT_DIR`
  environment override (defaults to `dist`) so a test can build into an isolated
  directory instead of the shared `dist/` a running Playwright `webServer` may be
  serving from concurrently.

### Added
- `reference-app/tests/e2e/base-path.spec.js`, `scaffold/tests/e2e/base-path.spec.js`
  — builds with a non-root `BASE_PATH`, serves the result under that prefix (the
  same shape as a real GitHub Pages project-page deployment), and asserts the
  router resolves `home-page` rather than `not-found-page`. This is the class of
  bug `library_tests/reference-coverage.test.js` doesn't catch — it covers
  `modules/` entry points, not `core/` features the build already substitutes
  values for but nothing previously exercised end to end.
- `core/router/router.test.js` — 13 new unit tests covering prefix normalisation
  (with/without trailing slash), the bare prefixed root, deep-path stripping, an
  unrelated path left unmangled, a same-prefix-string false positive, and the
  `navigate()` → `currentPath()` round-trip.

## [1.7.2] — 2026-11-20

Closes one of the two gaps 1.7.1's new reference-coverage test left open, and fixes
a TypeScript 7.0 deprecation warning in both generated `jsconfig.json` files.

### Fixed
- `reference-app/app/pages/not-found-page.js` — now renders `<app-header>` instead
  of a bare `<h1>`, giving `modules/app-header/app-header.js` its first
  reference-app consumer. `year-header.js` stays as the app's own richer header for
  year pages; the two aren't a duplication — `app-header` is the minimal
  title-plus-action-slot header the not-found page actually needs, not a smaller
  version of what `year-header` does. `library_tests/reference-coverage.test.js`'s
  `app-header.js:<app-header>` exemption is removed accordingly.
- `reference-app/jsconfig.json`, `scaffold/jsconfig.json`, and the matching
  migration hint printed by `npx socle update` for apps below 1.4.0 — dropped the
  `baseUrl` compiler option. TypeScript 7.0 removes it; current TypeScript already
  warns ("Option 'baseUrl' is deprecated"). The `paths` entry it supported
  (`socle/*` → `./_lib/*`) doesn't need it — without `baseUrl`, TypeScript resolves
  `paths` relative to the config file itself, which was already `.`, so this is a
  pure removal with no behaviour change.

`modules/notifications/periodic-sync.js` stays exempt — unlike `app-header`, it
isn't an unused convenience, it's structurally incompatible with the reference
app's event-log store. `reference-app/app/sw-extensions.js` already documents why:
periodic sync runs in the service worker's classic-script scope, which has no
persisted state snapshot to read (the event-log store only ever computes state by
replaying events inside the page's own `boot()`). Wiring it in here would mean
duplicating the reducer inside the service worker for one feature. It would fit a
simple-store reference app directly, since that store persists one JSON snapshot
that a classic script *can* read — worth revisiting if one is ever added.

## [1.7.1] — 2026-11-20

A downstream app correctly pointed out that `Gestures.attach` had no reference-app
consumer exercising its tap path in a real browser — the same blind spot that let
the dead `onTap`/`onLongPress` handlers ship in 1.6.0. This release closes that gap
and adds a check so it can't reopen silently.

### Added
- `library_tests/reference-coverage.test.js` — new build-time guardrail: fails if an
  exported entry point in `modules/` (a named export, a static method such as
  `Gestures.attach`, or a custom element tag) has no call site anywhere in
  `reference-app/app/`. Enforces the existing CLAUDE.md rule "every library feature
  must be used in the reference app before it is considered complete" — previously
  a stated principle with nothing checking it. Writing it surfaced two real,
  pre-existing gaps, kept as named, reasoned exemptions rather than silently fixed:
  `modules/notifications/periodic-sync.js` is wired nowhere, not even inside
  `digest-notifier.js`, its natural caller; and `modules/app-header/app-header.js`'s
  `<app-header>` has never been adopted by the reference app, which uses its own
  bespoke `year-header.js` instead. Both are feature decisions, not wiring bugs, and
  are left open for a future session rather than resolved here.

### Fixed
- `reference-app/app/components/goal-item/goal-item.js` — the fail/restore/delete
  button hand-wired `pointerdown`/`pointerup`/`click` to reproduce exactly what
  `Gestures.attach({ onTap })` already does (deferred capture, `stopPropagation` on
  `pointerdown` so the host mixin doesn't start a drag). It now calls `attach`
  directly. This is the first reference-app consumer of `attach`'s tap path, and
  `reference-app/tests/e2e/goals.spec.js` gained a test that swipes the row open and
  clicks the real button pixels — a real pointer sequence, not a synthetic
  `element.click()` — so the path the library promises now has real-browser coverage.
- `reference-app/app/pages/home-page.js` — the single-action delete-undo toast was
  hand-rolling the exact snapshot/apply/toast-with-undo sequence
  `modules/toast/undo.js`'s `withUndo()` exists for. Found by the new coverage test;
  now calls `withUndo` directly. The two-action save toast (Activity + Undo) is
  unchanged — `withUndo` only supports one action.

## [1.7.0] — 2026-11-18

A toast can carry two actions, and — separately — a toast can finally use more than half the viewport's width. The width fix is the one to read: it was silently capping every toast in every app, and apps working around it in their own CSS can drop the override.

### Fixed
- `modules/toast/toast.js` — **a toast could never be wider than half the viewport.** `#toast-container` was centred with `inset-inline-start: 50%` plus `transform: translateX(-50%)`. The transform centres the container visually, but its *layout* width stayed shrink-to-fit against the space from the 50% start edge to the end of the viewport — half the viewport — and everything inside was capped by that, whatever the app asked for.

  Measured on a 375px viewport by one of the downstream apps: a toast with a single Undo action came out 187px wide, of which **103px** was left for the message after padding and the button — about 12 characters. That app had `max-inline-size: min(90vw, 420px)` on `.socle-toast` and it was simply dead CSS; it never got the chance to apply. After the fix, the same toast measures 314px with 230px for the message, and a 31-character message renders in full on one line.

  The container now spans the viewport (`inset-inline: 0`) and centres the toast with its own `align-items: center`. Two details are load-bearing. `inline-size: auto` is required because the container is `popover="manual"` and the UA popover rules set `width: fit-content`, which re-imposes shrink-to-fit even with both insets at 0. And the `transform` had to be removed rather than merely left as redundant — against a now full-width container it would shift every toast half a viewport to the start side. `pointer-events: none` on the container was already there, so a full-width container still intercepts nothing.

  Nothing looked broken until a message was long enough to matter, which is exactly when a toast most needs the room. If your app carries a `!important` override block for toast width, you can drop it — keep only any `inset-block-end` lift you need to clear your own bottom navigation.

  A unit test cannot see this; it is computed layout, not a DOM property. The guard is [`reference-app/tests/e2e/toast.spec.js`](reference-app/tests/e2e/toast.spec.js) → "a toast is not capped at half the viewport width", which asserts at a 375px viewport that the container's layout box spans the viewport, the toast uses more than half of it, and it is on screen and centred to within a pixel. Reverting the CSS fails it (container measures 238px against an expected 375px).

### Added
- `modules/toast/toast.js` — `toast()` accepts an `actions` array alongside the existing `action`, for a toast that both points somewhere and offers a way back:

  ```js
  toast('“Gym” goal moved to Milestones', 'success', {
    actions: [
      { label: 'Go to', onClick: () => navigate(…) },
      { label: 'Undo',  onClick: () => restore(snap) },
    ],
  });
  ```

  Buttons render start-to-end in array order, so the last entry sits at the end edge — Undo belongs last. `action` and `actions` are the same mechanism at different arity (`action: x` is exactly `actions: [x]`), normalised to one internal list; **every existing `action` call site is unchanged, including its DOM structure.**

  Two is the cap: a third does not fit the width a toast actually has. Over the cap, the first two render and the rest are dropped with a `console.warn` rather than silently — a silently dropped action is a dead control the caller believes shipped, which is how a dead `onTap` shipped for a release in 1.6.0. Passing both `action` and `actions` also warns; `actions` wins. `actions: []` behaves as no action at all.

  Markup: every button keeps `.socle-toast-btn`, so `document.querySelector('.socle-toast-btn')` still finds a button at any arity. Two or more are wrapped in a `.socle-toast-actions` flex row so the toast's own message-to-actions gap does not also become the gap *between* the buttons; a single action stays a direct child, as before. Every button but the last also gets `.socle-toast-btn-secondary` — no visual difference by default, there for apps that want to de-emphasise the secondary. The `--color-accent` tint on `'info'` toasts applies to all of them.

  The swipe-to-dismiss gesture, its deferred pointer capture, the direction lock and the `touch-action` value are all untouched — the existing reasoning about capturing only on a confirmed horizontal move applies verbatim to a second button.

### Changed
- `modules/toast/toast.js` — the default duration now scales with action count: 4000ms with none, 5000ms with one (unchanged), **6000ms with two**, since two actions mean two decisions to read and make. An explicit `duration` and `duration: Infinity` keep overriding, unchanged. `update()` restarts the timer on the same default the toast was created with.
- `reference-app/` — the save-a-goal toast now carries two actions: **Activity** (opens the goal's dialog directly on its activity tab, where the event the save just wrote is listed) and **Undo** (restores the previous title for an edit, or deletes the goal the save created). This is the library feature exercised in a real app, as every feature must be. `goal-dialog.open()` takes an optional `{ tab }` so a caller can land on the activity page; `home.toast-activity` is registered in `app/strings.js` and both locale packs.
- `docs/toast.md` — documents `actions`, the per-arity durations, and a new **Width** section explaining the container rule and which parts of it are load-bearing. Also corrects a stale claim that the toast "requires `touch-action: none`" — it has used `pan-y pinch-zoom` with an explicit axis claim since the axis-ownership work, and `none` is now forbidden library-wide.

---

## [1.6.1] — 2026-11-11

Fixes a CLI guard, not library code. Nothing in `_lib/` changes and `socle update` has nothing to apply — you get this by running a newer `npx socle`.

### Fixed
- `cli/index.js` — `npx socle remove <module>` and `npx socle manage` deleted a module without warning when the only code importing it used the `socle/` alias, or lived in a directory symlinked into `app/`. The pre-removal scan that is supposed to list usages and ask for confirmation returned zero results, so the prompt never appeared. No warning, no error — the app built fine until the next bundle, which then failed on an import with nothing left to resolve to.

  Two independent causes, either one sufficient. The scan matched only the literal string `_lib/modules/<name>/`, so it could not see `socle/modules/<name>/` — the form shared code outside the app tree must use, and the form `socle update` itself tells apps to adopt. And it walked `app/` with `fs.readdirSync({ recursive: true })`, which lists a symlinked directory as an entry but never descends it, so no file inside a symlinked `app/shared` was ever read. An app with both — alias imports in symlinked shared code, which is the layout [`library_tests/socle-alias.test.js`](library_tests/socle-alias.test.js) exists to support — was unguarded twice over.

  Found while reviewing one of the fencing apps' shared-component setup, before it cost them anything. It was latent for every app that adopted the alias in 1.5.0, which is the release that made the alias the recommended way to reach `_lib/`.

  Two things to expect now. The warning lists paths *through* the symlink (`shared/capture/strip.js`), pointing at a file in the shared repo rather than the app repo — correct, but it reads oddly the first time. And the walk skips `node_modules`, `dist`, and `.git`, which a shared repo running its own test suite will have and which would otherwise be both slow to traverse and a source of false positives from dependency fixtures that mention module paths in strings.

---

## [1.6.0] — 2026-11-09

`Gestures.attach` reaches capability parity with the gesture mixin. If your app passes `onTap`, `onLongPress`, or a standalone `onHoldDragKey` to `Gestures.attach`, those handlers fire now where they previously did nothing.

### Fixed
- `modules/gestures/gestures.js` — `Gestures.attach` accepted `onTap` and `onLongPress` and never called them. The mixin implemented both; `attach` read neither, so a tap handler on a child element was a dead control with no error, no warning, and nothing in the docs to contradict it — `.claude/commands/gesture.md` actively said unrecognised keys are ignored. Reported by a downstream app that lost weeks to a list row that did nothing. `attach` now has the mixin's full gesture set: tap, long press (suppressed when `onHoldDragStart` is present, as in the mixin), swipe, hold-drag. Tap and long-press events carry `direction: null`, matching the mixin's event shape.
- `modules/gestures/gestures.js` — `Gestures.attach` no longer calls `setPointerCapture` on `pointerdown`. Capturing that early redirects `click` to the captured element and breaks clicks on interactive children — the mixin learned this and deferred capture; `attach` did not, which would have made the new tap support unusable on exactly the composite elements it is for. Capture now happens on gesture confirmation: when the hold timer fires, or when the swipe threshold is crossed. The matching `releasePointerCapture` calls on vertical cancel are gone with it — nothing is captured at that point. Touch pointers have implicit capture from `pointerdown`, so drag tracking off the element's bounds is unaffected.
- `modules/gestures/gestures.js` — `Gestures.attach` ignored `onHoldDragKey` unless a pointer hold-drag handler was passed alongside it, so a keyboard-only consumer got no `keydown` listener and no `tabindex` — the same dead-control class as the `onTap` bug, found while reviewing the fix for it. Arrow-key wiring and the `tabindex` fallback are now keyed off `onHoldDragKey` as well.

### Changed
- `modules/gestures/gestures.js` — `Gestures.attach` warns (`console.warn`) on any handler key outside `ATTACH_HANDLERS`. A misspelled handler was previously indistinguishable from a working one.
- `docs/gestures.md`, `.claude/commands/gesture.md` — document the shared capability set, correct the claim that unrecognised keys are ignored, note that `stopPropagation` on `pointerdown` affects ancestor listeners only (child clicks are unaffected), and require `ATTACH_HANDLERS` to be updated when a new gesture is added.
- `docs/gestures.md` — haptics guidance no longer implies `navigator.vibrate` is real coverage. Firefox has been a silent no-op since v79 and removed the API in v129, and it has never existed on iOS, so roughly half of Socle's primary browsers get nothing. Hold-drag activation must always carry a visible state change as well; the hold-drag example now adds a `.hold-active` class instead of calling `vibrate` by hand.

---

## [1.5.1] — 2026-11-09

Repository housekeeping only — no changes to `core/`, `modules/`, `utils/build.js`, or the scaffold. An app already on 1.5.0 gains nothing by updating.

### Fixed
- Removed a dangling entry from the library's own `memory/MEMORY.md` index, which pointed at a `project_review_findings.md` that no longer exists.

---

## [1.5.0] — 2026-11-09

### Fixed
- **A component's own `:host` rule was silently ignored, and the docs told you to write one anyway.** `core/styles/base.js` applied its defaults as a bare `:host`, and adopted stylesheets are ordered *after* a shadow root's own `<style>`. Same specificity, later origin — so the base sheet's `display: block` beat every component `:host` rule. Your CSS sat in the file, visibly doing nothing, with nothing to indicate why. The `:host` defaults are now wrapped in `:where()`, which carries zero specificity, so anything a component writes wins.

  [`docs/components.md`](docs/components.md#base-reset) was the direct cause: its *Base reset* section documented `:host { display: flex; flex-direction: column; }` as the pattern to add layout on top of the default. That example could not work. Reported by a BladeNCode fencing app after three bugs traced to it — a flex layout that rendered stacked, a full-screen overlay that could not be hidden, and a paged picker that laid out wrongly — each worked around by moving layout onto a redundant inner wrapper or escalating to `:host(:not([open]))` purely to win on specificity. Both workarounds still function and can be unwound at leisure.

  Nothing in the library depended on the old behaviour: every `core/`, `modules/`, reference-app and scaffold component uses its host as a positioning context and declares either `display: block` or nothing at all, which is why this survived to 1.4.2 unnoticed here while biting an app that tried to use `:host` as a layout container.

### Changed
- **`[hidden]` no longer carries `!important`.** It stays a bare `[hidden]` attribute selector: at one class worth of specificity it ties a rule like `.footer { display: flex }` and wins on cascade order, because adopted stylesheets come after the component's `<style>`. The effect for ordinary component CSS is unchanged, but a legitimate override no longer has to escalate to `!important` of its own — a two-class rule is now enough.

  Wrapping `[hidden]` in `:where()` was proposed alongside the `:host` change and declined. At zero specificity it loses to any single-class rule, so `.footer { display: flex }` wins and the element renders while hidden. Checked at runtime rather than by inspection: under that version five elements in the reference app alone leak — `year-header`'s two `.confirm-actions` blocks, its `#photo-change` and `#photo-remove` menu items, and `modal-dialog`'s `.handle-tabs` — two of which specificity maths by hand had missed. A hidden element that still renders is also still in the accessibility tree, so this is a correctness issue, not only a layout one.

### Breaking
- Two patterns change behaviour. Neither appears in the library, but both are plausible in an app that worked around the old sheet:

  1. **`display: … !important` on an element that also gets the `hidden` attribute.** Previously `[hidden] { display: none !important }` won on ordering; now your `!important` wins and the element renders while hidden. Drop the `!important`, or toggle the attribute from JS instead.
  2. **Relying on the base sheet's `display: block` to override a component's own `:host` rule.** That rule now applies. Unlikely to be deliberate, but it is the one real break.

  Also note any rule *above* one class — an id selector, a two-class rule — now outranks `[hidden]` and will render a hidden element. `reference-app/tests/e2e/base-styles.spec.js` walks every shadow root asserting each `[hidden]` element computes `display: none`; the same check is worth copying into an app with heavily-styled conditional UI.

  **For unit tests:** happy-dom does not resolve `:where(:host)` against the host at all — `getComputedStyle(host).display` returns `''` rather than `'block'`. Real browsers are unaffected. A happy-dom test asserting a host's default display will fail after updating; assert on the rule or move the check to Playwright. Verified in Chromium 148 and Firefox 150.

---

## [1.4.2] — 2026-11-07

### Changed
- **App-owned IDB object stores are now documented, and the docs no longer tell apps to patch `_lib/`.** [`docs/architecture.md`](docs/architecture.md#app-owned-object-stores) gains an *App-owned object stores* section, [`docs/getting-started.md`](docs/getting-started.md) gains *Custom object stores* as a third app extension point beside `utils/extra-assets.js` and `app/sw-extensions.js`, and both `/migration` commands were rewritten.

  An app needing its own object store had nowhere to put it but `_lib/core/idb/migrations.js` — and that was not the app developer improvising, it was the library's documented instruction: `docs/architecture.md` said to add a function to that array for a new store, and both `/migration` commands scaffolded directly into it (the app-facing copy explicitly said `_lib/core/idb/migrations.js`). `socle update` then replaced the file, the store disappeared, and nothing failed until a later read hit a missing store. Reported by a BladeNCode fencing app that had been re-applying a `createObjectStore` call by hand after every update.

  The answer is that an app opens its **own database**, which carries its own version counter and is never touched by an update — the pattern `modules/notifications/notification-dedup.js` already uses internally. Imports `openDB` from `_lib/core/idb/idb.js`, which was app-importable but undocumented, and so invisible as a route.

  No library code changed. An `app/migrations.js` hook composing into the library chain was proposed and declined: IndexedDB exposes one integer and one `oldVersion` checkpoint, which cannot encode two independently-evolving sequences. Numbering app migrations above the library's (or in a reserved offset range) means a later library migration is skipped on existing installs and applied on fresh ones; concatenating the two arrays shifts app positions whenever the library appends, re-running an applied app migration and skipping the new library one. Both diverge silently, which is a worse failure than the one being fixed. Separate databases make the question not arise.

### Fixed
- **`socle update` could not see a `_lib/` modification you had committed, and overwrote it without warning.** The modified-file guard ran `git diff --name-only _lib/`, which answers *what has the app changed since its last commit?* — a different question from *is this file still the one we wrote?* It now compares `_lib/` and `utils/build.js` against `_lib/.lib-manifest.json`, a `path → sha256` receipt written at the end of every `scaffold` and `update`.

  The old check caught exactly one of five cases. A committed edit read as clean. A staged edit read as clean too — `git diff` with no revision compares against the index, so `git add` alone was enough to hide it. A file the app *added* inside `_lib/` was untracked and invisible, then destroyed by the `rmSync` that precedes the copy. Outside a git repository, or on any git error, the bare `catch {}` skipped the check silently. Only an uncommitted, unstaged edit to a tracked file was ever reported — so the guard protected carelessness and missed diligence, which is backwards.

  Both known instances were committed and therefore silent: a BladeNCode fencing app lost an app-owned `localTags` object store twice, and in 1.4.0 another app lost `preserveSymlinks: true` from `utils/build.js` — a line the second guard, which had the same bug, was supposed to protect. Reported by the app that noticed the guard had flagged its *un*-patch as a false positive while having missed the real patch twice.

  Checksums are indifferent to git entirely: no repository needed, nothing to stage, and detection covers modified, deleted, and added files. Hashes come from disk **after** the CLI's own rewrites, so a custom `--color-accent` and the simple-store rename never read as local modifications. `add` and `remove` patch only their own module's entries, so neither blesses an unrelated edit. Declining the `utils/build.js` overwrite records the hash of the version Socle *would* have written — a kept customisation keeps being flagged rather than silently reading as pristine and being overwritten on a later run.

  **Projects scaffolded before 1.4.2 have no receipt and one cannot be reconstructed**, since the CLI only has its own version on disk. Their next update says verification is partial, falls back to `git status --porcelain` (which at least sees staged and untracked files), and writes a receipt at the end — so exact checking begins at the *second* update. Commit `_lib/.lib-manifest.json` along with the rest.

- `/migration` scaffolded a migration shape that does not exist — an object with `version`, `description`, and `up(db, transaction)`, where `core/idb/migrations.js` holds plain `db => {}` functions in a positional array and passes no transaction. Its step 4 also directed updating "the schema version constant in `core/idb/idb.js`"; there is no such constant, `CURRENT_VERSION` is derived from `migrations.length`. The command additionally claimed migrations run "on SW activation", contradicting the settled decision that migrations run inside `boot()` — data-layer concerns, not service-worker concerns.
- `/generate-claude` classified `migration.md` as "Copy with review", which would have flattened the app-facing command back into a path-rewritten copy of the library one. Reclassified as a deliberate divergence.

---

## [1.4.1] — 2026-11-04

### Changed
- [`docs/shared-code.md`](docs/shared-code.md) — documents that test coverage silently mis-attributes symlinked shared code. V8 reports execution against the real path of each file, which for a symlink lies outside the project root, so it never reconciles with the project-relative entry in the report: the shared files score 0% despite being fully tested, or vanish from the report entirely depending on whether `coverage.all` and `include` discovered them statically. Verified on a fixture — identical code and identical tests scored 0% through a symlink and 33% as a real directory. This is now the third argument for the submodule layout and the quietest of the three: a coverage threshold passes or fails for reasons unrelated to the tests. Reported by a consuming app that lost roughly 1,500 lines from its headline number this way.

---

## [1.4.0] — 2026-10-29

### Added
- **`socle/` — a stable, depth-independent specifier for the library.** `import { AppElement } from 'socle/core/app-element.js'` now resolves to your project's `_lib/` from anywhere, including from code outside the app tree. Relative imports keep working and remain what the scaffold generates, so this is purely additive.

  The reason it exists is that a relative specifier encodes the importing file's depth. `../../core/app-element.js` only resolves from a directory exactly two levels below one containing `core/`, which in practice means from inside `_lib/` itself — so shared components used by several apps had nowhere correct to live, and the only layout that worked was symlinking them into `_lib/`, the one directory `socle update` overwrites. That in turn needed a `preserveSymlinks: true` line added to `utils/build.js`, which the update also overwrites. A downstream app (one of the BladeNCode fencing apps) had both wiped by the 1.3.1 update and its build broke.

  The alias removes the need for that flag rather than coexisting with it: it maps to an absolute path regardless of where the importing file physically sits, so esbuild following a symlink to its real location no longer matters. Node subpath imports (`#socle/*`) were evaluated and rejected — they resolve from the symlink's real path, so the nearest-`package.json` walk climbs out of the shared repo and never reaches the app's, making them work *only* with the same `preserveSymlinks` flag, and break outright the day the shared repo gains a `package.json`.

  Wired in three places. `utils/build.js` carries the esbuild `alias` and is library-owned, so it arrives with every update. `vitest.config.js` and `jsconfig.json` are app-owned — new apps get them scaffolded, and `socle update` prints the lines for an existing app to add. The target is absolute in all three: esbuild anchors relative alias targets to the current working directory, not to the config file, so a relative target silently breaks when the build runs from elsewhere.

  Do not use `socle/` inside `_lib/`. Library code imports relatively because `_lib/` must resolve with no build configuration at all — the scaffolded app's Vitest loads `_lib/**/*.test.js` directly. `library_tests/lib-boundary.test.js` already enforces this.
- `jsconfig.json` in the scaffold — maps `socle/*` to `./_lib/*` so editors resolve the specifier. Without it the build and tests still pass but every `socle/` import shows as an unresolved module in VS Code.
- [`docs/shared-code.md`](docs/shared-code.md) — guidance for sharing code across several apps: what belongs in a shared repo (event vocabulary, pure fold functions, store-agnostic UI components), how to link it, and why the shared event vocabulary becomes a wire protocol once apps exchange logs. **None of it is enforced** — Socle is a PWA generator, not a monorepo tool. The recommendations are there because the library previously gave no guidance and symlinking into `_lib/` was the default outcome.
- `library_tests/socle-alias.test.js` — scaffolds a real app with a shared module outside its tree, symlinks it in, and builds it. Confirmed to fail with esbuild's own resolution error when the alias is removed.

### Fixed
- **`socle update` no longer downgrades a devDependency you have moved ahead of the template.** The merge was `{ ...projectDeps, ...scaffoldDeps }` with the scaffold spread last, and the only comparison was string inequality — so an app on `@playwright/test: 1.60.0` was offered `^1.52.0` and applying it went backwards. `devDependencies` is developer-owned; the template may add a package or raise a version, never lower one. A version ahead of the template is now kept and reported as `= pkg: 1.60.0 (ahead of template ^1.52.0 — keeping)` so the non-action is visible rather than silent. Reported from a downstream app (BladeNCode fencing).
- `_semverLt` mis-compared any npm range. `'^1.52.0'.split('.').map(Number)` yields `[NaN, 52, 0]`, and every comparison against NaN is false, so the major version was skipped entirely — it would claim `^2.0.0 < 1.60.0`. It now strips the leading range operator before comparing. This only affected the new dependency comparison; the existing migration gates compare bare versions and were never wrong.
- `docs/architecture.md` described `dist/` as containing copies of `_lib/` and `app/`. Both have been bundled into `main.[hash].js` since the esbuild migration; `dist/app/` holds only `icons/`.

---

## [1.3.1] — 2026-10-02

### Fixed
- `modules/modal-dialog/modal-dialog.js` — a horizontal drag inside a consumer's own shadow root changed tabs instead of being left alone, so a slotted chart with its own `overflow-x: auto` region could not be scrolled while `tabCount > 1`. `_withinHorizontalScroller` walked `parentElement` from `e.target`, but pointer events are composed and the target `.body`'s listener receives is retargeted to the **slotted node** — so the walk could never descend into the consumer's shadow tree and the bail-out silently never fired for shadow-DOM consumers. It now walks `composedPath()`, which crosses those boundaries and ends at `.body`, which is also the correct place to stop. Reported from a downstream app (Telos).

  Worth being precise about the scope: this stops the dialog fighting the consumer, it does **not** make the chart pan natively. `touch-action` still intersects down the ancestor chain, so `pan-y` removes `pan-x` from everything inside `.body` and the consumer still drives its own horizontal scrolling with pointer events — the fix is that the dialog now stays out of the way while it does.

  Only reproducible in a real browser: happy-dom does not propagate a composed event from a nested shadow root through a slot, so the first unit test written for this passed without ever reaching the handler. The integration case lives in `reference-app/tests/e2e/axis-ownership.spec.js` and was confirmed to fail before the fix; the unit tests drive `_withinHorizontalScroller` directly instead.

---

## [1.3.0] — 2026-10-01

### Added
- `core/scroll-claim.js` — a shared primitive for claiming a touch sequence from the browser. Exports `attachScrollClaim(element, claimPending)`, `dominantAxis(dx, dy)` and `CLAIM_THRESHOLD`. `dominantAxis` reports which axis a movement is ('x', 'y', or undefined while undecided) and each consumer compares against the axis it owns, so the same function serves a horizontal gesture (tab swipe) and a vertical one (the sheet's dismiss-drag). `touch-action` alone cannot stop the browser taking a gesture: on a diagonal start it can still read the drag as a vertical scroll. Stopping it requires `preventDefault()` on the first `touchmove`, which per the Touch Events spec suppresses scrolling — and therefore the fling — for the whole sequence. Pointer events cannot do this; they are passive with respect to scrolling, so only a non-passive `touchmove` listener works, and the library previously had none anywhere. Lives in `core/` rather than `modules/gestures/` so that `modal-dialog` and `toast` can use it without any module importing from another module, which would break the CLI's independent add/remove.
- `library_tests/touch-action.test.js` — build-time guardrail. Fails on any `touch-action: none` that isn't an explicit, reasoned exemption keyed by **file and selector**; fails when an element that scrolls also declares `none`, comparing base class tokens so a more specific variant (`.body.has-tabs` vs `.body`) can't slip past; and fails if a module imports from another module. Verified against both regressions it exists to prevent.

### Removed
- **Swiping the drag handle no longer changes tabs.** The handle is vertical-only now: it dismisses the sheet, and nothing else. Tabs are still reachable three ways — swipe the **body**, tap a dot, or ArrowLeft/ArrowRight — so no capability is lost, but the gesture itself is gone and any app that taught it to users should say so.

  The reason is structural, not cosmetic. Doing both jobs meant the handle owned both axes, so it had nothing to concede — and the scroll claim fundamentally requires one axis conceded, because `touch-action: none` makes `touchmove` non-cancelable and there is then nothing left to `preventDefault()`. Measured on-device: a hard horizontal flick on the handle still swallowed the next tap, and since the tab dots live *inside* the handle, the cost landed on the tap alternative to the very gesture causing it. Removing the horizontal swipe lets `.handle` declare `pan-x pinch-zoom` and claim vertical, exactly like the body does on the opposite axis.
  
  Consequences worth having: pinch-zoom works on the handle (it could not before), and the library now contains **zero** `touch-action: none` — `library_tests/touch-action.test.js` enforces an empty exemption list, so the rule no longer has a carve-out to erode. `_handleDown`/`_handleMove`/`_handleUp` also lose the four-state sentinel (`undefined`/`null`/`true`/`false`) they carried purely to serve the dual-purpose surface.

### Fixed
- **A fast swipe swallowed the next tap for ~700ms.** In a `<modal-dialog>` with `tabCount > 1`, flicking to change tab and then tapping anything within roughly 700ms did nothing; the second tap worked. The same latent bug existed in `modules/toast/toast.js` after a swipe-to-dismiss. Cause: `touch-action: none` — introduced in 1.2.4 and the thing that finally made the swipe reliable on-device — takes **both** axes. With nothing able to scroll, a flick still made Chrome start a fling, the fling had nothing to move, so it ran invisibly for several hundred milliseconds while spending the user's next tap cancelling itself. Ordinary Android behaviour (fling a list, tap to stop it) with none of its purpose or feedback.

  This supersedes the value chosen across 1.2.2–1.2.4, but not the lesson: `touch-action` must be **static CSS**, in force before any `pointerdown` handler runs. That conclusion was correct; only the value was wrong. `.body.has-tabs` and `.socle-toast` now declare `pan-y pinch-zoom` — dropping `pan-x`, which is the part that stops the compositor claiming diagonal swipes, while leaving vertical with the browser. `pinch-zoom` keeps double-tap-to-zoom disabled, so there is still no 300ms click delay on shadow DOM descendants, which is why `manipulation` was chosen in the first place. The horizontal axis is then claimed explicitly via `core/scroll-claim.js`. This is the two-part recipe Embla, Swiper, Ionic, Hammer.js and use-gesture all use; 1.2.2's `pan-y` failed because it only ever had the first half.

  Two implementation details were established on-device and are load-bearing. The axis decision uses its own **6px** threshold rather than the 18px tap/swipe one: at flick speed the first `touchmove` is already a ~50px jump, so a later decision arrives after the browser has committed and there is no earlier move left to claim on. And the listener is registered **permanently on the element**, never per-gesture in `pointerdown` — Chrome only leaves `touchmove` cancelable when a blocking listener existed as the touch sequence began. Measured on Android Chrome: registering in `pointerdown` missed the claim on a 3.2 px/ms diagonal flick (`cancelable` already `false`), while permanent registration missed none in ten at comparable speeds. Final run: 10/10 swipes kept including 7/7 diagonal starts (20–43°), 4/4 taps surviving at +462/+487/+627/+860ms after a hard flick, and native vertical flings of 252–1078ms.
- `modules/modal-dialog/modal-dialog.js` — pinch-zoom was disabled inside the body whenever `tabCount > 1`, and `modules/toast/toast.js` — pinch-zoom was disabled on every toast. `touch-action: none` suppresses all browser gestures, zoom included, so a user could not magnify dialog or toast content (WCAG 1.4.4, 1.4.10). Both now permit `pinch-zoom`, and the claim primitive never claims multi-touch sequences, so zoom survives even mid-swipe.
- `modules/gestures/gestures.js` — `Gestures.attach` set `touch-action: none` on tap-only and long-press-only targets, so a scroll that started on one of those elements was dead. Now `manipulation`.
- `modules/modal-dialog/modal-dialog.js` — `_withinHorizontalScroller` walked `parentElement` until it reached `.body`, which it never does for slotted light-DOM content, since that walk never crosses into the shadow tree. It ran on up to `<html>`, so an unrelated scroller outside the dialog could suppress the tab swipe. It now stops at the host as well.

### Changed
- `modules/modal-dialog/modal-dialog.js` — the body's vertical scrolling is **native again**. 1.2.3 added a JS `scrollTop` replication because `touch-action: none` had killed native scrolling; with `pan-y` the browser keeps that axis, so the replication is deleted along with the ~10px direction dead zone it required. Vertical scrolling now has native momentum, and a vertical drag is handed over completely rather than tracked. Reduces physical effort for long content — the 1:1 replication needed many more finger strokes to traverse the same distance.
- `modules/gestures/gestures.js` — horizontal swipe now sets `touch-action: pan-y pinch-zoom` instead of `manipulation`, which left `pan-x` with the browser and let the compositor claim diagonal swipes. Hold-drag stays permissive (`manipulation`) so the page can still be scrolled by a finger that lands on the element before the 500ms hold completes, and claims the sequence on activation instead — so the browser can no longer pan underneath a drag.
- `modules/toast/toast.js` — a vertical drag on a toast now scrolls the page. Previously `touch-action: none` blocked it, so a finger that landed on a toast could not scroll at all.
- **If you set `touch-action` in your own components, read `docs/gestures.md` → Axis ownership.** The rule is now: never `touch-action: none` on anything that scrolls, or that sits over something that scrolls. A horizontal gesture uses `pan-y pinch-zoom` and claims the axis via `core/scroll-claim.js`; a vertical one uses `pan-x pinch-zoom`. Nothing in your app breaks automatically — this is guidance, not a migration.

### Unchanged (deliberately)
- Nested horizontally-scrollable slotted content inside a tabbed dialog body still loses native horizontal panning. CSS `touch-action` intersects down the whole ancestor chain and a descendant can never loosen it, so `pan-y` strips `pan-x` from descendants exactly as `none` did. This cost is not fixed and stays documented in `docs/modal-dialog.md`.
- `tabCount`, `activeTab` and `modal-tab-change` keep their existing signatures and synchronous timing. The only API-visible change is the removed handle swipe, above.

---

## [1.2.7] — 2026-09-27

### Changed
- `modules/modal-dialog/modal-dialog.js` — tab-swipe's distance threshold is now 28% of the **sheet's** width rather than 28% of the body's content box, a consequence of the scrollbar-clearance fix below: `_bodyDown`/`_handleDown` measure `.body`, which now spans the full sheet. A swipe needs ~11% more travel to commit (measured denominator 350 → 390 at 390px, 360 → 400 on desktop); the 0.5 px/ms flick escape hatch is unchanged. Kept deliberately rather than compensated for — the denominator is now the travel actually available to the finger, since the padding is part of `.body`'s own hit area.

### Fixed
- `modules/modal-dialog/modal-dialog.js` — the body's vertical scrollbar painted *on top of* slotted content instead of beside it. `.body` is the scroll container but had no padding of its own: the dialog's inline inset lived on the `<dialog>`, so `.body`'s content box ran edge to edge and the bar — which paints at the scroll container's inline-end padding edge — landed exactly on the content (measured clearance: 0px, at both breakpoints). On overlay-scrollbar platforms nothing is reserved for the bar (`offsetWidth - clientWidth === 0`), so `scrollbar-gutter: stable` is spec'd to zero there and cannot help, and `.body` has no `part`/`exportparts`/custom-property hook, so a consuming app could not reach it to inset or thin it — every app-side workaround had to inset the *slotted content* instead, costing content width in every dialog. The `<dialog>` now keeps only its `padding-block` (`padding-inline: 0`) and the inline inset moves onto the three children (`.handle`, `.body`, `.footer`), so `.body` spans the full sheet and its own `padding-inline` is the gutter the scrollbar paints in. Verified in-browser against the reference app: slotted content does not move at all (desktop `332→692`, sheet `20→370`, unchanged), `.body` grows to the full sheet (`312→712` / `0→390`), content gains the full `--space-5` of scrollbar clearance, and horizontal overflow stays at 0. The mobile `@media` block needed no change — it only overrides the `padding-block-start`/`padding-block-end` longhands. Reported against a downstream app (Telos).

---

## [1.2.6] — 2026-09-23

### Fixed
- `modules/modal-dialog/modal-dialog.js` — with `fixedHeight = true`, the sheet's top edge visibly shifted by a few pixels when the on-screen keyboard opened or closed while switching tabs. `--dialog-block-size-cap` was defined in plain `vh`, which recomputes against the *layout* viewport — a value some consuming apps deliberately shrink under the keyboard via `<meta name="viewport" content="interactive-widget=resizes-content">`. Since the sheet is bottom-anchored, a shorter cap (keyboard open) or taller cap (keyboard closed) moved the top edge, defeating the point of `fixedHeight`. Both the mobile cap (`80vh` → `80lvh`) and the desktop cap (`min(85vh, 600px)` → `min(85lvh, 600px)`) now use `lvh`, which ignores transient UI like the keyboard. Reported against a downstream app (Telos).

---

## [1.2.5] — 2026-09-23

### Changed
- `modules/modal-dialog/modal-dialog.js` — tab-swipe (body drag) felt too easy to trigger and gave no visual feedback while dragging, once vertical/horizontal classification itself was confirmed reliable on-device (1.2.4). `TAB_SWIPE_DISTANCE_RATIO` raised from 20% to 28% of the body's width. `.body` now follows the finger live via `translateX` during the drag — mirroring the existing vertical dismiss-drag — and springs back to rest via the same `DRAG_TRANSITION`/`prefers-reduced-motion` handling on a below-threshold release. A committing release resets `.body`'s transform instantly with no animation, so it doesn't compete with the incoming tab's own entrance animation. Reported against a downstream app (Telos).

---

## [1.2.4] — 2026-09-22

### Fixed
- `modules/modal-dialog/modal-dialog.js` — supersedes 1.2.3's reactive `touch-action: none`, which still failed on-device: setting `touch-action` inside the `pointerdown` handler races Chrome's compositor thread, which makes its own gesture-ownership decision on a separate thread using whatever `touch-action` was already in effect *before* that handler runs — a value changed reactively, in response to a touch that's already begun, isn't guaranteed to apply to that same gesture. Confirmed via parallel raw `touchstart`/`touchmove`/`touchend` logging showing an uninterrupted touch stream while `pointercancel` fired anyway, and via a controlled on-device isolation test: switching to a *static* CSS class (`.body.has-tabs`, toggled in lockstep with the handle's own `has-tabs` class, exactly like `.handle`'s always-static `touch-action: none`) fixed it, with no other change. The vertical-drag `scrollTop` fallback added in 1.2.3 is unchanged and still needed — only the mechanism for applying `touch-action` changed, not the classification or scroll-replication logic.
  **Behaviour change:** this is no longer scoped to a single gesture — for as long as a dialog has `tabCount > 1`, any nested horizontally-scrollable content in the body (e.g. a chart) permanently loses native panning, not just during a swipe attempt, since CSS `touch-action` intersects down the ancestor chain and a descendant can't loosen what an ancestor restricts. A consumer with that kind of content needs its own manual scroll-replication for it (see `docs/modal-dialog.md`). Whether this also affects native text-selection-via-drag on a nested `<textarea>`/`<input>` is unverified. Root-caused on-device against a downstream app (Telos).

---

## [1.2.3] — 2026-09-22

### Fixed
- `modules/modal-dialog/modal-dialog.js` — supersedes 1.2.2's `touch-action: pan-y` fix, which turned out to only narrow the race rather than close it: a real swipe is almost never perfectly straight, so the browser could still claim it as a native vertical pan from the first sample's incidental drift, before the body's own direction classification ever ran — confirmed on-device (`horizontal: null` at the moment of `pointercancel` means `_bodyMove` never fired once). The body now sets `touch-action: none` instead, blocking native handling on both axes until JS has classified the gesture. Since a `touch-action: none` gesture can no longer hand off to native scrolling mid-touch, a drag that turns out vertical is now driven manually via `.body.scrollTop` for the rest of that gesture (same technique the drag handle has always used for its own dismiss-drag). Costs a small (~10px) dead zone at the very start of a vertical drag; horizontal commit behaviour and the nested-horizontal-scroller carve-out are unchanged. Root-caused on-device against a downstream app (Telos) via the same temporary logging approach as 1.2.2.

---

## [1.2.2] — 2026-09-22

### Fixed
- `modules/modal-dialog/modal-dialog.js` — swiping the tab body on a real touch device did nothing (only tapping a segment worked): `.body` set no `touch-action` at all, so the browser's compositor claimed the gesture natively from the first touch sample, ahead of and independent from JS — by the time `_bodyMove`'s ~10px direction classification ran, the browser had often already committed the gesture to native panning and fired `pointercancel`, which `setPointerCapture()` cannot override (it only redirects event delivery, not the browser's own gesture claim). `.body` now sets `touch-action: pan-y` for the duration of a tracked drag — claiming horizontal for JS while leaving vertical fully native — released the moment the drag ends, is cancelled, or turns out to be vertical. Still gated by the existing nested-horizontal-scroller check, so a chart or similar slotted inside the body is unaffected. Not reproducible via this library's Playwright suite (mouse-simulated drags never engage the browser's native touch-action arbitration); root-caused on-device against a downstream app (Telos) via temporary console logging in `_bodyDown`/`_bodyMove`/`_bodyCancel`.

---

## [1.2.1] — 2026-09-20

### Changed
- `modules/modal-dialog/modal-dialog.js` — the sheet variant's `max-block-size` cap lowered from `85vh` to `80vh`. Mobile browser chrome (address bar, etc.) can collapse and expand, and `vh` reflects the largest possible viewport rather than what's currently visible, so `85vh` could feel oversized once that chrome was showing. The desktop centered variant's `min(85vh, 600px)` cap is unchanged. Reported against a downstream app (Telos).

---

## [1.2.0] — 2026-09-20

### Added
- `modules/modal-dialog/modal-dialog.js` — opt-in `fixedHeight` property. When `true`, the dialog always renders at its `max-block-size` ceiling instead of shrink-wrapping to whichever tab is currently showing, so switching between tabs of very different content heights no longer visibly resizes the sheet. Defaults to `false`; every existing dialog is unaffected. `reference-app`'s `goal-dialog` now sets it (Edit is a fixed-height form, Activity's height grows with event count).

### Fixed
- `modules/modal-dialog/modal-dialog.js` — a drag starting on the drag handle's tab-row (a tap on a dot, or a swipe on the handle margin) was silently swallowed: `_handleDown` bailed out entirely for `.tab-seg` targets (breaking both dismiss and tab-swipe from that spot), and the handle margin tracked vertical movement only, with no direction classification, so a horizontal swipe there produced a tiny non-committing drag that sprang back instead of changing tabs. The handle now classifies direction from the first ~10px of movement, same as the body already did: vertical still dismisses, horizontal now hands off to tab-change, and a tap below that threshold still resolves to the tab button's own native click. Plain dismiss-drag behaviour for dialogs with no tabs (`tabCount <= 1`, the overwhelming majority) is untouched — it takes the exact same code path as before. Reported on-device (Android Chrome) against a downstream app (Telos); not reproducible via this library's Playwright suite, which only ever exercised the body-swipe path.

---

## [1.1.1] — 2026-09-20

### Fixed
- `modules/modal-dialog/modal-dialog.js` — removed the gap between tab segment dashes on the drag handle (introduced during a CSS-token cleanup right after 1.1.0); each segment's own centering padding is enough spacing on its own.

---

## [1.1.0] — 2026-09-20

### Added
- `modules/modal-dialog/modal-dialog.js` — optional tabs/paging support: set `.tabCount` (a number) and the drag handle's pill is replaced by that many segment dashes (the active one elongated), each a real `role="tab"` button so it's independently focusable and clickable rather than the purely decorative pill it replaces. Each segment's hit area is 24px square (`--space-6`) regardless of the dash's small visual size, and its `aria-label` comes from `t('modal-dialog.tab-label', { index, count })` — register the default in `app/strings.js` (see `docs/modal-dialog.md`). `.activeTab` (get/set) reads or programmatically sets the current page without dispatching an event; user-driven changes — a segment tap, ArrowLeft/ArrowRight on the segment row, or a horizontal swipe on the body — fire a bubbling, composed `modal-tab-change` event (`detail: { index }`). The body swipe deliberately sets no `touch-action` (an ancestor's restriction would suppress panning on any horizontally-scrollable content a consumer slots inside, since a descendant cannot regain permissions an ancestor withdrew) and instead disambiguates direction in JS from the first ~10px of movement, deferring entirely to any nested horizontally-scrollable descendant it detects under the drag's start point. `tabCount` of 0 or 1 renders byte-for-byte as before — this is purely additive, no existing dialog changes appearance or behaviour. Built for Telos's goal-analytics feature (a swipeable multi-page view inside the goal edit dialog), generalised for any consumer.
- `reference-app` — `goal-dialog` now uses modal-dialog's tabs to add a real Activity page (Edit / Activity) to the goal edit sheet, built from the goal's own slice of the append-only event log. Demonstrates the new tabs feature and the event log's audit-trail use case end to end.

---

## [1.0.0] — 2026-09-17

V1 complete: every item in `.claude/technical-context.md`'s Build Order through Session 11 is done. P2P (Session 12) remains deliberately deferred to V2 — the CLI already marks it `disabled: true, hint: 'coming in V2'`, and the append-only event log with `deviceId` is designed for it without requiring any schema change when it lands.

### Breaking

None. This release is a documentation and scaffold-completeness pass on top of 0.17.1, plus a real on-device bug fix in the toast module — no API changes.

**From this version on, the core API is frozen** (`AppElement`, `Store`, `Router`, IDB conventions — see `.claude/technical-context.md`'s Core API Stability Policy). New modules and additive changes remain safe; a breaking change to an existing signature now requires a major version bump and a written migration guide.

### Added
- `docs/images.md`, `docs/app-header.md`, `docs/filter-state.md` — the three shipped, CLI-installable modules (`images`, `app-header`, `filter-state`) had no dedicated documentation until now, despite being available since earlier releases. Linked from `README.md`'s docs index.

### Changed
- `modules/toast/toast.js` — `SWIPE_THRESHOLD` raised from 60px to 120px. 60 was calibrated while the touch-action bug below was still masking the gesture entirely; once fixed, 60 dismissed too easily on a real device. 120 is the on-device-confirmed value.

### Fixed
- `cli/index.js` — selecting **Filter state** in the interactive `npx socle scaffold` module picker silently did nothing; `scaffoldApp()` had no `includeFilterState` wiring at all, so the module was only ever installable after the fact via `npx socle add filter-state`. Scaffold-time selection now works like every other module.
- `CLAUDE.md` — corrected a stale description of the `toast` module referencing a `<toast-manager>` service component that no longer exists (superseded by the current standalone `toast()` function some releases ago).
- `modules/toast/toast.js` — swipe-to-dismiss did not work reliably on real Chrome for Android (in a normal tab, not just the installed PWA): `touch-action: manipulation` allowed the browser's own compositor-thread scroll-gesture arbitration to commit to native panning ahead of (or independent of) `setPointerCapture()`, firing `pointercancel` mid-drag or swallowing the gesture outright — reproducible only on-device, not in this library's happy-dom test environment. Changed to `touch-action: none`, the documented fix ([mdn/content#38468](https://github.com/mdn/content/issues/38468)). Root-caused and verified on-device against a downstream app (Telos).
- `modules/toast/toast.js` — the drag-detection logic now direction-locks like `modules/gestures/gestures.js`'s own `_gestureMove`: tracks both axes from `pointerdown`, waits for euclidean distance to cross `TAP_THRESHOLD` (18px, matching the gesture mixin's constant) before deciding anything, then only engages the horizontal drag when `dx` dominates `dy`. Previously only `dx` was checked at all, meaning a vertical swipe on a toast could still attempt a confused horizontal drag.

---

## [0.17.1] — 2026-09-16

### Fixed
- `modules/toast/toast.js` — the 0.17.0 swipe-to-dismiss fix introduced a regression: capturing the pointer immediately on `pointerdown` redirects the resulting `click` event to the toast's root element, which silently broke clicks on the action/close button (`.socle-toast-btn` is a child of the root, so its own `pointerdown` bubbles up too). Capture is now deferred until movement crosses a small threshold (10px) — the same pattern already used by the gesture mixin (`modules/gestures/gestures.js`) — so a plain press-and-release anywhere, including directly on the button, never captures the pointer at all. A genuine swipe starting on the toast body is unaffected. Reported against a downstream app (Telos) whose Playwright suite caught 4 regressed tests after updating to 0.17.0.

---

## [0.17.0] — 2026-09-15

### Added
- New `notifications` module (`npx socle add notifications`) — opt-in digest notifications for any app. Ships `<digest-notifier>` (a service component that checks on boot and app resume, firing at most one notification a day via an app-supplied `buildDigest(state)` function), `NotificationPrefs` (device-local opt-in preference), `NotificationDedup` (dedicated IDB dedup store, kept separate from the main app store to avoid a background-write race), `PeriodicSync`/`isPeriodicSyncSupported` (Chromium-only background sync registration), and `cold-launch.js` (routes a tapped notification back into the app, whether an existing tab or a fresh one). See `docs/notifications.md`. Extracted from a downstream app (Telos)'s hand-rolled implementation.
- YourYear (reference app) now demonstrates the module with a "goals in progress" digest, wired through `app/main.js`, a Settings toggle in `year-header.js`, and `app/sw-extensions.js` for cold-launch tap handling.

### Fixed
- `modules/toast/toast.js` — swipe-to-dismiss no longer requires the pointer to stay over the toast for the entire gesture. It was missing `setPointerCapture`, so a fast swipe that carried the finger past the toast's own bounds never delivered `pointerup` back to it and the dismiss silently never fired. The gesture now also follows the finger live (translate + fade) and springs back below the threshold or on `pointercancel`, instead of being a silent all-or-nothing check at release.

---

## [0.16.1] — 2026-09-12

### Added
- `utils/build.js` — new `app/sw-extensions.js` build hook, mirroring the existing `utils/extra-assets.js` pattern. Lets an app append extra code (a `periodicsync` handler, a custom push listener) to the built `dist/sw.js` as a plain classic script, since the service worker is registered without `{ type: 'module' }`. The file is optional (no-op when absent), never touched by `socle update`, and folded into the SW `CACHE_VERSION` hash so a change to it alone busts the cache. Motivated by a downstream app (Telos) whose hand-patched `utils/build.js` silently lost this logic on every `socle update`.

---

## [0.16.0] — 2026-09-12

### Added
- `core/multi-tap.js` — new `createTapCounter({ windowMs, max, onResolve })` utility that disambiguates a burst of repeated taps/clicks/keypresses into a single resolved count. Pure and DOM-free, so it composes with the gesture mixin's `onTap` (or any other input source) without being folded into it. Extracted from a downstream app (Telos) where it replaced inline tap-counting logic in a `Gestures`-mixin component with zero behavior change.

---

## [0.15.10] — 2026-08-25

### Fixed
- `core/components/update-banner/update-banner.test.js` — its `beforeEach` called `strings.js`'s `reset()` (to isolate its own `defineStrings()` fixtures per test) but never restored the registry afterward. Under vitest `isolate: false`, once this file's last test ran, `strings.js`'s shared `_locales` registry was left containing only this file's 3 fixture keys — permanently, for the rest of that worker's life — silently breaking `t()` for every real string in every test file that happened to run afterward in the same worker. This is the same bug class fixed in `core/strings.js`/`core/strings.test.js` in 0.15.9, just in a second, independent file that also called `reset()` without the matching snapshot/restore guard. Root-caused via a Telos test run where `tag-input.test.js`'s aria-label assertion failed intermittently — traced to `update-banner.test.js` running earlier in the same worker.

  Audited every other module with module-level singleton state (`core/theme/theme.js`, `modules/toast/toast.js`, `core/store/store.js`, `core/store/store-simple.js`) — none carry this risk. The bug class is specific to a module where a consuming app registers real content once via a passive import-time side effect (`app/strings.js`'s `defineStrings()` calls) that `reset()` can permanently erase; theme/toast/store have no equivalent passive registration; every test file that uses them re-establishes their own state explicitly (`boot()`, `initTheme()`, `toast()`) rather than depending on residual state from another file. Also checked `modules/toast/toast.test.js` and `modules/toast/undo.test.js`, the only other files importing anything from `strings.js`'s `reset` — both only call `defineStrings` (additive), never `reset()`, so they carry no risk either. No changes needed for any of these.

- `modules/modal-dialog/modal-dialog.js` — the bare `dialog {}` rule now sets `overflow: hidden`. Without it, the UA default lets `<dialog>` itself become a second, independent scroll container once slotted content pushes the flex layout past `max-block-size` — `.body` scrolls correctly, but the dialog element's own `scrollHeight` can also exceed its `clientHeight`, letting the fixed `.handle`/`.footer` regions drift with it instead of staying pinned. All scrolling is now forced through `.body` exclusively, matching the fixed-header/scrollable-body/fixed-footer layout the 0.9.x scroll-containment work already established.

### Added
- `core/test-helpers.js` — new `guardSingleton(snapshot, restore)` helper wrapping the `beforeAll`/`afterAll` snapshot-restore boundary in one call, so a test file that resets a shared singleton module no longer hand-rolls the boilerplate. `core/strings.test.js` and `update-banner.test.js` both now use it instead of duplicating the pattern.
- `library_tests/singleton-reset-guard.test.js` — new automated consistency check: fails if any `core/`/`modules/` test file imports `reset` from `core/strings.js` without also importing `_snapshot`/`_restore` from it. Turns this regression class into a build-time catch instead of an intermittent test failure discovered by a consuming app.

---

## [0.15.9] — 2026-08-18

### Fixed
- `core/strings.js` / `core/strings.test.js` — `strings.test.js`'s `reset()` calls (added in 0.15.4 to fix locale leaking between its own test cases) permanently wiped a consuming app's real `defineStrings()` registrations when a test suite ran with vitest `isolate: false`. `app/strings.js`'s registration is a one-time ES module side effect; if `strings.test.js` happened to run afterward in the same worker, its `afterEach(reset())` cleared the shared `_locales` registry and nothing ever repopulated it, so every `t()` call for the rest of the worker fell back to the raw key. Surfaced by Telos as an intermittent `import-text-dialog.test.js` failure. Fix: `strings.js` gains test-only `_snapshot()`/`_restore()` helpers; `strings.test.js` snapshots `_locales` in `beforeAll` and restores it in `afterAll`, so its per-test `reset()` cycle no longer leaks past the file. `reset()`'s own behavior for real callers is unchanged. New `core/strings.fixture.js` (ships alongside `strings.test.js`, same precedent as `core/test-setup.js`) simulates a consuming app's registration for the regression test.

---

## [0.15.8] — 2026-08-11

### Fixed
- `modules/modal-dialog/modal-dialog.js` — `aria-label` is now removed from the `<modal-dialog>` host element after being forwarded to the inner `<dialog>`. The host is a role-less custom element; per the ARIA-in-HTML spec, `aria-label` is prohibited on elements with no ARIA role, and axe-core's `aria-prohibited-attr` rule (Lighthouse "Elements use prohibited ARIA attributes" audit) flags every instance. The label was always on the wrong element — the inner `<dialog>` (which carries an implicit `role="dialog"`) is the correct bearer. **Behavior change:** external selectors querying `modal-dialog[aria-label]` after mount will no longer match. App code should never rely on a `_lib/` element retaining a forwarded attribute post-connect.

### Changed
- `core/styles/tokens.css` — `--color-text-muted` increased contrast in both themes: light `#AEAEB2` → `#9C9CA0` (~2.7:1 on white, up from 2.32:1); dark `#636366` → `#6A6A6E`. Still clearly muted relative to `--color-text-secondary`.

---

## [0.15.7] — 2026-08-03

### Tests
- `core/sw.test.js` (new) — behavioral unit tests for the `sw.js` fetch event handler using `vm.runInNewContext` to simulate a SW environment. Covers: navigate-mode POST to the share-target path writes to the share-inbox cache and returns a 303 redirect (the real-device code path that was previously untested); navigate-mode POST with a file attachment caches the file entry; cors-mode POST (the in-page `fetch()` path covered by Telos e2e) as a regression guard; GET navigate does not touch the share-inbox; non-root `BASE_PATH` resolves the share-target path correctly. A `TestResponse` shim in the test file normalises `Response.redirect`'s requirement for absolute URLs in Node (browsers accept relative paths) without touching `sw.js`.

---

## [0.15.6] — 2026-08-03

### Fixed
- `core/sw.js` — Share Target POST handler now correctly intercepts real OS share-sheet invocations. The handler was unreachable in practice because the `mode === 'navigate'` branch ran first; a share-sheet launch is a top-level navigation so `event.request.mode` is `'navigate'`, causing the generic navigate branch to win and serve the cached homepage, silently discarding the share payload. The fix moves the Share Target POST check before the navigate check. A comment on that block documents the ordering constraint and the reason it must stay first. **Why the test suite didn't catch this:** the existing coverage (Socle L7 session + Telos e2e) POSTs via an in-page `fetch()` call, which is always `mode: 'cors'`/`'same-origin'`, never `'navigate'` — so those tests exercised the POST-handling logic directly without ever competing with the navigate branch. A new static ordering test in `library_tests/sw-assets.test.js` encodes the constraint and will catch a future reordering; navigate-mode behaviour itself cannot be covered by a `fetch()`-based unit test and must be verified on a real device after each release.

---

## [0.15.4] — 2026-08-01

### Fixed
- `core/strings.test.js` — added `afterEach(() => reset())` to mirror the existing `beforeEach`. Without it, tests that call `setLocale('fr')` left the locale set for the rest of the worker's lifetime. Consuming apps running with `isolate: false` (shared workers for speed) could see locale-leaking flaky failures in unrelated test files that assert English strings without ever touching locale.

---

## [0.15.3] — 2026-07-31

### Removed
- `modules/sync/sync.js` — `exportSlice(payload)` removed. The function was added in 0.14.11 for a Telos slice-handoff feature that has since moved to a plain-text export living entirely in Telos's own app code. No Socle code calls it; it was never listed in the sync module's public API in CLAUDE.md; and the project removes dead code rather than carrying it speculatively. The `compress: false` flag on its `data.json` ZIP entry was there specifically to preserve `navigator.share()`'s transient user activation — a constraint that was always Telos-specific and that no longer applies now that the caller is gone. `exportData`, `importData`, `downloadExport`, `readImportFile`, `previewImport`, `applyReplace`, and `applyMerge` are unaffected.

---

## [0.15.2] — 2026-07-31

### Fixed
- `modules/sync/sync.js` — `downloadExport` now declares its Blob as `application/octet-stream` instead of `application/zip`. Android's download manager maps `application/zip` to its canonical extension and appends it, turning `export.telos` into `export.telos.zip`. `application/octet-stream` has no canonical extension so the `download` attribute's filename is preserved as-is. Note: the `File` object constructed for `navigator.share({files})` in app code still legitimately needs `application/zip` (required by the share API's file-type safelist) — that is a separate constraint and unaffected by this change.

---

## [0.15.1] — 2026-07-31

### Fixed
- `modules/sync/sync.js` — `exportSlice` now passes `compress: false` for its `data.json` ZIP entry (stored, method 0). Previously the entry was deflated, which caused `CompressionStream` / `Response.arrayBuffer()` to cross the task queue and expire the transient user activation that `navigator.share()` requires — resulting in a `NotAllowedError` even when `navigator.canShare()` had returned `true`. `exportData` (full backup) is unaffected; its `data.json` entry remains deflated.

---

## [0.15.0] — 2026-07-31

### Added
- `modules/sync/zip.js` — `zipEntries(entries)` / `unzipEntries(zipBytes)`: minimal hand-rolled ZIP writer and reader using native `CompressionStream('deflate-raw')` / `DecompressionStream('deflate-raw')`. Supports multiple entries with per-entry compression control (`compress: false` for already-compressed content such as images). Includes a standard CRC-32 lookup-table implementation. No external dependencies.

### Changed
- `modules/sync/sync.js` — all exports now produce standard ZIP files instead of the custom SCLE+gzip binary format. `exportData` writes a multi-entry ZIP containing `data.json` (events + blob metadata, deflated) and one `images/<id>` entry per blob (stored uncompressed). `exportSlice` writes a single-entry ZIP containing `data.json`. Import paths (`importData`, `previewImport`, `readImportFile`) now detect ZIP by `PK\x03\x04` magic bytes. The legacy JSON import path is unchanged. `downloadExport` now sets `type: 'application/zip'` on the download blob, enabling Android share sheet compatibility.

### Breaking
The SCLE binary format is replaced by ZIP in both `exportData` and `exportSlice`. Files exported by earlier versions cannot be imported. The legacy JSON format (pre-SCLE) remains importable.

---

## [0.14.12] — 2026-07-29

### Added
- `modules/filter-state/filter-state.js` — `FilterState(storageKey, shape)`: localStorage-backed filter persistence helper. Shape declares fields by kind (`string`, `set`, `enum`, `boolean`); `load()` deserializes and validates (invalid enum values reset to default, bad types fall back gracefully), `save(state)` serializes and removes the key when all fields are default, `clear()` removes the key, `isActive(state)` returns true when any non-boolean field is non-default. Boolean fields (e.g. `panelExpanded`) are persisted but do not count toward `isActive()`.
- `modules/toast/undo.js` — `withUndo({ getSnapshot, apply, restore, message, undoLabel? })`: captures a snapshot, runs `apply()`, then shows a toast with an undo action that calls `restore(snapshot)`. If `apply()` throws the error propagates and no toast is shown. Returns the toast handle. Eliminates the snapshot→mutate→`toast(msg, 'info', {action})` triple repeated across pages.

---

## [0.14.11] — 2026-07-29

### Added
- `modules/sync/sync.js` — `exportSlice(payload)`: wraps an arbitrary JS object into the standard SCLE binary envelope (magic bytes + gzip, same format as `exportData`) as a single `simple:state` event, with no blob section. Designed for simple-store app handoffs where there is no IDB event log to pull from. `previewImport` and `applyMerge` consume the output unchanged.
- `core/sw.js` — Share Target POST handler: intercepts `POST ${BASE_PATH}share-target`, reads `title`, `text`, `url`, and zero-or-more `files` from the multipart form data, stores them into a dedicated `share-inbox` Cache Storage bucket (index key `pending`, file content under `file-N` keys), and returns a 303 redirect to `BASE_PATH`. App manifest must declare `share_target` with `method: 'POST'`, `enctype: 'multipart/form-data'`, and `params.files[0].name: 'files'`.
- `core/share-inbox.js` — `readShareInbox()`: consume-once reader for the share-inbox cache. Returns `{ title, text, url, files: [{ name, type, blob }] }` or `null` if nothing is pending. Deletes the cache entry on read so a share is not re-applied on subsequent app launches.

---

## [0.14.10] — 2026-07-25

### Reverted
- Reverted the 0.14.9 toast-over-modal attempt (`modal-open` event + toast re-raise handler). A `<dialog>.showModal()` dialog lives in the top layer and always paints above every popover and all z-index content — verified in Firefox and Chromium — so re-raising the toast's popover can never beat an open modal dialog. The handler was dead code and the `modal-open` event had no working consumer. `modules/toast/toast.js` and `modules/modal-dialog/modal-dialog.js` are restored to their 0.14.8 state.

---

## [0.14.9] — 2026-07-25

### Fixed
- `modules/toast/toast.js` + `modules/modal-dialog/modal-dialog.js` — a toast shown before a modal opened was buried behind the dialog. Both use the top layer (toast via a manual `popover`, modal via `<dialog>.showModal()`), which stacks in call order, and the toast only re-raised itself inside `toast()`. `modal-dialog` now dispatches a `modal-open` event on `show()` (mirroring `modal-close`), and the toast module lazily hooks a one-time document listener that re-raises the container above the dialog whenever a toast is currently shown.

---

## [0.14.8] — 2026-07-25

### Changed
- `modules/modal-dialog/modal-dialog.js` — increased mobile sheet `padding-block-end` from `var(--space-1)` to `var(--space-2)` (plus safe-area).

---

## [0.14.7] — 2026-07-25

### Changed
- `modules/modal-dialog/modal-dialog.js` — tightened mobile sheet spacing: `padding-block-start` → `var(--space-2)`, `padding-block-end` → `calc(var(--space-1) + var(--safe-area-bottom, 0px))`, `.footer` `margin-block-start` → `var(--space-1)`.

---

## [0.14.6] — 2026-07-25

### Changed
- `modules/modal-dialog/modal-dialog.js` — reduced `padding-block-start` on the mobile sheet variant from `var(--space-6)` to `var(--space-4)` so the drag handle sits closer to the top edge. Desktop centered dialog is unchanged.

---

## [0.14.5] — 2026-07-25

### Fixed
- `modules/modal-dialog/modal-dialog.js` — regression from 0.14.3: `display: flex` on the bare `dialog` selector overrode the UA stylesheet's `display: none` default, causing all dialogs to render on page load and remain visible after `.close()`. Moved `display: flex` and `flex-direction: column` into `dialog[open]` so visibility is again gated on the native `open` attribute. All other scroll-containment properties (`.body` flex sizing, `flex-shrink: 0` on handle/footer, `max-block-size` caps) are unaffected. Test updated and a regression guard added asserting the bare `dialog` rule never sets `display`.

---

## [0.14.4] — 2026-07-25

### Added
- `scaffold/utils/build.js` + `reference-app/utils/build.js` — optional `utils/extra-assets.js` hook. After the icon asset block, the build attempts a dynamic import of `utils/extra-assets.js`; a missing file is a silent no-op. If the file exports `extraAssetDirs` (array of project-root-relative paths), each existing directory's files are appended to the SW precache asset list and the directory is `cpSync`'d into `dist/` at the matching path. `utils/extra-assets.js` is deliberately outside the scaffold template so `socle update` never overwrites it, making it the correct home for app-specific build extensions (e.g. font directories). `build.test.js` extended with three extra-assets test cases (absent file, declared dir present, declared dir missing). Docs updated in `getting-started.md`.

---

## [0.14.3] — 2026-07-25

### Changed
- `modules/modal-dialog/modal-dialog.js` — restructured `<dialog>` into a fixed-header / scrollable-body / fixed-footer flex layout. The default slot is now wrapped in a `<div class="body">` (`flex: 1 1 auto; min-block-size: 0; overflow-y: auto; overscroll-behavior-y: contain`) between `.handle` and `.footer`. Both `.handle` and `.footer` gain `flex-shrink: 0`. The mobile sheet variant gets `max-block-size: 85vh`; the desktop centered variant gets `max-block-size: min(85vh, 600px)` so overflow behaviour is explicit and consistent in both modes. Dialogs with content taller than the viewport now scroll only the body region; the handle and footer buttons remain fixed and reachable. No behaviour change to open/close, backdrop dismiss, swipe-down-to-dismiss, or footer-collapse logic.

---

## [0.14.2] — 2026-07-24

### Fixed
- `core/sw-manager/sw-manager.js` — `onBackup` property on the `<sw-manager>` element is now passed through to `repairInstallation` during auto-repair, so apps can set `swm.onBackup = async () => { … }` to export data before a loop-triggered cache clear

---

## [0.14.1] — 2026-07-24

### Fixed
- `core/store/store-simple.js` — `migrate` returning a Promise now throws immediately (`store-simple migrate must be synchronous`) instead of silently writing a Promise object to IDB
- `core/store/store.js` — a thrown `migrate` error now resets `_db`, `_state`, `_reducer`, and `_deviceId` before rethrowing, so the store is fully unusable after a failed boot (consistent with `store-simple`)
- `core/sw-manager/sw-repair.js` — replaced `.then` chain with `try { await … } catch {} location.replace()` for consistency with the rest of the async function
- `core/sw-manager/sw-manager.js` — added comment on `notifyUpdate` documenting the false-positive case where a rapid successive deploy within the loop window also triggers repair

---

## [0.14.0] — 2026-07-23

### Added
- `core/store/store-simple.js` `boot()` — accepts optional `migrate?: (state) => state`. Called synchronously after `initialState`/stored-state merge, before `_db` is set (preserving the set-last invariant). If the returned object differs by reference, the migrated state is written to IDB immediately after `_db` is set. Thrown errors propagate out of `boot()` so a broken migration halts startup visibly. Use for one-time field renames, schema shape changes, or data cleanup at boot.
- `core/store/store.js` `boot()` — accepts optional `migrate?: (state) => state | Promise<state>`. Called after event replay and after `_db` is set, so the function may call `dispatch()` to write corrective events that will replay on subsequent boots. If the returned object differs by reference, the in-memory state is updated immediately.
- `core/sw-manager/sw-repair.js` — new module exporting four functions for SW loop detection and installation repair:
  - `recordControllerChange()` — writes `socle:swReloadAt` timestamp to sessionStorage; called automatically by `sw-manager` on every SW-triggered reload.
  - `isUpdateLoop()` — returns `true` if an update notification arrives within 15 s of a SW reload (signature of a poisoned-cache update loop).
  - `clearLoopMarker()` — removes the sessionStorage key.
  - `repairInstallation({ basePath, onBackup?, checkServer? })` — verifies server reachability (skip when called from loop detection, since connectivity was just confirmed), runs an optional async `onBackup` callback (non-fatal), then clears all SW caches, unregisters all SWs, and calls `location.replace(basePath)`. Export from your app's sync/settings page and supply `onBackup` to trigger a data export before clearing.
- `core/sw-manager/sw-manager.js` — the `controllerchange` handler now calls `recordControllerChange()` before reloading (apps no longer need a `sessionStorage.setItem` in `main.js`). Each `updateAvailable` notification now checks `isUpdateLoop()`; when a loop is detected it calls `clearLoopMarker()` and `repairInstallation({ basePath, checkServer: false })` automatically.

---

## [0.13.3] — 2026-07-20

### Changed
- `modules/modal-dialog/modal-dialog.js` — the `.footer` wrapper now collapses to no layout box (no margin, no height) when nothing is slotted into the `footer` slot, so action-sheet / menu dialogs no longer get an unwanted gap at the bottom. A `slotchange` listener toggles `hidden` on the wrapper based on `assignedNodes({ flatten: true }).length`, checked on connect and on every change; `[hidden]` collapses via the base stylesheet's `[hidden] { display: none !important; }` rule. Dialogs that do slot footer content are unaffected

---

## [0.13.1] — 2026-07-19

### Changed
- `modules/modal-dialog/modal-dialog.js` — the sheet's `.handle` is now a full-width, `min-block-size: var(--touch-target)` flex grab zone that carries the pointerdown and `touch-action: none`, enlarging the swipe-to-dismiss hit target from the 36×4px pill to a reliably grabbable band above the slotted content. The visible pill is unchanged — rendered as a centered `::before` using `--color-border` / `--radius-full` — as is the `--space-4` spacing to the content. Gesture JS is unchanged (it already listens on `.handle`)

---

## [0.13.0] — 2026-07-18

### Added
- `modules/modal-dialog/modal-dialog.js` — swipe-down-to-dismiss on the sheet's `.handle` (mobile / ≤600px only). Pointerdown on the handle captures the pointer, records start Y, and disables the dialog transition; per-drag `pointermove`/`pointerup`/`pointercancel` listeners are added on down and removed on up/cancel (mirrors the gesture library's lifecycle). The dialog follows the finger downward via inline `transform: translateY()`; upward drags clamp to rest. Release commits when dragged past 25% of sheet height **or** flicked down faster than 0.5 px/ms — the sheet animates to `translateY(100%)` then `close()` on `transitionend` (with a 350ms `setTimeout` fallback), routing through the native `close` event to `modal-close` exactly like every other dismissal path. Below-threshold releases spring back to rest with the existing `cubic-bezier(0.32, 0.72, 0, 1)` easing. `prefers-reduced-motion` skips the follow-transform and slide-out: a past-threshold release closes immediately, a below-threshold release resets. `pointercancel` and a close by any other route (backdrop, native) tear the drag down cleanly; `show()` clears any leftover inline transform so a prior drag can never leave the sheet mis-positioned. The `_justOpened` backdrop guard and the `show()`/`close()`/`modal-close`/aria-label public contract are unchanged; the centered desktop dialog is unaffected (the handle is `display: none` above the breakpoint and the gesture is gated on `matchMedia('(max-width: 600px)')`)
- `docs/modal-dialog.md` — module doc covering the bottom-sheet variant, drag-to-dismiss, and scroll containment; linked from README

### Changed
- `modules/modal-dialog/modal-dialog.js` — the dialog now sets `overscroll-behavior-y: contain` so an overscroll inside the sheet never chains to the page's root scroller or triggers native pull-to-refresh, and the `.handle` sets `touch-action: none` so a handle drag is fully owned by the pointer handlers. Containment lives on the dialog element only — `document.body`/`documentElement` overscroll is left to the consuming app

---

## [0.12.0] — 2026-07-17

### Added
- `modules/reorder/reorder.js` — `Reorder.attach(container, options)`: drag-to-reorder controller ported from the three hand-rolled copies in the reference app. Manages the ghost clone, accent insert line, edge auto-scroll (100px/14px), drop-index maths, and keyboard reorder; returns a `detach()`. Consumer-initiated (listens for a bubbling `dragStartEvent` carrying `{ element, startX, startY }` rather than installing its own pointerdown, so it composes with the gesture library). Single-list (`onMove(from, to)`) and cross-section (`sections` + `onMoveSection(fromSection, from, toSection, to)`) modes. No-change drops (`from === to || from === to - 1`, same section) are skipped. Keyboard reorder uses `from + 2` down / `from - 1` up. Registered as a CLI module (`npx socle add reorder`)
- `docs/reorder.md` — full module doc; linked from README (Toast doc also linked)

### Changed
- `modules/toast/toast.js` — the toast container is now a manual popover (`popover="manual"` + `showPopover()`), rendering in the top layer above any open `<dialog>`. Re-shown on every `toast()` call so it stays above a dialog opened after it; fixes the Undo/action button being unclickable behind a modal backdrop on desktop. Feature-detected — falls back to the fixed-position container where the Popover API is absent

---

## [0.11.0] — 2026-07-16

### Added
- `core/app-element.js` — auto-cleanup helpers: `listen(target, type, handler, options?)` (`addEventListener` + recorded removal, byte-for-byte equivalent to a manual pair — same options object identity, `{capture}` supported) and `watch(key, callback)` (store `subscribe` + recorded unsubscribe). Both return a removal function for mid-life use. `disconnectedCallback` replays removals after `unsubscribe()` and clears the records — reconnection starts clean. Not for per-gesture dynamic listeners (pointermove/up added on pointerdown), which keep manual management
- `docs/components.md` — `listen`/`watch` API reference and updated subscribe/unsubscribe guidance

---

## [0.10.0] — 2026-07-16

### Added
- Scaffold `utils/build.js` — emits `dist/404.html` as a copy of the built `index.html` so static hosts (GitHub Pages) serve the app for deep links; the client router resolves the route
- Scaffold `utils/build.js` — `version.json` now includes `buildHash` (the SW cache hash); written after the hash is computed so apps can display a build identifier without importing it into app code
- `core/dom/sync-children.js` — `syncChildren(container, items, tagName, assign, { getId, getElId })`: keyed child reconciliation, the library's render primitive for lists. Reuses existing children matched by id (moved, not recreated — identity, focus, and internal state survive reorders), creates missing ones, removes leftovers, appends in `items` order. `assign` runs before append so property setters fire pre-connect. Matches by `el.dataset.id` (default, managed automatically on created elements) or a custom `getElId` for elements that carry their id on an assigned property
- `docs/components.md` — "Rendering lists — syncChildren" section

### Fixed
- `library_tests/scaffold-parity.test.js` — the `%%BASE_PATH%%` index.html assertion sliced from the `writeFileSync` call, but the 404.html change moved the substitution into a `const indexHtml` built before the write; the slice missed the `.replaceAll` and the test failed against correct code. Now anchors on the `indexHtml` assignment

---

## [0.9.20] — 2026-06-22

### Added
- `modules/toast/toast.js` — extended API: `toast(message, type, { duration, action })` with action button, configurable duration, `duration: Infinity` for persistent toasts (auto-adds `×` close button), and `const { dismiss, update } = toast(...)` return handle
- `modules/toast/toast.js` — `update({ message, type })` mutates the live toast in place and restarts the auto-dismiss timer — eliminates the "dismiss then show a new one" flash for in-progress → complete transitions
- `modules/toast/toast.js` — swipe-to-dismiss (left or right, 60px threshold)
- `modules/toast/toast.js` — pause on hover and focus: auto-dismiss timer pauses while the toast is hovered or focused, resumes with the remaining time on leave
- `modules/toast/toast.js` — fade-out exit animation on dismiss using `--duration-fast`; replacement by a new toast is instant to avoid two toasts being visible simultaneously
- `docs/toast.md` — full feature doc and API reference

### Changed
- `modules/toast/toast.js` — default auto-dismiss duration changed from 3000ms to 4000ms to match the ui.md spec ("auto-dismisses after 4 seconds")
- Scaffold CLI — toast module selection now generates a demo card with Info and "With action" buttons in the home page
- `modules/toast/toast.js` — action button contrast: `'info'` toasts use `--color-accent` for the action button (6.2:1 contrast); `'success'` and `'error'` toasts use `inherit` to meet WCAG AA at 4.5:1+

---

## [0.9.16] — 2026-06-18

### Fixed
- `modules/modal-dialog/modal-dialog.js` — `show()` now uses `setTimeout(0)` instead of `requestAnimationFrame` to clear the `_justOpened` guard. On Android Chrome the synthetic click from the touch that triggered `show()` fires after a rAF but before a macrotask, so the guard was already cleared when the click arrived — the backdrop handler fired and immediately closed the dialog. A `setTimeout(0)` is guaranteed to run after all pending input tasks including that synthetic click.

### Added
- `modules/modal-dialog/modal-dialog.js` — `show(focusEl = null)` accepts an optional element to focus after the dialog opens. `showModal()` asynchronously grabs focus to the first focusable element; passing `focusEl` overrides that inside the same `setTimeout(0)` callback so callers don't need their own double-rAF workaround.

---

## [0.9.15] — 2026-06-17

### Fixed
- `modules/gestures/gestures.js` — both the mixin (`_gestureUp`) and `Gestures.attach` (`onUp`) now call `e.preventDefault()` on `pointerup` when a swipe completed. On Samsung Android Chrome, the browser can still apply double-tap disambiguation to the synthetic `click` that follows a swipe even with `manipulation` set on all elements, because disambiguation state is tracked at the gesture level. `preventDefault()` on `pointerup` suppresses that synthetic `click` at the source, so no element anywhere on the page receives a delayed or double-tap-required click after a swipe. Taps and hold-drag gestures are unaffected — `preventDefault` is only called when `phase === 'swipe'`.

---

## [0.9.14] — 2026-06-17

### Fixed
- `modules/gestures/gestures.js` — `Gestures.attach` now sets `touch-action: manipulation` on the inner gesture element instead of `pan-y`. The shadow DOM boundary breaks touch-action inheritance, so the inner element received plain `pan-y` regardless of the host's `manipulation` value. `pan-y` leaves double-tap-to-zoom detection active, causing any subsequent `click` event (even on unrelated page elements) to be delayed 300–500ms or require two taps. `manipulation` disables the disambiguation. Vertical scrolling is unaffected because browsers only pan natively when a container is actually scrollable.

---

## [0.9.13] — 2026-06-17

### Fixed
- `scaffold/utils/build.js` and `reference-app/utils/build.js` — `%%BASE_PATH%%` tokens in `index.html` are now substituted at build time via `.replaceAll('%%BASE_PATH%%', BASE_PATH)`. Previously the substitution was applied to `sw.js` and `manifest.json` but not `index.html`, causing the `<link rel="manifest">` href to be written literally as `%%BASE_PATH%%manifest.json` on non-root deployments.

---

## [0.9.12] — 2026-06-16

### Fixed
- `modules/gestures/gestures.js` — swipe and hold-drag now set `touch-action: manipulation` on the host element instead of `pan-y`. `pan-y` propagates down to shadow DOM descendants via the touch-action intersection algorithm, causing the browser to apply 300ms double-tap-to-zoom disambiguation on any revealed action button — `pointerdown` fires immediately but `click` is delayed 1–3 seconds. `manipulation` suppresses that disambiguation. Horizontal swipe detection is unaffected because browsers only pan-x when a container is actually horizontally scrollable.
- `reference-app/app/components/goal-item/goal-item.js` — action button now listens on `pointerup` (fires immediately on finger-lift) with a `click` keyboard-only fallback (`e.detail === 0`), ensuring instant response on both touch and keyboard.

---

## [0.9.11] — 2026-06-14

### Fixed
- `core/sw.js` — `version.json` passthrough now uses `new URL(event.request.url).pathname.endsWith('/version.json')` instead of `event.request.url.endsWith('/version.json')`. The previous check always failed when the cache-busting `?_=<timestamp>` query string was present (added in v0.9.8), causing the SW to cache each unique timestamped URL under a key that was never hit again, and preventing Playwright from intercepting the network request in E2E tests.

---

## [0.9.10] — 2026-06-14

### Fixed
- `reference-app/tests/e2e/update-flow.spec.js` and `scaffold/tests/e2e/update-flow.spec.js` — `routeFutureVersion` now uses a regex (`/\/version\.json/`) instead of an exact string to match the intercepted URL. The cache-busting `?_=<timestamp>` query parameter added in v0.9.8 caused Playwright's string route to miss the request, so the version mismatch was never detected and the update banner never appeared in tests 2–4.

---

## [0.9.9] — 2026-06-14

### Added
- `core/store/store.js` and `core/store/store-simple.js` — new `setRuntimeState(key, value)` export. Identical to `setState` but skips the IDB write and notifies subscribers unconditionally (bypassing the old === new equality guard). Use for session-only flags such as `updateAvailable` that must not survive a page reload. The unconditional notification ensures re-delivery works even when the value is already `true` in restored state.

### Fixed
- `core/sw-manager/sw-manager.js` — switched from `setState` to `setRuntimeState` for all `updateAvailable` writes. In simple-store apps, `setState` persisted `updateAvailable: true` to IDB; on the next session `boot()` restored it into `_state`; when sw-manager then called `setState('updateAvailable', true)` again the equality guard in `_notify` saw no change and fired no subscribers — the update banner never showed even though a new SW was waiting.

---

## [0.9.8] — 2026-06-14

### Fixed
- `core/sw-manager/sw-manager.js` — Layer 1: `register().then()` now checks `registration.installing` directly before attaching the `updatefound` listener. Previously, if `updatefound` fired during `boot()` (the browser detects the new SW before `main.js` completes), the event was missed and the update banner never appeared.
- `core/sw-manager/sw-manager.js` — Layer 2: `version.json` fetch now appends `?_=${Date.now()}` to bust CDN caches (e.g. GitHub Pages/Fastly serves version.json with `Cache-Control: max-age=600`). `cache: 'no-store'` only bypasses the browser's own cache, not upstream CDNs.

---

## [0.9.7] — 2026-06-14

### Fixed
- `core/store/store-simple.js` — `boot()` now sets `_db` only after `_state` is fully loaded from IDB. Previously, a `setState` call arriving after `openDB` resolved but before `get()` returned would write an empty object to IDB, silently destroying all stored data. This race could be triggered by `<sw-manager>` being upgraded from static HTML before `boot()` completed.
- `core/store/store-simple.js` — `setState` now no-ops when `_db` is null (called before `boot()` completes). Previously it called `put(null, ...)` which produced an unhandled `TypeError`.
- `scaffold/index.html` and `reference-app/index.html` — `<sw-manager>` removed from static HTML. It is now created programmatically in `app/main.js` after `await boot()` completes, eliminating the SW update race condition in simple-store apps.
- `scaffold/utils/build.js` and `reference-app/utils/build.js` — `__BASE_PATH__` is now injected at build time via esbuild `define`, replacing the `base-path="/"` HTML attribute substitution that was removed when `<sw-manager>` moved to JS.

### Added
- `core/store/store-simple.test.js` — two regression tests for the SW update race condition: one verifying that `setState` before `boot()` leaves IDB untouched, one confirming that `setState` after `boot()` adds a key without wiping other stored data.
- `scaffold/tests/e2e/update-flow.spec.js` — IDB data-survival test: writes a marker directly into the simple store's state, triggers the update banner, reloads, and asserts the marker survived. Applies to simple-store apps only; event-log store apps can remove it.

---

## [0.9.6] — 2026-06-13

### Fixed
- `core/styles/tokens.css` — `--color-on-dark`, `--color-on-dark-muted`, and `--color-on-dark-dim` now have dark-theme overrides (`rgba(0,0,0,0.80/0.60/0.12)`). In dark mode the update banner background inverts to `#F5F2EE` (light); without these overrides the text and dismiss button remained white and were invisible.

---

## [0.9.5] — 2026-06-13

### Fixed
- `reference-app/tests/e2e/update-flow.spec.js` and `scaffold/tests/e2e/update-flow.spec.js` — dynamic `import('./_lib/core/store/store.js')` broke with the bundled build (no `_lib/` in `dist/`). Replaced with `page.route('/version.json', ...)` to intercept the version check and trigger Layer 2 detection naturally. Test 4 (reload) also calls `page.unrouteAll()` before the reload so the banner does not reappear on the reloaded page.

### Added
- `library_tests/scaffold-parity.test.js` — E2E spec parity checks: verifies scaffold contains exactly the 5 expected infrastructure specs, enforces byte-for-byte identity on `install.spec.js` and `update-flow.spec.js`, and guards `update-flow.spec.js` against reverting to dynamic `_lib/` imports.

---

## [0.9.4] — 2026-06-13

### Added
- `npx socle update` now also updates `utils/build.js` (library-owned infrastructure) and syncs `package.json` devDependencies. Both steps show a diff and ask for confirmation before writing. A commit command and `npm install` reminder are printed when devDependencies change.
- `scaffold/vitest.config.js` and `reference-app/vitest.config.js` — `_lib/**/*.test.js` added to the `include` pattern so library unit tests run in scaffolded apps. Changes to app code that break library internals are caught at test time.

### Changed
- Build pipeline replaced with esbuild: `utils/build.js` now bundles and minifies `app/main.js` and all `_lib/` imports into a single hashed ESM file with a source map. `dist/` no longer contains `_lib/` or `app/` directories — all JS is bundled. `tokens.css` is inlined into `index.html` as a `<style>` block. SW cache list shrinks from 50+ files to bundle + manifest + icons only.
- `utils/` is now library-owned (same update rules as `_lib/`). Developers who need custom build behaviour will see a confirmation prompt before `socle update` overwrites it.

### Fixed
- `modules/sync/sync.test.js` — static named import of `dispatch` threw a `SyntaxError` at module load time in simple-store apps. Changed to a destructured access from `import * as Store`, with `it.skipIf(!dispatch)` on the four tests that seed data via dispatch.
- `cli/index.js` — `store-simple.test.js` was renamed to `store.test.js` during scaffolding and update but its internal import path (`./store-simple.js`) was not patched to `./store.js`.

### Migration notes (for projects upgrading from ≤ 0.9.3)
`socle update` from 0.9.4 handles `utils/build.js` and `package.json` devDependencies automatically. If upgrading manually:

1. Copy the new `utils/build.js` from the [Socle scaffold](scaffold/utils/build.js) into your project.
2. Run `npm install` to pull in `esbuild`.

---

## [0.9.3] — 2026-06-12

### Added
- `core/theme/theme.js` — dark/light/system theme utility: `initTheme()`, `setTheme()`, `getTheme()`, `onThemeChange()`. Call `initTheme()` once in `app/main.js` before `boot()`. Reads `localStorage` for a persisted preference, falls back to `prefers-color-scheme`. System mode reacts to OS changes at runtime.
- `core/styles/tokens.css` — `[data-theme="dark"]` block with a full warm-dark palette. All colour tokens are automatically overridden; no component changes required. `color-scheme: light dark` added to `:root` so native controls (scrollbars, date pickers) adapt to the active theme.
- `scaffold/index.html`, `reference-app/index.html` — anti-FOUC inline script in `<head>` that sets `data-theme` synchronously before the first paint, eliminating a light flash when loading in dark mode. Two `<meta name="theme-color">` tags with `media` attributes replace the single tag so the browser chrome matches the active OS preference.
- `scaffold/app/main.js` — `initTheme()` call (first call in `main.js`, before `setLocale` and `boot`).
- `cli/index.js` — `THEME_COLOR_LIGHT` (`#F5F2EE`) and `THEME_COLOR_DARK` (`#1C1C1E`) added to `buildTokenMap`; used by the scaffold to populate `<meta name="theme-color">` tags with the correct default values.
- `library_tests/scaffold-tokens.test.js` — `%%THEME_COLOR_LIGHT%%` and `%%THEME_COLOR_DARK%%` added to required-placeholder list.
- `reference-app/app/components/year-header/` — theme picker: new sheet accessible from the app menu with System / Light / Dark options, current preference shown inline. Uses `onThemeChange` to keep the label in sync.
- `reference-app/tests/e2e/theme.spec.js` — 7 E2E tests: initial load, dark/light switch, label update, persistence across reload, FOUC prevention, system fallback.
- `core/theme/theme.test.js` — 18 unit tests covering all exported functions, OS change listener, idempotent init, and listener subscribe/unsubscribe.

### Fixed
- `reference-app/app/components/year-header/year-header.js` — `@media (prefers-reduced-motion: reduce)` block was targeting `.menu-sheet` and `.header-img`, neither of which exists in the component. Corrected to `dialog[open]` and `dialog::backdrop` where the animations are actually defined.

### Migration notes (for projects upgrading via `npx socle update`)
`_lib/core/theme/theme.js` and the dark token block in `tokens.css` are applied automatically by the update command. Two manual steps are required to activate the feature:

1. **`app/main.js`** — add at the top:
   ```js
   import { initTheme } from './_lib/core/theme/theme.js';
   ```
   Then call `initTheme()` as the first statement in the file (before `setLocale` and `boot`).

2. **`index.html`** — replace the single `<meta name="theme-color">` tag with:
   ```html
   <meta name="theme-color" content="#F5F2EE" media="(prefers-color-scheme: light)" />
   <meta name="theme-color" content="#1C1C1E" media="(prefers-color-scheme: dark)" />
   ```
   And add this inline script immediately after, still in `<head>`:
   ```html
   <script>
     (function() {
       var t = localStorage.getItem('theme');
       var dark = t === 'dark' || (t !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches);
       document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
     })();
   </script>
   ```
   Without this script the app works but flashes the light theme briefly on hard reload in dark mode.

---

## [0.9.2] — 2026-06-08

### Fixed
- `scaffold/playwright.config.js` — hardcode test server port to 4321 (matching the reference app) instead of `%%PORT%%`. Using the dev server port for E2E tests caused a port conflict when the dev server was already running.

---

## [0.9.1] — 2026-06-08

### Fixed
- `cli/index.js` — `updateLib()` now re-applies the `store-simple.js` → `store.js` rename for simple-store apps after updating `_lib/core`. Previously the event-log `store.js` silently overwrote the renamed simple store file, breaking apps that selected the simple store at scaffold time.
- `cli/index.js` — added `_semverLt()` utility and a version-gated migration block structure in `updateLib()` for future releases.

### Added
- `.claude/commands/upgrade.md` — new `/upgrade` library skill: guides the library developer through implementing migration handling in `updateLib()` before each release (automated changes + manual steps printed at end of `npx socle update`). Library-only; never copied to scaffold.

---

## [0.9.0] — 2026-06-07

### Added
- `core/store/store-simple.js` — simple state store: plain object snapshot persisted to IDB on every `setState` call, no event log, no reducer, no migrations. Selected at scaffold time via CLI. Implements the same `subscribe`/`unsubscribe`/`getState`/`attachBlob`/`getBlob`/`deleteBlob`/`reset` API as the event-log store plus sync-compatible `getAllEvents`/`getAllBlobs`/`importEvents` methods so the sync module works with both stores.
- `modules/sync/` — binary export/import format: SCLE magic (4 bytes, uncompressed) + gzip-compressed payload containing events JSON and raw image bytes. Replaces the previous JSON format. ~33% smaller than base64 JSON; peak import memory holds one image at a time instead of all. Legacy `.json` exports remain importable — format is detected by magic bytes.
- `modules/sync/` — sync module now compatible with both the event-log store and the simple store. Simple-store exports produce a `simple:state` event wrapping the current state snapshot; import restores it to IDB without touching in-memory state (reload required, same contract as event-log import).
- `cli/index.js` — `npx socle cert`: interactive cert wizard that asks whether to use shared certs (`~/.socle-certs/`) or project-specific certs, runs `mkcert`, and adds a `dev:https` script to the project's `package.json`. HTTPS is now opt-in — new scaffolded apps start without `dev:https` and gain it by running this command.
- `cli/index.js` — `ensureDevHttps(pkgPath)`: exported helper that adds a `dev:https` script derived from the existing `dev` script; idempotent; used by the cert wizard.

### Changed
- `modules/sync/sync.js` — `exportData()` now returns `Uint8Array` instead of a JSON-serialisable object. `downloadExport()` first arg is now `Uint8Array`. `readImportFile()` returns `Uint8Array` for binary files or a parsed object for legacy JSON. `importData()` accepts either.
- `scaffold/package.json`, `reference-app/package.json` — `dev:https` removed from scaffold default; new apps add it via `npx socle cert`. Reference app keeps the script (cert was already set up).
- `reference-app/app/components/year-header/year-header.js` — file input accept changed to `.youryear,.json`; export filenames use `.youryear` extension.

### Added
- `core/router/app-router.js` — page entry fade-in: `<app-router>` adds a `.enter` class to every newly mounted page element; the class triggers a `_routerFadeIn` keyframe (opacity 0→1) using `--duration-normal` and `--ease-out` tokens via an adopted stylesheet on the router shadow root
- `core/styles/tokens.css` — `--color-accent-subtle: rgba(232, 130, 74, 0.10)` added for hover and selected surface tints; `--font-family` changed from system stack to `'Onest', 'Helvetica Neue', Arial, sans-serif` (humanist grotesque, variable Latin, ~16 KB, optimised for low-DPI mobile); `--font-size-subheading` bumped from 17px to 18px
- `reference-app/index.html`, `scaffold/index.html` — Google Fonts `<link>` for Onest variable font (`wght@100..900`); body gains a subtle radial gradient (`rgba(232,130,74,0.06)` at top centre) and an SVG noise texture overlay at 4% opacity for depth
- `library_tests/scaffold-tokens.test.js` — HP_IMAGES_IMPORT, HP_IMAGES_CSS, HP_IMAGES_SECTION, HP_IMAGES_SUBSCRIBE, HP_IMAGES_UNSUBSCRIBE tokens added to the required-placeholder list
- `core/components/update-banner/update-banner.test.js` — two new tests: `--update-banner-height` is set on `documentElement` when the banner is shown; it is removed when dismiss is clicked. `requestAnimationFrame` is stubbed synchronously in `beforeEach` so height updates are asserted in the same tick
- `modules/app-header/app-header.test.js` — extended coverage: title renders inside `<h1>`, slot is inside `<h1>`, `margin-block: 0` present in styles, named `action` slot present, `padding-block-start` uses `--safe-area-top`
- `docs/sw-update-flow.md` — `--update-banner-height` layout integration section: documents when the property is set/removed, how app-header consumes it, and the pattern for any future sticky/fixed component that must sit below the update banner

### Changed
- `modules/toast/toast.js` — restyled as pill toasts: `--radius-full` border-radius, elevated shadow, `--font-weight-medium`; info toast uses `--color-action-dark` dark background with `--color-on-dark` text; `prefers-reduced-motion` block added
- `reference-app/app/pages/home-page.js` — section heading colour swapped to `--color-accent` (was `--color-text-muted`); edit button colour swapped to `--color-text-muted` (was `--color-accent`) for better visual hierarchy
- `reference-app/package.json`, `scaffold/package.json` — vitest upgraded from `^3.2.0` to `^4.1.0`

- `modules/modal-dialog/` — `<modal-dialog>` responsive component: renders as a bottom sheet on mobile (≤600px) with slide-up animation and a handle pill; renders as a centered card on desktop with fade-in; `show()` / `close()` API; `modal-close` event (`bubbles`, `composed`); default and footer slots; `_justOpened` guard prevents gesture-triggered opens from immediately dismissing via backdrop click; `aria-modal="true"`, `aria-label` forwarding from host attribute to inner `<dialog>`, `aria-hidden="true"` on decorative handle
- `modules/app-header/` — `<app-header>` component: sticky header with default (title) and `action` slot for right-side controls; `padding-block-start` accounts for `--safe-area-top` so it clears device notches and dynamic islands
- `modules/toast/` — `toast(message, type)` function: creates temporary DOM notifications (`info`, `success`, `error`); auto-dismisses after 3 s; fixed container with safe-area-bottom padding; container created once and reused; `<toast-manager>` service component subscribes to `_toast` store state and renders toasts
- `modules/images/` — `compressImage(file, { maxWidth, quality })`: canvas-based JPEG compression via `OffscreenCanvas`; returns a `Blob`; defaults `maxWidth: 1200`, `quality: 0.8`; no DOM element required
- `cli/prompt.js` — interactive terminal selector: `multiSelect(title, items)` and `singleSelect(title, items)`; supports disabled items with hint text; raw TTY mode with arrow-key navigation; falls back to sequential readline prompts when stdin is not a TTY
- CLI — `npx socle add <module>`: copies module from library into `_lib/modules/`, updates `lib-version.json`; validates module name and checks for existing installation before copying
- CLI — `npx socle remove <module>`: scans `app/` for import references to the module, warns if found and requires confirmation, removes `_lib/modules/<module>/`, updates `lib-version.json`
- `scaffold/app/pages/home-page.js` — full forms card: text input, textarea, radio group, toggle switch, tab panel, modal demo via `<modal-dialog>`, toast on save; `<app-header>` added to `scaffold/index.html`
- `scaffold/_modules/` — per-module scaffold pages generated when module is selected at scaffold time: `gestures/app/pages/gesture-page.js` (hold-drag bar demo), `sync/app/pages/sync-page.js` (export/import), `images/app/pages/images-page.js` (compress-and-store)
- Scaffold `app/main.js` — six new module tokens (`%%SYNC_IMPORT%%`, `%%GESTURE_IMPORT%%`, `%%IMAGES_IMPORT%%`, `%%SYNC_ROUTE%%`, `%%GESTURE_ROUTE%%`, `%%IMAGES_ROUTE%%`) replaced at scaffold time based on selected modules
- YourYear reference app — toast notifications on goal save and goal delete; `home.toast-goal-saved` and `home.toast-goal-deleted` keys in EN, FR, and CA locale packs

### Changed
- `modules/gestures/gestures.js` — `onHoldDragKey(direction)` support added to both the mixin and `Gestures.attach`: Arrow keys automatically drive hold-drag interactions; library handles wiring and cleanup so every hold-drag component gets keyboard parity without app-layer code; `Gestures.attach` auto-sets `tabindex="0"` on elements that lack it when hold-drag handlers are present
- `modules/gestures/gestures.js` — `navigator.vibrate?.(40)` moved from app layer into the library; fires automatically on hold-drag activation; apps no longer call this themselves
- `reference-app/app/components/goal-dialog/goal-dialog.js` — refactored to use `<modal-dialog>` as shell; removed ~60 lines of duplicate responsive CSS and the `_justOpened` / `pointerup` backdrop workaround; dispatches `goal-saved`, `goal-cancelled`, `goal-delete` as before
- `reference-app/app/components/goal-item/goal-item.js` — `onHoldDragKey` method added; `_onKeyDown` simplified to delegate to it; manual `navigator.vibrate` call removed (now in library)
- `reference-app/app/components/year-header/year-header.js` — year photos compressed before storage via `compressImage({ maxWidth: 1200, quality: 0.8 })`
- CLI module selection — gestures is now an opt-in choice at scaffold time (was always included); sequential y/N prompts replaced with interactive `multiSelect` terminal UI

### Fixed
- `reference-app/app/components/year-header/year-header.js` — image flash on navigation: `data-has-image` attribute and `--year-header-height` CSS variable are now set synchronously before `await Store.getBlob()`, so layout reserves image-mode space immediately; the stale-year guard (`this._year !== year`) remains sufficient for race conditions; also added `prefers-reduced-motion` blocks for `menu-sheet` and `header-img` animations; removed `:host` CSS transition that was re-triggering on every compact/expand state change
- `reference-app/app/components/goal-item/goal-item.js` — `prefers-reduced-motion` blocks added suppressing celebrate, celebrating, and peek-hint animations
- `cli/index.js` — HP_IMAGES_IMPORT, HP_IMAGES_CSS, HP_IMAGES_SECTION, HP_IMAGES_SUBSCRIBE, HP_IMAGES_UNSUBSCRIBE tokens were absent from `buildTokenMap`, causing the images section to be silently omitted from scaffolded home pages when the images module was selected
- `core/components/update-banner/update-banner.js` — added `button:focus-visible` outline; `prefers-reduced-motion` block added for the slide-down animation
- `core/styles/tokens.css` — `--color-success` darkened from `#3D9A6E` to `#317B58`; the previous value gave ~3.2:1 on white (WCAG AA requires 4.5:1 for body text); new value achieves 5.1:1
- `core/components/update-banner/update-banner.js` — restored `position: fixed` so the banner anchors to the viewport and the `translateY(-100%)` slide-in animation works correctly; the surrounding layout system (`--update-banner-height` on `documentElement`) already assumes fixed positioning
- `core/components/update-banner/update-banner.js` — applied safe-area inset correctly: `padding-block-start: calc(var(--space-2) + var(--safe-area-top))` so the banner clears device notches and its reported `offsetHeight` (used for `--update-banner-height`) is accurate on notched devices
- `core/components/update-banner/update-banner.js` — banner action buttons reduced to `min-block-size: 32px`; compact notification bar context warrants a deliberate below-40px exception
- `modules/app-header/app-header.js` — `<span class="title">` changed to `<h1 class="title">` with `margin-block: 0` to suppress UA default heading margins that don't receive the global `* { margin: 0 }` reset inside shadow DOM
- `modules/app-header/app-header.js` — `--update-banner-height` coupling: added `margin-block-start: var(--update-banner-height, 0px)` (pushes header below fixed banner in document flow) and `inset-block-start: var(--update-banner-height, 0px)` (aligns sticky threshold to match); both default to `0px` when banner is absent
- `modules/app-header/app-header.js` — `min-block-size: 44px` (magic number) replaced with `var(--touch-target)`
- `scaffold/app/pages/home-page.js` — `legend` and hidden radio inputs changed from physical `width: 1px; height: 1px` to logical `inline-size: 1px; block-size: 1px`; three `min-block-size: 44px` hardcoded values replaced with `var(--touch-target)`
- `modules/images/images.test.js` — constructor `mockImplementation` calls changed from arrow functions to regular functions; Vitest v4 invokes constructor mocks via `new impl(args)` which fails with arrow functions
- `modules/toast/toast.js` — success toast text colour changed from `--color-text-inverse` to `--color-text-primary`; `--color-text-inverse` (white) on `--color-success` (#3D9A6E) gives ~3.43:1, which fails WCAG AA for body text

### Added
- CLI — `cli/index.js`: `npx socle <app-name>` scaffolds a new app; prompts for app name, short name, description, GitHub username, sync module selection, and accent colour; copies `scaffold/`, `core/`, and selected `modules/` into a self-contained project directory with all `%%TOKEN%%` placeholders substituted
- CLI — `npx socle update`: checks for locally modified `_lib/` files (requires git), prompts for confirmation before overwriting, replaces `_lib/core/` and installed modules from the library source, preserves the project's customised `--color-accent` value across the update
- `package.json` — `bin: { "socle": "./cli/index.js" }` wires the CLI entry point for `npx` distribution
- `docs/updating.md` — new doc covering the `_lib/` update flow, `lib-version.json` schema, and what is and isn't replaced by `npx socle update`

### Fixed
- `scaffold/package.json`, `reference-app/package.json` — `dev:https` script now uses `--listen tcp:0.0.0.0:3000` instead of `--listen 3000`; the previous form bound only to loopback, blocking access from mobile devices on the local network

### Added
- PWA installability — `reference-app/app/icons/icon.svg`: YourYear icon, a 300° progress arc with a gap at the bottom centre; dark background (#1C1C1E), orange stroke (#E8824A); designed to remain readable at 48×48px
- PWA installability — `scaffold/app/icons/icon.svg`: rotated arc (gap at top, light background #F2F1EE, charcoal stroke #2C2C2C) — open bowl metaphor for a project ready to be built
- `reference-app/manifest.json` — `icons` array with SVG icon at 192×192 and 512×512, purpose `any maskable`; `scope: "/"` added; `theme_color` and `background_color` set to `#1C1C1E`
- `scaffold/manifest.json` — matching icons structure with `%%TOKEN%%` placeholders; `scope: "%%BASE_PATH%%"` added
- `reference-app/index.html` — `theme-color` meta tag updated to `#1C1C1E` to match manifest (controls Android status bar colour in installed PWA)
- `reference-app/tests/e2e/install.spec.js` — 3 automated Playwright tests: manifest reachable with required fields, icon URL resolves, SW registration state is valid; manual install checklist retained as comments
- `scaffold/tests/e2e/install.spec.js` — synced to match reference-app (was stale with manual-only version)
- `TODO.md` — PWA capabilities table: 24 capabilities across 5 categories with support matrix for Chrome Android, Firefox Android, Chrome iOS, Firefox iOS, and implementation status

### Fixed
- `reference-app/utils/build.js` — `cacheHash` now includes `manifest.json` and `index.html` content; previously changes to those files produced an identical SW (304 Not Modified) and were never picked up by the update mechanism
- `scaffold/utils/build.js` — same cacheHash fix applied (mirror of reference-app)
- `reference-app/utils/build.js` — `index.html` was read twice (once for cacheHash, once for processing); now reuses the already-read `indexContent` variable

### Added
- `modules/sync/` — new optional module: `exportData()` serialises the full event log and all blobs to a JSON payload; `importData()` merges events and images idempotently (duplicate IDs skipped); `downloadExport()` triggers a browser file download; `readImportFile()` reads and parses an uploaded JSON file; year-scoped export via `eventFilter` only includes events and images referenced by that year's events
- `core/store/store.js` — `getAllEvents()`, `getAllBlobs()`, `importEvents(events)` added to support the sync module; these are the only safe entry points for bulk read/write outside the event-sourced dispatch cycle
- `core/strings.js` — `t(key, params)` now supports `{placeholder}` substitution for dynamic strings (e.g. `t('sync.export-year', { year: 2026 })` → `'Export 2026'`)
- YourYear reference app — sync menu in year-header: Export this year, Export all years, Import from file; import shows a confirm dialog with event and image counts on success or a localised error message on failure
- YourYear reference app — `sync.*` string keys in EN, FR, and CA locale packs
- Unit tests — `modules/sync/sync.test.js`: 17 tests covering export, import, blob scoping, year-scoped filtering, deduplication, and error handling
- Unit tests — `year-header.test.js`: 5 new tests for sync section (button presence, export year label accuracy, label update on year navigation)
- E2E tests — `sync.spec.js`: 12 tests covering sync menu items, export download and JSON validity, year-scoped export correctness, import error/success states, duplicate import idempotency, and full export→clear→import→reload round-trip

### Changed
- `core/store/store.js` — `attachBlob()` and `deleteBlob()` are now `async`, consistent with `getBlob()` and all other store functions (TD-01 resolved)
- `core/store/store.js` — event sort logic extracted into a private `_sortEvents()` helper, eliminating duplicated sort expression between `boot()` and `getAllEvents()`
- `year-header` — image overlay and progress strip colours in photo mode are now CSS custom properties (`--image-overlay-edge`, `--image-strip-bg`, `--image-strip-fill`) defined on `:host`, replacing hardcoded `rgba()` values
- YourYear home-page — tab bar removed; Capstone, Milestones, and Wow sections are now direct children of `<main>`
- Scaffold `playwright.config.js` — webServer command now includes `--single` flag for SPA mode; without it non-root paths return 404 on first visit, blocking SW install and breaking all SW-dependent E2E tests
- Scaffold `app/main.js` — `setLocale(getLocale())` call added before `boot()` so the locale stored in `localStorage` is applied on page load

### Fixed
- `update-banner` — reload button contrast: `color: white` on `--color-accent` (#E8824A) gave ~2.6:1 (WCAG AA fail); replaced with `--color-text-primary` (~7.2:1)
- YourYear year-header import dialog — `aria-modal="true"` added on `<dialog>`; `role="alert"` added on status message element; reload/cancel button order corrected (primary action first)
- YourYear year-header — export year button label now updates when navigating to a different year (was rendered once at mount and then frozen)
- YourYear year-header — year-scoped export now only includes blobs referenced by events in that year (previously exported all blobs regardless of scope)
- YourYear year-header — old blob is deleted from IDB when a year photo is replaced, preventing orphaned blobs from accumulating
- YourYear year-header — year events (`year:image-set`, `year:image-removed`) now always store `year` as a string, matching the convention used by goal, milestone, and wow events

### Added
- `core/strings.js` — multi-locale support: `setLocale(locale)` and `getLocale()` added alongside `defineStrings(obj, locale='en')`; locale persisted in `localStorage`; `t(key)` resolves active locale → `'en'` → key
- `core/store/store.js` — `attachBlob(id, blob)`, `getBlob(id)`, `deleteBlob(id)` for binary data (photos, files) stored in a separate `images` object store outside the event log
- `core/idb/idb.js` — `get(db, storeName, id)` and `del(db, storeName, id)` added to the wrapper
- `core/idb/migrations.js` — schema v2: `images` object store (`keyPath: 'id'`) for blob storage
- `core/styles/base.js` — `[hidden] { display: none !important; }` added to the global adopted stylesheet so component CSS using `display: flex` cannot silently override the hidden attribute in shadow DOM
- YourYear reference app — year photo: upload, change, and remove per year; stored as a blob in IDB; displayed as header background with dark gradient overlays for contrast; text turns white when image is present
- YourYear reference app — language picker: EN, FR, CA locale options in the year-header menu; selection persists across reload; locale packs at `app/locales/fr.js` and `app/locales/ca.js`
- YourYear reference app — `goal-dialog` delete button: visible when editing an existing goal; dispatches `goal-delete` event; home-page handles deletion without touching swipe-reveal UI
- E2E tests — `year-photo.spec.js`: upload, menu state, persistence across reload, remove, year scoping
- E2E tests — `i18n.spec.js`: locale list, FR/CA rendering, persistence across reload, switch back to EN
- E2E tests — goal delete via dialog: delete from edit dialog, delete persists on reload, deleted goal no longer in list
- Scaffold E2E templates updated — `navigation.spec.js` uses `page.goto()` for all navigation (removed old `dispatchEvent` pattern); `persistence.spec.js` and `offline.spec.js` replace broken stub selectors with commented domain templates
- Unit tests — `year-header.test.js`: photo sub-sheet state, language sub-sheet; `goal-dialog.test.js`: delete button visibility, delete event dispatch
- `/test` command updated with E2E section — shadow DOM traversal pattern, `page.mouse` for gesture components, when to write E2E vs unit tests

### Changed
- `goal-item` — swipe-to-delete now also available in edit mode (previously only in non-edit mode for completed goals); closing reveal on `editMode` change is unconditional (previously only closed on exit from edit)
- `goal-item` — `peekHint()` reflow trick (`void el.offsetWidth`) ensures animation restarts correctly even on the first item
- `goal-dialog` — opened via `pointerup` from a gesture; uses `_justOpened` + `requestAnimationFrame` guard to prevent the same pointer event chain from immediately triggering backdrop dismissal
- `year-header` — photo menu state determined at open time (not lazily) so Add/Change/Remove reflects current IDB state immediately
- `docs/architecture.md` — Store API reference updated with blob operations; new Strings and locale section with multi-locale usage guide and API reference

### Fixed
- Shadow DOM `[hidden]` override — component CSS `display: flex` on list items silently overrode `[hidden]` attribute; fixed globally in `core/styles/base.js`
- Photo menu — all three options (Add, Change, Remove) were always visible regardless of whether a photo was assigned; now shows only the relevant options

### Added
- YourYear reference app — yearly goals PWA demonstrating the full library stack: year-scoped routing, event-sourced store, hold-drag gestures, offline-first, SW update banner
- `year-redirect` page — redirects `/` to `/${currentYear}` via `navigate()`
- `year-header` UI component — year label with prev/next arrows; gains `.compact` class on scroll past 80px, loses it below 60px (hysteresis)
- `goal-item` UI component — goal progress bar with hold-drag (`Gestures.attach`) and keyboard Arrow key alternative; `role="slider"`; action button deletes in edit mode, fails/restores outside it; intra-shadow `role="status"` live region announces state changes via `t()`
- `goal-dialog` UI component — native `<dialog>` for goal title input; `aria-modal="true"`; emits `goal-saved` / `goal-cancelled`
- `home-page` — three goal sections (capstone, 3-month milestones, wow moments); per-section edit mode; tab bar (`role="tablist"`, `aria-selected`) switching between Goals and Lists panels; year-keyed store subscription; `role="list"` on each goal list
- Store event types `GOAL_SET`, `GOAL_PROGRESS_SET`, `GOAL_FAIL` — year-keyed state shape: `goals: { [year]: [{ id, title, percentage }] }`
- E2E test suite (`goals.spec.js`) — creation for all three sections, deletion (single and multiple with survivor check), hold-drag progress, fail/restore lifecycle, persistence across reload
- Navigation E2E additions — year routing (home-page renders at `/:year`), scroll compression (compact class on/off)
- Swipe gesture in mixin (`onSwipeMove`, `onSwipe`) — horizontal pointer tracking with velocity, directional discrimination (yields to native vertical scroll when `|dy| >= |dx|`), and `touch-action: pan-y`
- Hold-drag gesture in mixin (`onHoldDragStart`, `onHoldDrag`, `onHoldDragEnd`) — 500ms hold to commit, then free drag; takes priority over long-press when both are defined
- `Gestures.attach(element, handlers)` static method — attaches hold-drag and/or swipe gestures to a child sub-element; returns a cleanup function; `stopPropagation` on `pointerdown` keeps child and host gesture states independent
- `dev:https` npm script in scaffold and reference app — builds then serves with a locally-trusted TLS cert for mobile SW testing
- `docs/testing.md` — testing guide covering the three-tier test structure, Vitest environments, fake-indexeddb, pointer capture mocks, async DOM assertions, and component and store test patterns

### Changed
- `update-banner` — slide-down entry animation; compact bar layout using `--page-padding`; z-index reduced from 9999 to 200
- `Gestures` mixin: hold-drag `touch-action` changed from `'none'` to `'pan-y'` during the tracking phase (before the 500ms hold timer fires), so vertical page scroll is not blocked while the user is still pressing; vertical pointer movement during hold-wait now cancels the gesture and releases pointer capture cleanly
- `Gestures.attach`: same vertical-movement fix applied — vertical movement before hold timer fires cancels and releases
- Playwright `webServer` passes `--single` to `serve` — SPA mode returns `index.html` for all paths, enabling SW installation on first visit to non-root routes (without this, the server returns 404 and the SW never installs)
- `Gestures(Base)` class mixin — tap and long-press gestures using Pointer Events; normalised event object; automatic wiring and cleanup on connect/disconnect; `touch-action` and `user-select` set per gesture type
- SW install handler now uses `Promise.allSettled` instead of `Promise.all` — a single failed asset fetch no longer aborts the entire pre-cache
- Build script now filters test files (`.test.js`, `test-setup.js`) and SW source (`sw.js`) from the pre-cache asset list
- `docs/gestures.md` updated with swipe, hold-drag, `Gestures.attach`, coordination rules, haptics guidance, and full API reference
- `scaffold/tests/e2e/persistence.spec.js` added — count and accumulation persistence tests; comment block shows the pattern for domain-specific assertions
- Library infrastructure tests moved from `tests/` to `library_tests/` at monorepo root
- Library slogan updated to "Build Offline Mobile Apps"

### Removed
- `goal-card` UI component (reference app) — replaced by `goal-item` with the revised goal architecture

### Fixed
- Navigation E2E tests: not-found-page tests now use `/foo/bar` (multi-segment path) — single-segment paths like `/nonexistent` match `/:year` and render home-page, never reaching the `*` wildcard
- Persistence E2E: replaced 10 rapid `ArrowRight` dispatches (non-deterministic IDB replay when all share the same `recordedAt` ms) with a single dispatch, capturing the observed value before reload and asserting it is preserved after

### Added (Phase 5)
- `setState(key, value)` on the store — updates in-memory state and notifies subscribers without writing to IDB; use for ephemeral runtime state that does not belong in the event log
- `<sw-manager>` service component (`core/sw-manager/sw-manager.js`) — owns SW registration, waiting detection, `version.json` polling, and `controllerchange` reload; two-layer update detection with first-install guard
- `<update-banner>` UI component (`core/components/update-banner/update-banner.js`) — fixed-position notification banner subscribed to `updateAvailable`; Reload posts `SKIP_WAITING` to the waiting SW; Dismiss hides without reloading; respects `--safe-area-top`; `role="alert"` for screen readers
- `core/strings.js` — flat key registry: `defineStrings(obj)` merges English defaults, `t(key)` looks up with key-as-fallback; `app/strings.js` must be the first import in `app/main.js` so strings register before any component renders
- `app/strings.js` (scaffold and reference app) — English defaults for update-banner strings; pattern for all future `_lib/` component strings
- SW runtime caching — same-origin responses stored on first fetch for offline availability; pre-cache now enumerates all `_lib/` and `app/` files via the build script
- `version.json` — generated on every build; fetched network-only by the SW and by `<sw-manager>` for Layer 2 update detection
- Playwright `serviceWorkers: 'allow'` added to reference app and scaffold configs
- E2E tests — `offline.spec.js`, `update-flow.spec.js`, `persistence.spec.js`, `install.spec.js` (manual checklist); SW navigation intercept test enabled
- Scaffold Claude Code commands — 12 app-developer commands in `scaffold/.claude/commands/`: component, review, scope, test, commit, docs, migration, i18n, a11y, test-pwa, status, setup-claude
- `scaffold/CLAUDE.md.template` — stamped by CLI with app name, version, accent colour, and selected modules
- `/setup-claude` command — interactively builds `CLAUDE.md` app-context section by reading existing code and asking structured questions about purpose, flows, data model, and constraints
- `docs/sw-update-flow.md` — guide to the two-layer update system, sw-manager, update-banner, strings, asset pre-caching, and manual verification checklist
- `docs/claude.md` — guide to using Claude Code in a scaffolded app: /setup-claude, workflow, command reference

### Changed
- Build script enumerates all files under `_lib/` and `app/` for the SW pre-cache list, following symlinks — full offline support from first visit without manual asset list maintenance
- `docs/architecture.md` — store API updated with `setState`; SW section expanded with cache strategy table
- `docs/getting-started.md` — Claude Code setup section added
- `README.md` — status table updated, new docs linked

### Added (Phase 4)
- Store module (`core/store/store.js`) — singleton event store with `boot()`, `dispatch()`, `subscribe()`, `unsubscribe()`, `getState()`, and `reset()` (test isolation only)
- IDB wrapper (`core/idb/idb.js`) — Promise-based `openDB`, `put`, `getAll`; zero dependencies, ~35 lines
- Schema migration runner (`core/idb/migrations.js`) — versioned array of migration functions; runs inside `boot()` before any UI renders; throws on missing version to halt startup visibly
- Append-only event schema — every event records `id`, `deviceId`, `recordedAt`, `occurredAt`, `type`, `payload`; state derived by replaying log through a reducer on every boot
- Reference app store integration — `app/store/reducer.js` with `goal:added` handler; `home-page` subscribes to `goals` key and dispatches on button click
- `core/test-setup.js` — loads `fake-indexeddb/auto` globally so all IDB tests run in Node without mocking
- Library infrastructure tests (`tests/`) — automated consistency checks: `scaffold-parity.test.js`, `lib-boundary.test.js`, `css-logical-props.test.js`, `scaffold-tokens.test.js`
- Scaffold parity enforcement — `reference-app/package.json` now mirrors `scaffold/package.json` (scripts and devDependencies); `scaffold-parity.test.js` enforces this automatically
- `/sync` command — bidirectional consistency check between reference app and scaffold (renamed from `/port`; now explicitly checks both directions)
- `fake-indexeddb` and `happy-dom` added as devDependencies to monorepo root, scaffold, and reference app
- Store and IDB documentation in `docs/architecture.md` — event schema, boot sequence, reducer pattern, migration guide, full API reference

### Changed
- Build script import-path rewrite now uses a general regex (`/'\.\/(?!_lib\/)/g`) instead of hardcoded per-directory rules — any new `app/`-relative import directory is handled automatically
- `reference-app/vitest.config.js` now includes `setupFiles` pointing to `_lib/core/test-setup.js` — running `npm test` from within the reference app directory now works correctly
- `scaffold/vitest.config.js` includes `setupFiles: ['./_lib/core/test-setup.js']`
- Scaffold `app/store/reducer.js` added as a stub template with documented extension pattern

### Fixed
- `home-page` button touch target — added `min-block-size: var(--touch-target)` and `padding-inline: var(--space-4)` via shadow DOM `<style>` block
- Goal count DOM update uses `String()` coercion explicitly — prevents empty string when count is `0` in happy-dom

- History API router (`core/router/router.js`) — `navigate(path)` helper and `matchRoute()` with `:param` segment support
- `<app-router>` Web Component (`core/router/app-router.js`) — page outlet that swaps components on `navigate` and `popstate` events; `routes` array accepts `path` and `component` entries; wildcard `*` route for 404 handling
- SW navigation intercept (`core/sw.js`) — `navigate`-mode requests return cached `index.html`, enabling hard refresh at any route; `clients.claim()` in activate so the SW takes control on first install
- Playwright E2E test infrastructure for the reference app (`reference-app/playwright.config.js`, `reference-app/tests/e2e/navigation.spec.js`) — covers forward navigation, 404 routes, and browser back; SW hard-refresh test scaffolded and skipped until Phase 5
- `/port` command — audits reference-app for files that should be ported to the scaffold; reports MISSING, STALE, TOKEN GAP, or OK per category without auto-fixing
- `/update-meta` command — end-of-session audit of CLAUDE.md and command files for gaps and stale content; proposes exact changes before applying
- `AppElement` base class (`core/app-element.js`) — extends `HTMLElement` with Shadow DOM setup, `adoptedStyleSheets`, and `render`/`subscribe`/`unsubscribe` lifecycle
- Base structural stylesheet (`core/styles/base.js`) — singleton `CSSStyleSheet` adopted by every shadow root; provides `:host { display: block }`, box-sizing, and tap-highlight reset
- Reference app document baseline — `tokens.css` linked in `index.html`, body reset using design tokens, `theme-color` set to palette background
- `docs/components.md` — full guide to building components with `AppElement`, including tiers, shadow DOM, the render lifecycle, and the subscribe pattern
- `/i18n` skill — audit tool for internationalisation compliance; enforces no hardcoded strings in `_lib/` and scaffolds the `t()`/`defineStrings()` pattern for new components
- Monorepo structure: `core/`, `modules/`, `scaffold/`, `cli/`, `reference-app/`, `docs/`
- Build script (`utils/build.js`) — content-hashed assets, `version.json`, SW template injection, `BASE_PATH` support for GitHub Pages subdirectory deployments
- CSS token system (`core/styles/tokens.css`) — warm neutral palette, accent theming via two CSS variables
- CSS animations (`core/styles/animations.css`) — page transitions, element entrances, bottom sheet, toasts, tap feedback, drag and swipe gesture classes; respects `prefers-reduced-motion`
- Service Worker template (`core/sw.js`) — cache-first strategy, cache versioning, activate-time stale-cache cleanup
- Scaffold templates (`scaffold/`) — mirroring the exact app directory structure with `%%TOKEN%%` placeholders for CLI substitution
- GitHub Actions workflow template (`scaffold/.github/workflows/deploy.yml`) — builds and deploys to GitHub Pages on push to main
- Reference app shell (`reference-app/`) — `_lib/` symlinked to monorepo `core/` and `modules/` for live development
- Claude Code project files for library development (`.claude/commands/`)

### Changed
- Build script now copies `_lib/` and `app/` into `dist/` so the output is self-contained for direct ES module serving; rewrites two import paths in the built `main.js` to match the `dist/` layout

---

<!--
Template for new versions:

## [x.y.z] — YYYY-MM-DD

### Added
-

### Changed
-

### Fixed
-

### Deprecated
-

### Breaking
-
Migration: describe what developers need to change in their app/ code.
-->
