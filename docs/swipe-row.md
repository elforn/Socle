# Swipe row

`<swipe-row>` (`modules/ui/swipe-row.js`) wraps one list row with a swipe-to-reveal action area. The host supplies the action control itself and decides what it does; the component has no opinion on what the revealed button is for.

It has two ways to complete that action, set via the `commit` attribute — pick by consequence, not preference:

- **`commit="tap"` (default)** — the swipe only ever opens or closes the area, never commits on its own, no matter how far or fast the drag. The action only fires from an explicit second tap on the revealed button. **Use this for anything destructive** — delete, remove, anything hard to undo.
- **`commit="release"`** — crossing the threshold and releasing completes the action immediately, no second tap needed. **Use this for lighter, easily-reversible actions** — archive, mark done.

## Contents

- [Quick start](#quick-start)
- [The two commit modes](#the-two-commit-modes)
- [Selection mode](#selection-mode)
- [Deleting with undo](#deleting-with-undo)
- [Accessibility](#accessibility)
- [API reference](#api-reference)

---

## Quick start

```html
<swipe-row>
  <span>Row content — anything you want</span>
  <button slot="action">🗑 <span style="font-size: 0.75em">Delete</span></button>
</swipe-row>
```

```js
const row = document.querySelector('swipe-row');
row.querySelector('[slot="action"]').addEventListener('click', async () => {
  await row.collapse();
  // now remove it from your own list state — see "Deleting with undo" below
});
```

The default slot holds the row's own content. The named `action` slot holds exactly the control that's revealed on swipe — typically one icon button. Style and label it yourself; the component only positions it.

---

## The two commit modes

**`commit="tap"` (default).** A swipe left reveals the action area and **stops there** — it never deletes, closes, or confirms anything by itself, no matter how far or fast the drag. Swiping right, or tapping the open row again, closes the reveal with no side effect. The host's own click handler on the slotted button is what actually does something.

**`commit="release"`.** There is no resting-open state. Dragging past the threshold and releasing dispatches `row-commit` and plays the same collapse `collapse()` would, in one motion. Dragging less than the threshold just snaps back, same as `tap` mode. The action area also becomes "armed" (`.reveal.armed`, a slight colour shift) once the drag crosses the threshold, signalling that releasing now will commit. The slotted action element — if you give it a real `<button>` — still works when clicked or activated with Enter/Space, with no swipe at all: same `row-commit` event either way.

```html
<swipe-row commit="release">
  <span>Goal: Learn woodworking</span>
  <button slot="action">📦 <span style="font-size: 0.75em">Archive</span></button>
</swipe-row>
```
```js
row.addEventListener('row-commit', () => {
  // archive it — withUndo() still applies here, same as the delete example below
});
```

Neither mode imports `modules/toast/` or calls `withUndo()` itself. No module in this library imports another module (`library_tests/touch-action.test.js` enforces this) — the same reason `modal-dialog` reimplements its own swipe handling against `core/scroll-claim.js` rather than depending on `modules/gestures/`. Pairing either mode's result with a toast-and-undo flow is host code's job, shown below.

---

## Selection mode

Set the `selecting` attribute (or property) to switch every row into multi-select: swipe is suspended, a checkbox appears, and tapping the row toggles `selected` and dispatches `row-toggle`.

```js
row.selecting = true;         // suspends swipe, shows the checkbox
row.addEventListener('row-toggle', e => {
  console.log(e.detail.selected); // true | false
});
```

A long press on a row (while not already selecting) dispatches `row-longpress` — the conventional way to enter selection mode and select the pressed row in one gesture:

```js
row.addEventListener('row-longpress', () => {
  allRows.forEach(r => (r.selecting = true));
  row.selected = true;
});
```

The selection *bar* (count, bulk delete, cancel) is host-page UI, not this component's job — `row-toggle` on every row is enough to build it against.

Turning `selecting` on always closes any open reveal first, on any row.

---

## Deleting with undo

The row exposes `collapse()` — it plays the deletion animation and resolves once it finishes. It does not touch your data. Combine it with `withUndo()` from `modules/toast/undo.js` in your own list-rendering code:

```js
import { withUndo } from '../_lib/modules/toast/undo.js';

deleteBtn.addEventListener('click', async () => {
  await row.collapse();
  withUndo({
    getSnapshot: () => items,
    apply: () => { items = items.filter(i => i.id !== item.id); renderList(items); },
    restore: snapshot => { items = snapshot; renderList(items); },
    message: 'Item deleted',
  });
});
```

`collapse()` resolves immediately, with no animation, under `prefers-reduced-motion: reduce`.

---

## Accessibility

Swipe has no keyboard equivalent, so the revealed action must be reachable without one — this is Tier 1, not optional. The slotted action button is ordinary light-DOM content: it's already in the tab order even while visually translated off-screen. Focusing it brings the reveal into view (no animation), so a keyboard user sees the control they just tabbed to instead of an invisible focus ring. Tabbing away closes it again, unless the row is genuinely open from a swipe.

Selection has the same requirement: while `selecting` is true, `.content` is a `tabindex="0"` stop that responds to `Enter`/`Space` identically to a tap, and shows a visible focus ring (`:focus-visible`). Tapping to select is never the only path.

The action button itself is yours to label — give it **visible** text or an adjacent label, not just `aria-label`. An `aria-label` with no visible text passes for screen readers but fails sighted keyboard and low-vision users, who see an unlabeled icon. The example above pairs the icon with small visible text for exactly this reason.

---

## API reference

### `commit` attribute / property

`"tap"` (default) or `"release"`. See [The two commit modes](#the-two-commit-modes). Set once — not meant to change dynamically on a mounted row.

### `selecting` attribute / property

Boolean. Suspends swipe, shows the row's checkbox, and switches tap to toggle selection. Setting it (either direction) closes any open reveal.

### `selected` attribute / property

Boolean. Reflects into the row's checkbox. Toggled automatically on tap while `selecting` is true, or set directly by the host (e.g. a "select all" control).

### `open` (read-only property)

`true` while the reveal is open.

### `collapse()`

Plays the deletion collapse (`max-height` → 0, fade out) and returns a `Promise` that resolves when it finishes. Resolves immediately under reduced motion. Does not remove the element or touch any data — the caller does that afterward.

### `row-commit` event

Bubbling, composed. No payload. `commit="release"` only — fired when a swipe past the threshold is released, or the action slot is activated directly. Pairs with `collapse()`, which the component already calls for you in this mode (unlike `commit="tap"`, where the host calls `collapse()` itself).

### `row-toggle` event

Bubbling, composed. `detail: { selected }`. Fired when a tap toggles selection while `selecting` is true.

### `row-longpress` event

Bubbling, composed. Fired on a long press that didn't turn into a drag. No payload — the host decides what entering selection mode means.

---

[← Modal dialog](modal-dialog.md) · [Docs](https://github.com/elforn/socle/blob/main/README.md#docs) · [Next: Form controls →](form-controls.md)
