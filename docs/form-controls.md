# Form controls

Three presentational wrappers around native inputs: `<toggle-switch>`, `<check-box>`, `<radio-option>` (`modules/ui/toggle-switch.js`, `check-box.js`, `radio-option.js`). Each wraps a real `<input>` inside a real `<label>` — native keyboard, focus, and activation semantics come free. None of the three fake state with a styled `<div>` and ARIA.

Covered together because they share the same shape, the same two gotchas, and the same fix for both.

## Contents

- [Quick start](#quick-start)
- [Why `change` is re-dispatched](#why-change-is-re-dispatched)
- [Toggle switch vs. checkbox](#toggle-switch-vs-checkbox)
- [Checkbox: indeterminate](#checkbox-indeterminate)
- [Radio groups: no cross-shadow `name` grouping](#radio-groups-no-cross-shadow-name-grouping)
- [Accessibility](#accessibility)
- [API reference](#api-reference)

---

## Quick start

```html
<toggle-switch checked>Keep screen on while capturing</toggle-switch>
<check-box>Auto-save on exit</check-box>
<radio-option name="preset" value="standard" checked>Standard</radio-option>
```

```js
document.querySelector('toggle-switch').addEventListener('change', e => {
  console.log(e.target.checked);
});
```

The default slot is the visible label text. Leave it empty for an icon-only or externally-labelled usage — the label's own layout space collapses automatically when nothing is slotted (`hidden`, toggled on `slotchange`).

---

## Why `change` is re-dispatched

Native `change`/`input` events are **not composed** — they do not cross a shadow boundary. A listener on `<toggle-switch>` itself would never see the internal `<input>`'s own `change` event; it dies at the shadow root (verified against both the DOM spec and `happy-dom`). Every component here listens for the internal, uncomposed `change` and re-dispatches a plain `change` event with `{ bubbles: true, composed: true }` — so from the outside, listening to one of these behaves exactly like listening to a native input, just with the event object no longer the literal native one.

`radio-option`'s re-dispatched event additionally carries `detail: { value, checked }`, since the value is usually what a listener actually wants.

---

## Toggle switch vs. checkbox

Same mechanism underneath (`<input type="checkbox">`), different framing, chosen deliberately:

- **`<toggle-switch>`** — track + sliding thumb. Implies an *instant* effect: flipping it changes something immediately, with no separate save step.
- **`<check-box>`** — box + checkmark. Implies the conventional checkbox framing: part of a set of choices that take effect together (e.g. on form submit, or alongside other settings).

Pick by what actually happens when it's toggled, not by what looks nicer in the layout.

---

## Checkbox: indeterminate

`<check-box>` supports `indeterminate` as a **property only** — matching the native `<input>` exactly, which has no `indeterminate` *attribute*, only the JS property:

```js
const box = document.querySelector('check-box');
box.indeterminate = true; // e.g. a "select all" header checkbox, some but not all selected
```

`indeterminate` and `checked` are not mutually exclusive on a native input — both can be `true` at once. When they are, the dash wins visually over the checkmark, matching native browser rendering.

---

## Radio groups: no cross-shadow `name` grouping

**Do not rely on shared `name` for exclusivity.** Verified directly (and this is a known cross-browser inconsistency, not just a `happy-dom` artifact): checking one `<radio-option>`'s internal input does **not** un-check another `<radio-option>`'s input, even when both share the same `name` — each lives in its own shadow root, and the browser's native radio-group bookkeeping doesn't reach across that boundary.

`name` is still forwarded to the internal input (harmless, and keeps it correctly typed for anything inspecting it directly), but **the host manages exclusivity**:

```js
const options = document.querySelectorAll('radio-option[name="preset"]');
options.forEach(opt => opt.addEventListener('change', e => {
  if (!e.detail.checked) return;
  options.forEach(o => { if (o !== opt) o.checked = false; });
}));
```

---

## Accessibility

All three pass `/a11y` Tier 1: native inputs are inherently keyboard-reachable and carry their own focus state, and `input:focus-visible ~ .track/.box/.dot` gives a visible focus ring without fighting the native one. Note that native checkboxes/radios activate on **Space only**, not Enter (Enter submits an enclosing form instead) — that's correct standard behaviour, not a gap.

The visible label lives in the slot — give these real text, the same guidance as `swipe-row`'s action button: an `aria-label` on the host with no visible text passes for screen readers but fails sighted keyboard and low-vision users.

---

## API reference

### `checked` attribute / property (all three)

Boolean. Reflects onto the internal input.

### `disabled` attribute / property (all three)

Boolean. Reflects onto the internal input.

### `indeterminate` property (`check-box` only)

Boolean, **not reflected as an attribute** — matches the native `<input>` property exactly. See [Checkbox: indeterminate](#checkbox-indeterminate).

### `name` / `value` attribute / property (`radio-option` only)

Forwarded to the internal input. Does not give cross-element grouping — see [Radio groups](#radio-groups-no-cross-shadow-name-grouping).

### `change` event (all three)

Bubbling, composed. `radio-option` only: `detail: { value, checked }`. See [Why `change` is re-dispatched](#why-change-is-re-dispatched).

---

[← Swipe row](swipe-row.md) · [Docs](https://github.com/elforn/socle/blob/main/README.md#docs) · [Next: Filter state →](filter-state.md)
