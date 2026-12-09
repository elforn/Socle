# Gestures

The gesture library provides touch-optimised interactions for Web Components using the Pointer Events API. It avoids the 300ms tap delay, correctly distinguishes tap from long press and swipe, and yields to native scroll when appropriate.

Gestures are added to a component via a class mixin. There is no separate setup — you override the handlers you need and the mixin handles everything else.

> **Where the machine lives.** `modules/gestures/` is the component-facing API, but the disambiguation itself — tap vs. press vs. swipe vs. hold-drag, the axis claim, the deferred pointer capture — is [`core/pointer-gesture.js`](../core/pointer-gesture.js). It sits in `core/` because several modules need it and [no module may import another module](shared-code.md); both layers below are thin adapters over it. App code should not need to touch it directly: use the mixin or `Gestures.attach`. It is the right import only for a *module* that needs gestures and therefore cannot reach `modules/gestures/` — which is how `toast` and `swipe-row` use it.

## Contents

- [Quick start](#quick-start)
- [Two-layer model](#two-layer-model)
- [Implemented gestures](#implemented-gestures)
- [Gesture event object](#gesture-event-object)
- [Gesture coordination](#gesture-coordination)
- [Axis ownership](#axis-ownership)
- [Keyboard alternatives](#keyboard-alternatives)
- [Testing components with gestures](#testing-components-with-gestures)
- [API reference](#api-reference)

---

## Quick start

```js
import { AppElement } from '../_lib/core/app-element.js';
import { Gestures } from '../_lib/modules/gestures/gestures.js';

class MyCard extends Gestures(AppElement) {
  template() {
    return `<p>Tap or swipe me</p>`;
  }

  onTap(e) {
    console.log('tapped', e.startX, e.startY);
  }

  onSwipe(e) {
    console.log('swiped', e.direction, 'at', e.velocity, 'px/ms');
  }
}

customElements.define('my-card', MyCard);
```

The mixin detects which handlers you define at `connectedCallback`, wires up pointer events, sets the appropriate `touch-action`, and cleans up on `disconnectedCallback`. You do not call any setup methods.

## Two-layer model

### Layer 1 — mixin (host element)

The mixin is for gestures on the component's own element. This covers the common case: tapping a card, long-pressing a row, swiping a list item.

Override whichever handlers apply. The mixin only wires up listeners for the handlers that exist — a component with only `onTap` has no swipe listener attached.

```js
class GoalCard extends Gestures(AppElement) {
  onTap(e)            { /* select */ }
  onSwipeMove(e)      { /* update card position in real time */ }
  onSwipe(e)          { /* snap to armed or dismiss */ }
  onHoldDragStart(e)  { /* hold committed — begin drag */ }
  onHoldDrag(e)       { /* update drag target */ }
  onHoldDragEnd(e)    { /* commit drag result */ }
}
```

### Layer 2 — `Gestures.attach` (child elements)

For gestures on child elements inside the shadow DOM that are not their own Web Components — a drag handle div, a slider thumb, a progress bar. Use `Gestures.attach` from within `subscribe()` and call the returned cleanup function in `unsubscribe()`.

```js
class GoalCard extends Gestures(AppElement) {
  subscribe() {
    this._barCleanup = Gestures.attach(
      this.shadowRoot.querySelector('.progress-bar'),
      {
        onHoldDragStart: () => { /* lock in */ },
        onHoldDrag: (e) => { /* update fill */ },
        onHoldDragEnd: () => { /* commit */ },
        onSwipeMove: (e) => this.onSwipeMove(e),
        onSwipe: (e) => this.onSwipe(e),
      }
    );
  }

  unsubscribe() {
    this._barCleanup?.();
  }
}
```

Child element gestures are independent of the host's gesture state. A hold-drag on `.progress-bar` does not cancel a swipe registered on the host element.

**When to make the child a Web Component instead:** if the child has its own visual state, its own events, or will be reused in other components, give it the mixin. Use `Gestures.attach` only for structural sub-elements where the parent owns all the interaction semantics.

## Implemented gestures

### Tap

Fires when the pointer is released with less than 18px of movement from the start position (56px if no `onSwipe`/`onHoldDragStart` is defined on the same component — see **Gesture coordination**). Cancels if the finger moves past that threshold before release. Does not fire if a long press or hold-drag already fired in the same pointer-down sequence.

```js
onTap(e) {
  // e.type === 'tap'
  // e.startX, e.startY — where the finger touched down
  // e.endX, e.endY — where it lifted
  // e.distance — px moved (always < 18 for a tap)
  // e.duration — ms from down to up
}
```

`touch-action` is set to `manipulation` — eliminates the 300ms delay on older mobile browsers while preserving native vertical scroll.

### Long press

Fires after 500ms of stationary contact. Cancels if the finger moves more than 18px before the timer fires — or more than 56px if nothing else (`onSwipe`/`onHoldDragStart`) is competing for the gesture on the same component, since there is then nothing to disambiguate against and 18px is well within ordinary hand tremor over a 500ms hold. Does not allow tap to fire in the same pointer-down sequence. Mutually exclusive with hold-drag — if `onHoldDragStart` is defined, it takes priority and `onLongPress` is ignored.

```js
onLongPress(e) {
  // e.type === 'longpress'
  // e.duration — always ~500ms
}
```

`user-select: none` is added to prevent text selection during the hold.

### Swipe

A directional horizontal move. Fires at the end of a pointer sequence that moved more than 18px horizontally. Yields to native scroll when the movement is more vertical than horizontal: `touch-action: pan-y pinch-zoom` leaves the vertical axis with the browser, so native scrolling — and its momentum — keeps working normally.

Two handlers work together for smooth real-time feedback:

```js
onSwipeMove(e) {
  // Fires on every pointermove during a horizontal swipe
  // e.dx — displacement from start (negative = left, positive = right)
  // Use this to move a card or panel in real time
  this._cardInner.style.transform = `translateX(${e.dx * 0.75}px)`;
}

onSwipe(e) {
  // Fires once at the end of the swipe (pointerup)
  // e.direction — 'left' | 'right'
  // e.distance — absolute px moved
  // e.velocity — px/ms
  // Use this to decide whether to snap, dismiss, or return
  if (e.velocity > 0.7 || e.distance > 100) {
    this._arm(e.direction);
  } else {
    this._dismiss();
  }
}
```

You can define `onSwipeMove` without `onSwipe` or vice versa. Typically you need both — `onSwipeMove` for visual tracking and `onSwipe` for the commit decision.

If `onSwipeMove` moved something, define `onSwipeCancel` as well:

```js
onSwipeCancel() {
  // The pointer sequence was interrupted — the OS took over, the element was
  // scrolled out from under the finger, a call came in. There is no pointerup,
  // so onSwipe never fires. Put the content back where it rested.
  this._cardInner.style.transform = '';
}
```

Without it, an interrupted drag leaves whatever `onSwipeMove` was animating stranded mid-transform. It is easy to miss because it never happens in a unit test and rarely on a desktop mouse.

### Hold-drag

A two-phase gesture: the user holds for 500ms to commit, then drags freely. Commonly used for scrubbing a value (completion bar) or initiating a drag-to-reorder.

Three handlers form the lifecycle:

```js
onHoldDragStart(e) {
  // Fires once after the 500ms hold — drag is now committed.
  // The library already fired the haptic pulse; add a visible state change,
  // because the pulse does nothing on Firefox or iOS.
  this.classList.add('hold-active');
  this._fill.style.transition = 'none';
}

onHoldDrag(e) {
  // Fires on every pointermove after hold committed
  // e.endX — current finger X position
  // e.dx, e.dy — displacement from start
  const rect = this._bar.getBoundingClientRect();
  const pct = Math.max(0, Math.min(100, (e.endX - rect.left) / rect.width * 100));
  this._setCompletion(Math.round(pct));
}

onHoldDragEnd(e) {
  // Fires once on pointerup or pointercancel
  this._fill.style.transition = '';
  this._dispatchCompletionChange();
}
```

`touch-action` stays permissive (`manipulation`) so the page can still be scrolled by a finger that lands on the element *before* the 500ms hold completes. Once the hold fires, the gesture claims the touch sequence (see **Axis ownership** below) so the browser cannot pan underneath the drag.

**Note on haptics:** the library calls `navigator.vibrate?.(40)` automatically on any confirmed hold — both hold-drag activation and `onLongPress`. Do not call it from app code; it will double-fire, and a second duration competing with this one reads as a different gesture.

**Haptics are not feedback.** `navigator.vibrate` only does anything in Chromium on Android. Firefox has been a silent no-op since v79 and removed the API outright in v129, and it has never existed on iOS. Roughly half of Socle's primary browsers get nothing. A confirmed hold must therefore always carry a *visible* state change as well — `goal-item` adds a `.hold-active` class, and the scaffolded demo page does the same. Never let the pulse be the only signal that a gesture engaged.

## Gesture event object

All handlers receive a normalised event object. Not all fields are meaningful for every gesture type.

```js
{
  type,          // 'tap' | 'longpress' | 'swipe' | 'swipemove' | 'holddragstart' | 'holddrag' | 'holddragend'
  startX, startY,  // pointer-down position
  endX, endY,      // current or final position
  dx, dy,          // displacement from start (signed)
  distance,        // Euclidean px from start (unsigned)
  direction,       // 'left' | 'right' | 'up' | 'down' | null
  velocity,        // px/ms (populated for 'swipe' only; null otherwise)
  duration,        // ms from pointerdown to gesture completion
  originalEvent,   // the native pointerdown PointerEvent
}
```

`direction` is named along the axis the gesture owns — `'left'`/`'right'` for a horizontal gesture, `'up'`/`'down'` for a vertical one — and is `null` for tap and long press, which are points rather than vectors, and whenever the owned axis has not moved. The off-axis delta is reported as `0` for swipes: the gesture committed to one axis, so movement on the other is noise you must not act on.

`velocity` is `null` everywhere except the final `onSwipe`, where it is unsigned px/ms along the owned axis — check `dx`/`dy` or `direction` for which way.

## Gesture coordination

These rules apply within a single pointer-down sequence:

- **Movement threshold is 18px, unless nothing competes for the gesture.** Below this, the gesture stays in tracking phase and a tap can still fire. If the component defines neither `onSwipe` nor `onHoldDragStart` — i.e. only `onTap`/`onLongPress` — there is nothing to disambiguate against, so the threshold widens to 56px. This exists because 18px is well within normal hand tremor and grip drift over a 500ms hold; without the wider tolerance, a pure hold-to-score surface can silently cancel the long press (and the tap that would otherwise fire on release) from ordinary finger movement.
- **Horizontal vs vertical discrimination.** Once movement exceeds the active threshold, the gesture checks `|dx|` vs `|dy|`. If `|dy| >= |dx|`, the pointer is released to native scroll and the gesture is cancelled. If `|dx| > |dy|`, a swipe begins. The *scroll claim* is decided separately and earlier, at 6px — see **Axis ownership**.
- **Hold timer fires first → hold-drag.** If the 500ms timer fires before any movement exceeds the active threshold, the gesture enters hold-drag phase. Moving the finger after this drives `onHoldDrag`.
- **Only one gesture fires per pointer-down.** Once any gesture fires or is cancelled, no others fire until the next pointer-down.
- **`onHoldDragStart` takes priority over `onLongPress`.** Defining both would be a logic error — the mixin uses `onHoldDragStart` if present and ignores `onLongPress`.

## Axis ownership

`touch-action` declares which axes the **browser** keeps, and it is read before any handler
runs — a value changed in response to a touch that has already begun is not guaranteed to
apply to it. So it is always static, never reactive.

**Never `touch-action: none` on anything that scrolls, or that sits over something that
scrolls.** `none` takes both axes. With nothing able to scroll, a flick still makes the
browser start a fling; the fling has nothing to move, so it runs invisibly for several
hundred milliseconds and spends the user's next tap cancelling itself. The tap is lost with
no visible cause. This shipped three times in this library before it was understood.

| Handlers defined | touch-action set |
|-----------------|-----------------|
| `onTap` only | `manipulation` |
| `onLongPress` | `manipulation` + `user-select: none` |
| `onSwipe` (any) | `pan-y pinch-zoom` |
| `onHoldDragStart` (any) | `manipulation` + `user-select: none` |

`Gestures.attach` follows the same table: `pan-y pinch-zoom` when swipe handlers are
present, `manipulation` otherwise.

`pan-y pinch-zoom` rather than plain `pan-y` because including `pinch-zoom` keeps
double-tap-to-zoom disabled, so there is no 300ms click delay on shadow DOM descendants
(revealed action buttons and the like). It is the reason `manipulation` was used here
previously; the only thing that changes is dropping `pan-x`, which is what the compositor
was using to claim diagonal swipes before JS ever saw them.

### Claiming the gesture

Declaring the axis is only half of it. Removing `pan-x` stops the browser panning
horizontally, but on a diagonal start the browser can still decide the gesture is a
vertical scroll. To take it, the gesture must call `preventDefault()` on the first
`touchmove` — per the Touch Events spec that suppresses scrolling for the whole sequence,
and no scroll means no fling.

**Pointer events cannot do this.** They are passive with respect to scrolling, so
`preventDefault()` on `pointermove` has no effect. Only a non-passive `touchmove` listener
can, which is what [`core/scroll-claim.js`](../core/scroll-claim.js) provides — one
primitive, reached through [`core/pointer-gesture.js`](../core/pointer-gesture.js) by the
gesture mixin, `Gestures.attach`, `toast` and `swipe-row`, and directly by `modal-dialog`.
Both live in `core/` rather than here so that no module depends on another module.

Two details of it are load-bearing and were both established on-device:

- The axis decision uses its own **6px** threshold, not the 18px tap/swipe threshold. At
  flick speed the first `touchmove` is already a ~50px jump, so a decision taken at 18px
  arrives after the browser has committed and there is no earlier move left to claim on.
- The listener is registered **permanently on the element**, not per-gesture on
  `pointerdown`. Chrome only leaves `touchmove` cancelable when a blocking listener already
  existed as the touch sequence began. Registering inside `pointerdown` missed the claim on
  a 3.2 px/ms diagonal flick; permanent registration missed none in ten at the same speeds.

A vertical gesture is **conceded**: no `preventDefault`, the browser scrolls natively with
its own momentum, and the component stops tracking. Multi-touch sequences are never
claimed, so pinch-zoom is untouched.

### The one cost of deciding early

Because the decision happens at 6px and `preventDefault()` suppresses scrolling for the
*whole* touch sequence, a drag whose first 6px are more horizontal than vertical is claimed
— and stays claimed even if the finger then travels straight down. That touch will not
scroll natively.

This is inherent to early claiming, and it is the trade every production gesture library
makes: deciding later means the browser has already committed and the claim silently fails.
In practice a deliberate vertical scroll crosses 6px vertically first, so it is conceded
correctly; on-device testing showed native momentum working normally. But if "sometimes my
scroll sticks" is ever reported, this is the first thing to look at.

## Keyboard alternatives

Every gesture must have a keyboard equivalent.

### Hold-drag — automatic

If you define `onHoldDragKey(direction)`, the mixin wires `ArrowLeft` and `ArrowRight` automatically. The direction argument is `'left'` or `'right'`. Keyboard parity is also wired by `Gestures.attach` for child elements — it additionally sets `tabindex="0"` on the target if one is not already set.

```js
class GoalItem extends Gestures(AppElement) {
  onHoldDragKey(direction) {
    const delta = direction === 'right' ? 5 : -5;
    this._setCompletion(Math.max(0, Math.min(100, this._pct + delta)));
  }
}
```

The key handler uses `composedPath()` to guard against shadow DOM children triggering it — only focus on the host element fires the handler.

### Tap, swipe — manual

For tap and swipe, wire a `keydown` listener from `subscribe()`:

```js
subscribe() {
  this._onKeyDown = e => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      this.onTap();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      this._arm('left');
    }
  };
  this.addEventListener('keydown', this._onKeyDown);
}

unsubscribe() {
  this.removeEventListener('keydown', this._onKeyDown);
}
```

## Testing components with gestures

`happy-dom` does not implement `setPointerCapture` or `releasePointerCapture`. Mock them at module scope in any test file that mounts a gesture-enabled component:

```js
// At module scope, before any imports that trigger component registration
HTMLElement.prototype.setPointerCapture = () => {};
HTMLElement.prototype.releasePointerCapture = () => {};
```

These are no-ops in unit tests — pointer capture is a browser-level concern not exercised in unit tests. Do not add them to the global Vitest setup (`core/test-setup.js`).

Pointer gestures (swipe physics, hold timing) require a real browser and are best covered by Playwright E2E tests. Unit test the semantic outcomes (events dispatched, DOM state) via direct handler calls:

```js
// Call handlers directly — no pointer events needed
el._arm('left');
el.onSwipe({ direction: 'right', distance: 200, velocity: 0 });
expect(el._armed).toBeNull();
```

## API reference

### `Gestures(Base)`

Class mixin. Wrap your component class: `class Foo extends Gestures(AppElement)`.

Detects defined handlers at `connectedCallback`. Wires pointer events only for the gestures you declare. Cleans up all listeners and timers at `disconnectedCallback`.

**Overridable handlers**

| Method | Fires when |
|--------|-----------|
| `onTap(e)` | Pointer down then up with < 18px movement (< 56px if no `onSwipe`/`onHoldDragStart` defined) |
| `onLongPress(e)` | 500ms stationary contact within 18px (56px if no `onSwipe`/`onHoldDragStart` defined); only fires if `onHoldDragStart` not defined |
| `onSwipeMove(e)` | Each pointermove after horizontal movement exceeds 18px |
| `onSwipe(e)` | Pointerup after a horizontal swipe |
| `onSwipeCancel(e)` | Pointercancel during a swipe — no `onSwipe` follows; restore whatever `onSwipeMove` moved |
| `onHoldDragStart(e)` | After 500ms stationary contact — begins hold-drag phase |
| `onHoldDrag(e)` | Each pointermove after hold committed |
| `onHoldDragEnd(e)` | Pointerup or pointercancel after hold committed |
| `onHoldDragKey(direction)` | ArrowLeft/ArrowRight key on the host element — `direction` is `'left'` or `'right'` |

---

### `Gestures.attach(element, handlers)`

Static method. Attaches gesture listeners to a child element that is not its own Web Component. Returns a cleanup function — call it in `unsubscribe()`.

**Parameters**
- `element` {HTMLElement} — the child element to attach gestures to
- `handlers` {object} — object with any of the handler methods as keys:
  - `onTap(e)`, `onLongPress(e)`
  - `onHoldDragStart(e)`, `onHoldDrag(e)`, `onHoldDragEnd(e)`, `onHoldDragKey(direction)`
  - `onSwipeMove(e)`, `onSwipe(e)`, `onSwipeCancel(e)`

  Any other key logs a warning — it would otherwise be a control that reads as live and never fires.

**Returns** {function} — cleanup function; removes all listeners and cancels any active timer

**Example**
```js
subscribe() {
  this._cleanup = Gestures.attach(this.shadowRoot.querySelector('.handle'), {
    onHoldDragStart: () => { this._fill.style.transition = 'none'; },
    onHoldDrag: (e) => { this._updateFill(e.endX); },
    onHoldDragEnd: () => {
      this._fill.style.transition = '';
      this._dispatch();
    },
  });
}

unsubscribe() {
  this._cleanup?.();
}
```

**Notes** — child gestures are independent of the host's gesture state. `e.stopPropagation()` is called on `pointerdown` to prevent the parent from also starting a gesture sequence on the same event. It stops ancestor `pointerdown` listeners only — `click` is a separate event, so interactive children of the target still receive their clicks.

A handler key `attach` does not recognise is a `console.warn`, not a silent no-op. Every gesture the mixin supports is supported here, so the two layers have the same capability set.

The pointer is captured when the gesture is confirmed — the hold timer firing, or the swipe threshold being crossed — never on `pointerdown`, so interactive children keep receiving their clicks until a gesture actually commits.

`onHoldDragKey` works on its own. Pass it without any pointer hold-drag handler and you get Arrow-key control plus a `tabindex="0"` fallback, which is enough for a keyboard-only affordance.

---

### `attachPointerGesture(element, handlers, options?)`

The machine both layers above are built on, in [`core/pointer-gesture.js`](../core/pointer-gesture.js). **App code should not import this** — use the mixin or `Gestures.attach`, which exist to give it a component-shaped API. It is the right import only for a file under `modules/` that needs gestures and therefore cannot reach `modules/gestures/`; `toast`, `swipe-row` and `modal-dialog` all use it directly for that reason.

**Parameters**
- `element` {Element} — the element the gesture lives on
- `handlers` {object} — any subset of the vocabulary in the table above
- `options` {object} — optional:

| Option | Default | What it does |
|---|---|---|
| `axis` | `'x'` | Which axis this gesture owns. The other is left to the browser, in both `touch-action` and the scroll claim. |
| `threshold` | 18px (56px for a lone press) | Movement that classifies the gesture. Accepts a function, read at `pointerdown`, for when the answer depends on state that changes after attach. |
| `claimImmediately` | `false` | Claim the axis from `pointerdown` instead of waiting for a direction. |
| `beforeStart` | — | `(e) => boolean`. Return `false` to not track the sequence at all. |
| `stopPropagation` | `false` | Stop `pointerdown` reaching an ancestor's gesture. |
| `selectNone` | auto | Set `user-select: none`. Defaults to true with a press or hold-drag handler. |
| `haptic` | `true` | Pulse on a confirmed hold. |
| `longPressDelay` | 500ms | How long a hold must last. |

**Returns** {Function} — `detach()`, which removes every listener and restores the `touch-action` and `user-select` it changed. It also carries `detach.cancel()`, which aborts an in-flight sequence while staying attached.

**Example**
```js
import { attachPointerGesture } from '../../core/pointer-gesture.js';

// A bottom sheet's drag handle: vertical, and nothing on it is tappable.
const detach = attachPointerGesture(handle, {
  onSwipeMove:   (e) => sheet.style.transform = `translateY(${Math.max(0, e.dy)}px)`,
  onSwipe:       (e) => (e.dy > 120 ? close() : springBack()),
  onSwipeCancel: () => springBack(),
}, { axis: 'y', threshold: 0, claimImmediately: true });
```

**Notes on `threshold`** — the 18px default exists to protect taps: commit sooner and an ordinary tap with a little finger roll becomes a swipe. Lower it only on a surface with nothing tappable on it, where the wait is pure lag. A sheet handle wants `0` and feels glued at 18px; a handle that *also* holds tab dots wants ~6px, because then there are taps to protect again.

Pass a **function** when the answer depends on state set after the element connects. `modal-dialog` learned this the hard way: `tabCount` is assigned after `connectedCallback`, so a once-only read saw `undefined`, fell through to `0`, and turned a dot tap with a few pixels of tremor into a sheet dismissal.

---

[← Building components](components.md) · [Docs](https://github.com/elforn/socle/blob/main/README.md#docs) · [Next: Testing →](testing.md)
