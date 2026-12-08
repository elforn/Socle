import { AppElement } from '../../_lib/core/app-element.js';
import { navigate } from '../../_lib/core/router/router.js';
import * as Store from '../../_lib/core/store/store.js';
import { t } from '../../_lib/core/strings.js';
import { toast } from '../../_lib/modules/toast/toast.js';
import { withUndo } from '../../_lib/modules/toast/undo.js';
import '../components/year-header/year-header.js';
import '../components/goal-item/goal-item.js';
import '../components/goal-dialog/goal-dialog.js';

// capstone maps to 'goal' because capstone is the primary goal type; the event
// types were named before the three-section structure existed.
const EVENT_PREFIX = { capstone: 'goal', milestone: 'milestone', wow: 'wow' };

class HomePage extends AppElement {
  template() {
    return `
      <style>
        :host {
          display: block;
          --page-padding: var(--space-5);
        }

        main {
          display: flex;
          flex-direction: column;
          gap: var(--space-4);
          padding: 0 var(--page-padding);
          padding-block-start: calc(var(--update-banner-height, 0px) + var(--year-header-height, calc(var(--safe-area-top) + var(--space-2) + var(--touch-target) + var(--space-1) + var(--header-strip-height))) + var(--space-5));
          padding-block-end: calc(var(--safe-area-bottom) + var(--space-4));
        }

        .section-heading {
          font-size: var(--font-size-caption);
          font-weight: var(--font-weight-semibold);
          color: var(--color-accent);
          text-transform: uppercase;
          letter-spacing: 0.08em;
        }

        .section-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-block-end: var(--space-1);
        }

        .edit-btn {
          font-size: var(--font-size-caption);
          font-weight: var(--font-weight-semibold);
          color: var(--color-text-muted);
          background: none;
          border: none;
          cursor: pointer;
          padding-block: var(--space-1);
          padding-inline: var(--space-2);
          border-radius: var(--radius-sm);
        }

        .edit-btn:focus-visible {
          outline: 2px solid var(--color-accent);
          outline-offset: 2px;
        }

        .list-section {
          display: flex;
          flex-direction: column;
        }


        .item-list {
          display: flex;
          flex-direction: column;
          gap: var(--space-2);
        }

        #capstone-list goal-item {
          --goal-item-height: 60px;
        }

        .add-row {
          margin-block-start: var(--space-2);
          display: none;
          inline-size: 100%;
          min-block-size: var(--touch-target);
          background: none;
          border: 1px dashed var(--color-border);
          border-radius: var(--radius-md);
          align-items: center;
          justify-content: center;
          gap: var(--space-2);
          cursor: pointer;
          color: var(--color-text-muted);
          font-size: var(--font-size-caption);
          font-weight: var(--font-weight-medium);
          font-family: var(--font-family);
          padding-inline: var(--space-3);
        }

        .list-section.edit .add-row { display: flex; }

        .add-row:focus-visible {
          outline: 2px solid var(--color-accent);
          outline-offset: 2px;
        }

      </style>

      <year-header id="header"></year-header>

      <main>
        <section id="capstone-section" class="list-section empty" aria-label="${t('home-page.capstone-section')}">
          <div class="section-header">
            <h2 class="section-heading">${t('home-page.capstone-section')}</h2>
            <button class="edit-btn" id="capstone-edit-btn">${t('home-page.edit')}</button>
          </div>
          <div id="capstone-list" class="item-list" role="list"></div>
          <button class="add-row" id="add-capstone">+ ${t('goal-item.add-capstone')}</button>
        </section>

        <section id="milestone-section" class="list-section empty" aria-label="${t('home-page.milestone-section')}">
          <div class="section-header">
            <h2 class="section-heading">${t('home-page.milestone-section')}</h2>
            <button class="edit-btn" id="milestone-edit-btn">${t('home-page.edit')}</button>
          </div>
          <div id="milestone-list" class="item-list" role="list"></div>
          <button class="add-row" id="add-milestone">+ ${t('goal-item.add-milestone')}</button>
        </section>

        <section id="wow-section" class="list-section empty" aria-label="${t('home-page.wow-section')}">
          <div class="section-header">
            <h2 class="section-heading">${t('home-page.wow-section')}</h2>
            <button class="edit-btn" id="wow-edit-btn">${t('home-page.edit')}</button>
          </div>
          <div id="wow-list" class="item-list" role="list"></div>
          <button class="add-row" id="add-wow">+ ${t('goal-item.add-wow')}</button>
        </section>
      </main>

      <goal-dialog id="dialog"></goal-dialog>
    `;
  }

  subscribe() {
    this._year   = Number(this.params?.year);
    this._header = this.shadowRoot.querySelector('#header');
    this._dialog = this.shadowRoot.querySelector('#dialog');
    this._editingSection = 'capstone';
    this._editingGoal    = null;

    const capstoneSection  = this.shadowRoot.querySelector('#capstone-section');
    const milestoneSection = this.shadowRoot.querySelector('#milestone-section');
    const wowSection       = this.shadowRoot.querySelector('#wow-section');
    this._capstoneList  = this.shadowRoot.querySelector('#capstone-list');
    this._milestoneList = this.shadowRoot.querySelector('#milestone-list');
    this._wowList       = this.shadowRoot.querySelector('#wow-list');

    // ── Header ────────────────────────────────────────────────────────────

    this._header.year = this._year;

    this._onYearNavigate = e => navigate(`/${e.detail.year}`);
    this._header.addEventListener('year-navigate', this._onYearNavigate);

    // ── Per-section edit ──────────────────────────────────────────────────

    const capstoneEditBtn  = this.shadowRoot.querySelector('#capstone-edit-btn');
    const milestoneEditBtn = this.shadowRoot.querySelector('#milestone-edit-btn');
    const wowEditBtn       = this.shadowRoot.querySelector('#wow-edit-btn');
    this._capstoneEdit  = false;
    this._milestoneEdit = false;
    this._wowEdit       = false;

    this._onCapstoneEdit = () => {
      this._capstoneEdit = !this._capstoneEdit;
      capstoneSection.classList.toggle('edit', this._capstoneEdit);
      capstoneEditBtn.textContent = this._capstoneEdit ? t('home-page.done') : t('home-page.edit');
      const cItems = [...this._capstoneList.querySelectorAll('goal-item')];
      cItems.forEach((el, i) => { el.editMode = this._capstoneEdit; });
      if (this._capstoneEdit) cItems.forEach((el, i) => el.peekHint(i * 80));
    };
    capstoneEditBtn.addEventListener('click', this._onCapstoneEdit);

    this._onMilestoneEdit = () => {
      this._milestoneEdit = !this._milestoneEdit;
      milestoneSection.classList.toggle('edit', this._milestoneEdit);
      milestoneEditBtn.textContent = this._milestoneEdit ? t('home-page.done') : t('home-page.edit');
      const mItems = [...this._milestoneList.querySelectorAll('goal-item')];
      mItems.forEach((el, i) => { el.editMode = this._milestoneEdit; });
      if (this._milestoneEdit) mItems.forEach((el, i) => el.peekHint(i * 80));
    };
    milestoneEditBtn.addEventListener('click', this._onMilestoneEdit);

    this._onWowEdit = () => {
      this._wowEdit = !this._wowEdit;
      wowSection.classList.toggle('edit', this._wowEdit);
      wowEditBtn.textContent = this._wowEdit ? t('home-page.done') : t('home-page.edit');
      const wItems = [...this._wowList.querySelectorAll('goal-item')];
      wItems.forEach((el, i) => { el.editMode = this._wowEdit; });
      if (this._wowEdit) wItems.forEach((el, i) => el.peekHint(i * 80));
    };
    wowEditBtn.addEventListener('click', this._onWowEdit);

    // ── Store ─────────────────────────────────────────────────────────────

    this._onGoals = goals => {
      const items = goals?.[String(this._year)] ?? [];
      this._renderList(this._capstoneList, items, this._capstoneEdit);
      capstoneSection.classList.toggle('empty', items.length === 0);
    };
    Store.subscribe('goals', this._onGoals);

    this._onMilestones = milestone => {
      const items = milestone?.[String(this._year)] ?? [];
      this._renderList(this._milestoneList, items, this._milestoneEdit);
      milestoneSection.classList.toggle('empty', items.length === 0);
    };
    Store.subscribe('milestone', this._onMilestones);

    this._onWow = wow => {
      const items = wow?.[String(this._year)] ?? [];
      this._renderList(this._wowList, items, this._wowEdit);
      wowSection.classList.toggle('empty', items.length === 0);
    };
    Store.subscribe('wow', this._onWow);

    // A goal's activity tab shows its own slice of the append-only event log —
    // home-page owns Store access, so it fetches and filters before handing the
    // dialog an already-resolved list; goal-dialog itself stays store-agnostic.
    this._openDialog = async (goal, opts) => {
      const activity = goal ? (await Store.getAllEvents()).filter(e => e.payload?.id === goal.id) : [];
      this._dialog.open(goal, activity, opts);
    };

    // ── Capstone events ───────────────────────────────────────────────────

    this._onCapstoneGoalTap = e => {
      this._editingSection = 'capstone';
      this._editingGoal    = e.detail.goal;
      this._openDialog(e.detail.goal);
    };
    this._capstoneList.addEventListener('goal-tap', this._onCapstoneGoalTap);

    this._onCapstoneProgress = e => {
      Store.dispatch('goal:progress-set', { year: String(this._year), id: e.detail.goal.id, percentage: e.detail.percentage });
    };
    this._capstoneList.addEventListener('goal-progress', this._onCapstoneProgress);

    this._onCapstoneDelete = e => this._deleteWithUndo('capstone', e.detail.goal);
    this._capstoneList.addEventListener('goal-delete', this._onCapstoneDelete);

    this._onAddCapstone = () => {
      this._editingSection = 'capstone';
      this._editingGoal    = null;
      this._openDialog(null);
    };
    this.shadowRoot.querySelector('#add-capstone').addEventListener('click', this._onAddCapstone);

    // ── Milestone events ──────────────────────────────────────────────────

    this._onMilestoneGoalTap = e => {
      this._editingSection = 'milestone';
      this._editingGoal    = e.detail.goal;
      this._openDialog(e.detail.goal);
    };
    this._milestoneList.addEventListener('goal-tap', this._onMilestoneGoalTap);

    this._onMilestoneProgress = e => {
      Store.dispatch('milestone:progress-set', { year: String(this._year), id: e.detail.goal.id, percentage: e.detail.percentage });
    };
    this._milestoneList.addEventListener('goal-progress', this._onMilestoneProgress);

    this._onMilestoneDelete = e => this._deleteWithUndo('milestone', e.detail.goal);
    this._milestoneList.addEventListener('goal-delete', this._onMilestoneDelete);

    this._onAddMilestone = () => {
      this._editingSection = 'milestone';
      this._editingGoal    = null;
      this._openDialog(null);
    };
    this.shadowRoot.querySelector('#add-milestone').addEventListener('click', this._onAddMilestone);

    // ── Wow events ────────────────────────────────────────────────────────

    this._onWowGoalTap = e => {
      this._editingSection = 'wow';
      this._editingGoal    = e.detail.goal;
      this._openDialog(e.detail.goal);
    };
    this._wowList.addEventListener('goal-tap', this._onWowGoalTap);

    this._onWowProgress = e => {
      Store.dispatch('wow:progress-set', { year: String(this._year), id: e.detail.goal.id, percentage: e.detail.percentage });
    };
    this._wowList.addEventListener('goal-progress', this._onWowProgress);

    this._onWowDelete = e => this._deleteWithUndo('wow', e.detail.goal);
    this._wowList.addEventListener('goal-delete', this._onWowDelete);

    this._onAddWow = () => {
      this._editingSection = 'wow';
      this._editingGoal    = null;
      this._openDialog(null);
    };
    this.shadowRoot.querySelector('#add-wow').addEventListener('click', this._onAddWow);

    // ── Dialog save ───────────────────────────────────────────────────────

    this._onGoalSaved = e => {
      const prefix = EVENT_PREFIX[this._editingSection];
      const prior  = this._editingGoal;
      const id     = prior?.id ?? crypto.randomUUID();
      const year   = String(this._year);
      const title  = e.detail.title;
      Store.dispatch(`${prefix}:title-set`, { year, id, title });
      // Two actions on one toast: "Activity" jumps to the event log slice the save
      // just landed in, "Undo" reverses it — restoring the previous title for an
      // edit, or deleting the goal that this save created. Undo is last, so it sits
      // at the end edge.
      toast(t('home.toast-goal-saved'), 'success', {
        actions: [
          {
            label: t('home.toast-activity'),
            onClick: () => {
              this._editingGoal = { id, title };
              this._openDialog({ id, title }, { tab: 1 });
            },
          },
          {
            label: t('home.toast-undo'),
            onClick: () => prior
              ? Store.dispatch(`${prefix}:title-set`, { year, id, title: prior.title })
              : Store.dispatch(`${prefix}:deleted`, { year, id }),
          },
        ],
      });
    };
    this.shadowRoot.addEventListener('goal-saved', this._onGoalSaved);

    this._onDialogDelete = () => {
      const prefix = EVENT_PREFIX[this._editingSection];
      if (this._editingGoal) {
        const { id, title } = this._editingGoal;
        const year = String(this._year);
        withUndo({
          getSnapshot: () => ({ id, title }),
          apply: () => Store.dispatch(`${prefix}:deleted`, { year, id }),
          restore: snapshot => Store.dispatch(`${prefix}:title-set`, { year, id: snapshot.id, title: snapshot.title }),
          message: t('home.toast-goal-deleted'),
          undoLabel: t('home.toast-undo'),
        });
      }
    };
    this._dialog.addEventListener('goal-delete', this._onDialogDelete);
  }

  // Shared by all three sections' swipe-to-delete. Restores progress as well as
  // the title: the reducer's upsert recreates a deleted item at percentage 0, so
  // title-set alone would silently drop how far along the goal was — including
  // the -1 that means "failed".
  _deleteWithUndo(section, goal) {
    const prefix = EVENT_PREFIX[section];
    const year   = String(this._year);
    withUndo({
      getSnapshot: () => ({ ...goal }),
      apply: () => Store.dispatch(`${prefix}:deleted`, { year, id: goal.id }),
      restore: snapshot => {
        Store.dispatch(`${prefix}:title-set`, { year, id: snapshot.id, title: snapshot.title });
        Store.dispatch(`${prefix}:progress-set`, { year, id: snapshot.id, percentage: snapshot.percentage ?? 0 });
      },
      message: t('home.toast-goal-deleted'),
      undoLabel: t('home.toast-undo'),
    });
  }

  unsubscribe() {
    Store.unsubscribe('goals',     this._onGoals);
    Store.unsubscribe('milestone', this._onMilestones);
    Store.unsubscribe('wow',       this._onWow);

    this._header?.removeEventListener('year-navigate', this._onYearNavigate);

    this.shadowRoot.querySelector('#capstone-edit-btn')?.removeEventListener('click', this._onCapstoneEdit);
    this.shadowRoot.querySelector('#milestone-edit-btn')?.removeEventListener('click', this._onMilestoneEdit);
    this.shadowRoot.querySelector('#wow-edit-btn')?.removeEventListener('click', this._onWowEdit);

    this._capstoneList?.removeEventListener('goal-tap',      this._onCapstoneGoalTap);
    this._capstoneList?.removeEventListener('goal-progress', this._onCapstoneProgress);
    this._capstoneList?.removeEventListener('goal-delete',   this._onCapstoneDelete);
    this.shadowRoot.querySelector('#add-capstone')?.removeEventListener('click', this._onAddCapstone);

    this._milestoneList?.removeEventListener('goal-tap',      this._onMilestoneGoalTap);
    this._milestoneList?.removeEventListener('goal-progress', this._onMilestoneProgress);
    this._milestoneList?.removeEventListener('goal-delete',   this._onMilestoneDelete);
    this.shadowRoot.querySelector('#add-milestone')?.removeEventListener('click', this._onAddMilestone);

    this._wowList?.removeEventListener('goal-tap',      this._onWowGoalTap);
    this._wowList?.removeEventListener('goal-progress', this._onWowProgress);
    this._wowList?.removeEventListener('goal-delete',   this._onWowDelete);
    this.shadowRoot.querySelector('#add-wow')?.removeEventListener('click', this._onAddWow);

    this.shadowRoot.removeEventListener('goal-saved', this._onGoalSaved);
    this._dialog?.removeEventListener('goal-delete', this._onDialogDelete);
  }

  _renderList(container, items, editMode = false) {
    const byId = new Map();
    container.querySelectorAll('goal-item').forEach(el => {
      if (el._goal?.id) byId.set(el._goal.id, el);
    });

    const ordered = items.map(goal => {
      const el = byId.get(goal.id) ?? document.createElement('goal-item');
      byId.delete(goal.id);
      el.editMode = editMode;
      el.goal = goal;
      return el;
    });

    byId.forEach(el => el.remove());
    ordered.forEach(el => container.appendChild(el));
  }
}

customElements.define('home-page', HomePage);
