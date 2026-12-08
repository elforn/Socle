import { AppElement } from '../../../_lib/core/app-element.js';
import { Gestures } from '../../../_lib/modules/gestures/gestures.js';
import '../../../_lib/modules/ui/swipe-row.js';
import { t } from '../../../_lib/core/strings.js';

class GoalItem extends Gestures(AppElement) {
  set goal(value) {
    this._goal = value;
    if (this.shadowRoot) this._update();
  }

  set editMode(v) {
    this._editMode = Boolean(v);
    this.classList.toggle('edit-mode', this._editMode);
    this._closeReveal();
    if (this.shadowRoot) this._updateActionBtn();
  }

  template() {
    return `
      <style>
        :host {
          display: block;
          position: relative;
          overflow: hidden;
          border-radius: var(--radius-md);
          box-shadow: var(--shadow-card);

          /* swipe-row owns the reveal; these tell it how wide to open and what
             colour sits behind the action, which here tracks what the action
             actually does rather than always reading as a delete. */
          --swipe-row-action-width: 80px;
          --swipe-row-reveal-bg: var(--color-warning);
        }
        :host(.edit-mode) { --swipe-row-reveal-bg: var(--color-danger); }
        :host(.failed)    { --swipe-row-reveal-bg: var(--color-success); }

        /* The row's default skin is a card; this component is the card, and
           .bar below is its surface. Strip the inner one rather than nesting
           two backgrounds, paddings and radii. */
        swipe-row::part(content) {
          background: none;
          box-shadow: none;
          border-radius: 0;
          padding: 0;
          min-block-size: 0;
        }
        swipe-row::part(row) { border-radius: var(--radius-md); }

        .action-btn {
          color: var(--color-text-inverse);
          background: none;
          border: none;
          cursor: pointer;
          font-size: var(--font-size-caption);
          font-weight: var(--font-weight-semibold);
          font-family: var(--font-family);
        }

        .bar {
          position: relative;
          z-index: 1;
          block-size: var(--goal-item-height, 40px);
          background: var(--color-surface);
          border: 0.5px solid var(--color-border);
          overflow: hidden;
          display: flex;
          align-items: center;
          padding-inline: var(--space-3);
          cursor: pointer;
          user-select: none;
        }

        .fill {
          position: absolute;
          inset-block: 0;
          inset-inline-start: 0;
          background: color-mix(in srgb, var(--color-accent) 25%, transparent);
          transition: width 0.1s ease;
          pointer-events: none;
        }

        :host(.failed) .bar {
          background: var(--color-surface-raised);
          border-color: transparent;
        }

        :host(.failed) .fill {
          display: none;
        }

        /* A failed goal hides its fill — but hold-dragging one is the act of
           giving it a percentage again, and the drag is unreadable if the only
           feedback arrives after release. .hold-active lasts exactly as long as
           the drag, so this reverts itself with no state to unwind. */
        :host(.failed.hold-active) .fill {
          display: block;
        }

        .title {
          position: relative;
          z-index: 1;
          font-size: var(--font-size-body);
          font-weight: var(--font-weight-medium);
          color: var(--color-text-primary);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          flex: 1;
          min-inline-size: 0;
        }

        :host(.failed) .title {
          text-decoration: line-through;
          color: var(--color-text-muted);
        }

        .pct-label {
          position: relative;
          z-index: 1;
          font-size: var(--font-size-caption);
          font-weight: var(--font-weight-semibold);
          color: var(--color-accent);
          flex-shrink: 0;
          margin-inline-start: var(--space-2);
        }

        :host(.hold-active) .bar {
          box-shadow: 0 0 0 2px var(--color-accent);
        }

        @keyframes fill-celebrate {
          0%   { background-position: 200% center; }
          100% { background-position: -200% center; }
        }

        .fill.celebrate {
          background: linear-gradient(
            to right,
            var(--color-accent) 25%,
            var(--color-accent-light, color-mix(in srgb, var(--color-accent) 60%, var(--color-text-inverse))) 50%,
            var(--color-accent) 75%
          );
          background-size: 300% 100%;
          animation: fill-celebrate var(--duration-slow, 600ms) ease-out forwards;
        }

        @keyframes goal-ring {
          0%   { box-shadow: 0 0 0 0    color-mix(in srgb, var(--color-accent) 80%, transparent); }
          20%  { box-shadow: 0 0 0 8px  color-mix(in srgb, var(--color-accent) 45%, transparent); }
          100% { box-shadow: 0 0 0 60px transparent; }
        }

        :host(.celebrating) {
          overflow: visible;
          animation: goal-ring 700ms ease-out forwards;
        }

        @keyframes peek-hint {
          0%   { transform: translateX(0); }
          50%  { transform: translateX(-12px); }
          100% { transform: translateX(0); }
        }

        :host(.peek-hint) .bar {
          animation: peek-hint 350ms var(--peek-delay, 0ms) ease-out both;
        }

        @media (prefers-reduced-motion: reduce) {
          .fill.celebrate { animation: none; }
          :host(.celebrating) { animation: none; }
          :host(.peek-hint) .bar { animation: none; }
        }

        .sr-only {
          position: absolute;
          inline-size: 1px;
          block-size: 1px;
          overflow: hidden;
          clip: rect(0 0 0 0);
          white-space: nowrap;
        }
      </style>

      <span role="status" class="sr-only" id="announce"></span>
      <swipe-row driven>
        <button slot="action" class="action-btn" id="action">${t('goal-item.fail')}</button>
        <div class="bar"
             tabindex="0"
             role="slider"
             aria-label="${this._goal?.title ?? ''}"
             aria-valuemin="0"
             aria-valuemax="100"
             aria-valuenow="0">
          <div class="fill" style="width:0%"></div>
          <span class="title"></span>
          <span class="pct-label" hidden></span>
        </div>
      </swipe-row>
    `;
  }

  subscribe() {
    this.setAttribute('role', 'listitem');
    this._row      = this.shadowRoot.querySelector('swipe-row');
    this._bar      = this.shadowRoot.querySelector('.bar');
    this._fill     = this.shadowRoot.querySelector('.fill');
    this._title    = this.shadowRoot.querySelector('.title');
    this._pctLabel = this.shadowRoot.querySelector('.pct-label');
    this._announce = this.shadowRoot.querySelector('#announce');
    this._failed   = false;
    this._editMode = this._editMode ?? false;

    this._update();

    this._onActionBtn = () => {
      if (this._editMode) {
        this.dispatchEvent(new CustomEvent('goal-delete', {
          bubbles: true, composed: true, detail: { goal: this._goal },
        }));
      } else {
        const wasFailed = this._failed;
        this.dispatchEvent(new CustomEvent('goal-progress', {
          bubbles: true, composed: true,
          detail: { percentage: wasFailed ? 0 : -1, goal: this._goal },
        }));
        if (this._announce) {
          this._announce.textContent = wasFailed
            ? t('goal-item.status-restored')
            : t('goal-item.status-failed');
        }
      }
      this._closeReveal();
    };
    // keyboard-only fallback: e.detail === 0 means Enter/Space, not a pointer tap
    this._onActionBtnKey = e => { if (e.detail === 0) this._onActionBtn(); };
    const actionEl = this.shadowRoot.querySelector('#action');
    // Gestures.attach owns the pointer tap path (stopPropagation on pointerdown so the
    // host mixin doesn't start a drag/swipe, deferred capture, touch-action) instead of
    // hand-rolling it; click is the keyboard-only fallback (Enter/Space on a focused button).
    this._detachActionGestures = Gestures.attach(actionEl, { onTap: this._onActionBtn });
    actionEl.addEventListener('click', this._onActionBtnKey);

    this._onKeyDown = e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this._tap(); }
      if (e.key === 'ArrowRight') this.onHoldDragKey('right');
      if (e.key === 'ArrowLeft')  this.onHoldDragKey('left');
    };
    this._bar.addEventListener('keydown', this._onKeyDown);
  }

  unsubscribe() {
    const actionEl = this.shadowRoot.querySelector('#action');
    this._detachActionGestures?.();
    actionEl?.removeEventListener('click', this._onActionBtnKey);
    this._bar?.removeEventListener('keydown', this._onKeyDown);
  }

  // ── Gestures ─────────────────────────────────────────────────────────────

  onTap() {
    if (this._editMode) this._tap();
    else if (this._revealed) this._closeReveal();
  }

  onHoldDragStart() {
    this._closeReveal();
    this.classList.add('hold-active');
    this._setDragMode(true);
  }

  onHoldDragKey(dir) {
    this._setPct(dir === 'right' ? Math.min(100, this._pct + 5) : Math.max(0, this._pct - 5));
    if (this._pct === 100) this._celebrate();
    this._emitProgress();
  }

  onHoldDrag(e) {
    const rect = this._bar.getBoundingClientRect();
    if (!rect.width) return;
    const pct = Math.round(Math.max(0, Math.min(100, (e.endX - rect.left) / rect.width * 100)));
    this._setPct(pct);
  }

  onHoldDragEnd() {
    this.classList.remove('hold-active');
    this._setDragMode(false);
    if (this._pct === 100) this._celebrate();
    this._emitProgress();
  }

  get _canSwipe() {
    return this._editMode || this._failed || this._pct < 100;
  }

  // The host mixin stays the single gesture disambiguator — swipe, hold-drag
  // and tap all start on this one surface — and drives the row's reveal from
  // its own handlers. See docs/swipe-row.md → driven.
  onSwipeMove(e) {
    if (!this._canSwipe) return;
    this._row.swipeMove(e.dx);
  }

  onSwipe(e) {
    if (!this._canSwipe) { this._closeReveal(); return; }
    this._row.swipeEnd(e.dx);
  }

  // No pointerup arrives for an interrupted drag, so onSwipe never runs and the
  // bar would stay stranded wherever the dead gesture left it.
  onSwipeCancel() {
    this._row.swipeCancel();
  }

  // ── Private ───────────────────────────────────────────────────────────────

  _tap() {
    if (this._revealed) { this._closeReveal(); return; }
    this.dispatchEvent(new CustomEvent('goal-tap', {
      bubbles: true, composed: true, detail: { goal: this._goal },
    }));
  }

  peekHint(delay = 0) {
    if (!this._canSwipe) return;
    this.style.setProperty('--peek-delay', `${delay}ms`);
    this.classList.remove('peek-hint');
    void this.offsetWidth; // force reflow so removing+re-adding the class restarts the animation
    this.classList.add('peek-hint');
    setTimeout(() => this.classList.remove('peek-hint'), delay + 450);
  }

  get _revealed() { return !!this._row?.open; }

  _closeReveal() {
    this._row?.close();
  }

  _setPct(pct) {
    this._pct = Math.max(0, Math.min(100, pct));
    this._fill.style.width = `${this._pct}%`;
    this._bar.setAttribute('aria-valuenow', String(this._pct));
    if (this._pctLabel) this._pctLabel.textContent = `${this._pct}%`;
  }

  _setDragMode(active) {
    this._title.hidden    = active;
    this._pctLabel.hidden = !active;
  }

  _emitProgress() {
    this.dispatchEvent(new CustomEvent('goal-progress', {
      bubbles: true, composed: true, detail: { percentage: this._pct, goal: this._goal },
    }));
  }

  _updateActionBtn() {
    const btn = this.shadowRoot?.querySelector('#action');
    if (!btn) return;
    if (this._editMode)     btn.textContent = t('goal-item.delete');
    else if (this._failed)  btn.textContent = t('goal-item.restore');
    else                    btn.textContent = t('goal-item.fail');
  }

  _celebrate() {
    this._fill.classList.add('celebrate');
    this._fill.addEventListener('animationend', () => this._fill.classList.remove('celebrate'), { once: true });
    this.classList.add('celebrating');
    this.addEventListener('animationend', () => this.classList.remove('celebrating'), { once: true });
  }

  _update() {
    if (!this._bar) return;
    const pct    = this._goal?.percentage ?? 0;
    this._failed = pct < 0;
    const prevPct = this._pct;
    this._pct    = Math.max(0, pct);
    this.classList.toggle('failed', this._failed);
    this._title.textContent = this._goal?.title ?? '';
    this._bar.setAttribute('aria-label', this._goal?.title ?? '');
    this._setPct(this._pct);
    this._updateActionBtn();
    if (this._pct === 100 && prevPct !== undefined && prevPct < 100) this._celebrate();
  }
}

customElements.define('goal-item', GoalItem);
