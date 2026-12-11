# Form controls

Four presentational wrappers around native inputs: `<toggle-switch>`, `<check-box>`, `<radio-option>`, `<segmented-control>` (one file each in `modules/ui/`). Each wraps a real `<input>` inside a real `<label>` — native keyboard, focus, and activation semantics come free. None of them fake state with a styled `<div>` and ARIA.

Covered together because they share the same shape and the same gotchas.

## Contents

- [Quick start](#quick-start)
- [Why `change` is re-dispatched](#why-change-is-re-dispatched)
- [Toggle switch vs. checkbox](#toggle-switch-vs-checkbox)
- [Checkbox: indeterminate](#checkbox-indeterminate)
- [Radio groups: no cross-shadow `name` grouping](#radio-groups-no-cross-shadow-name-grouping)
- [Segmented control](#segmented-control)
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

## Segmented control

2–4 short, mutually exclusive options on one track — a view filter, a time range, System/Light/Dark. Above four the labels stop fitting on a phone; use a list or a dropdown instead.

```html
<segmented-control id="theme"></segmented-control>
```
```js
const pick = document.querySelector('#theme');
pick.options = [
  { value: 'system', label: 'System' },
  { value: 'light',  label: 'Light'  },
  { value: 'dark',   label: 'Dark'   },
];
pick.value = 'system';
pick.addEventListener('change', e => setTheme(e.detail.value));
```

Segments are a **data property, not slotted content** — which is what lets the component own real `<input type="radio">` elements. Because they all share one shadow root, native grouping works, and with it one tab stop and arrow-key cycling. That is the exact inverse of [`<radio-option>`](#radio-groups-no-cross-shadow-name-grouping), where each option is its own element and `name` silently fails to group.

### Why it looks the way it does

Two measurements drove the design, and both are easy to undo by accident:

**The selected segment is marked three ways: a lift, an accent label, and an underbar.** `--shadow-card` is invisible on a dark ground, and `--color-surface` against `--color-surface-raised` is only ~1.2:1 in *both* themes — so on dark the lift alone was no signal at all.

The underbar exists because colour alone is not enough either. You set your own accent, and across ten plausible brand colours the raw accent cleared 3:1 against this surface for only six of them. A bar is a *shape*, so it reads whatever hue you choose, and for anyone who does not separate that hue from grey it is the only cue that survives. It is absolutely positioned so it never shifts the label off centre.

**It uses `--color-accent-text`, not `--color-accent`.** Text is judged at 4.5:1 where a mark or a border only needs 3:1, and the raw accent is 2.72:1 on white. If you change your accent, [set `--color-accent-text` too](theming.md#accent-coloured-text) — it cannot be derived automatically.

Inactive labels are full-strength `--color-text-primary`, not `--color-text-secondary`: at this size that token measures 2.87:1, and its own definition in `tokens.css` says *"large text (18px+) only, never body-sized labels."* Hierarchy comes from weight and the raised fill instead of from dimming text below readability.

### Styling

`part="track"` and `part="segment"` are exposed. The track is `--radius-md` with `--radius-sm` segments — one step apart so the 4px inset stays visible. It is deliberately **not** a pill: at the 1.8.0 radius scale a fully-rounded track no longer matches the buttons and cards it shares a sheet with.

### When a label does not fit

Labels truncate from the end with an ellipsis — `Direct Elimination` becomes `Direct…`. The segments always share the track's width equally, so one long label does not squeeze the others or push the track past its container.

That is a graceful failure, not a licence to use long labels: `Ép…` and `Sa…` tell a user nothing. Treat an ellipsis appearing on a real device as a signal that this is the wrong control for that data — a list or a dropdown shows the whole label.

The component carries **no outer margin** — spacing it is your layout's job, as with every element here. Worth knowing if you drop it into a sheet or dialog with `padding: 0`: full-bleed list rows look right touching an edge, but a boxed control looks like it is falling off. Give it the same inset the surrounding content has.

---

## Accessibility

All four pass `/a11y` Tier 1: native inputs are inherently keyboard-reachable and carry their own focus state, and each gives a visible focus ring off the real input's own `:focus-visible` without fighting the native one. Note that native checkboxes/radios activate on **Space only**, not Enter (Enter submits an enclosing form instead) — that's correct standard behaviour, not a gap. `<segmented-control>` additionally gets what a native radiogroup gives: one tab stop for the whole control, with arrow keys cycling between segments. Verified in a real browser, since shadow DOM was the open question.

For the three slotted controls the visible label lives in the slot — give them real text, the same guidance as `swipe-row`'s action button: an `aria-label` on the host with no visible text passes for screen readers but fails sighted keyboard and low-vision users.

---

## API reference

### `checked` attribute / property

`toggle-switch`, `check-box`, `radio-option`.

Boolean. Reflects onto the internal input.

### `disabled` attribute / property (all four)

Boolean. Reflects onto the internal input.

### `indeterminate` property (`check-box` only)

Boolean, **not reflected as an attribute** — matches the native `<input>` property exactly. See [Checkbox: indeterminate](#checkbox-indeterminate).

### `name` / `value` attribute / property (`radio-option` only)

Forwarded to the internal input. Does not give cross-element grouping — see [Radio groups](#radio-groups-no-cross-shadow-name-grouping).

### `options` property (`segmented-control` only)

`[{ value, label }]`. Assigning re-renders the row. Labels are plain text — pass them through `t()` yourself so they stay translated.

### `change` event (all four)

Bubbling, composed. `radio-option`: `detail: { value, checked }`. `segmented-control`: `detail: { value }`. See [Why `change` is re-dispatched](#why-change-is-re-dispatched).

---

[← Swipe row](swipe-row.md) · [Docs](https://github.com/elforn/socle/blob/main/README.md#docs) · [Next: Filter state →](filter-state.md)
