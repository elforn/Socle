// @vitest-environment happy-dom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { boot, dispatch, reset } from '../../_lib/core/store/store.js';
import { _resetToast } from '../../_lib/modules/toast/toast.js';
import { reducer } from '../../app/store/reducer.js';
import '../../app/strings.js';
import '../../app/pages/home-page.js';
import '../../app/components/goal-item/goal-item.js';
import '../../app/components/year-header/year-header.js';

HTMLElement.prototype.setPointerCapture    = () => {};
HTMLElement.prototype.releasePointerCapture = () => {};

let dbSeq = 0;
function freshName() { return `home-page-test-${dbSeq++}`; }

function mount(year = 2026) {
  const el = document.createElement('home-page');
  el.params = { year: String(year) };
  document.body.appendChild(el);
  // Stub the year-header's menu dialog so showModal doesn't throw
  const header = el.shadowRoot.querySelector('year-header');
  if (header) {
    const dialog = header.shadowRoot.querySelector('dialog');
    if (dialog) { dialog.showModal = () => {}; dialog.close = () => {}; }
  }
  return el;
}

// _resetToast matters here: the toast module caches its container, and clearing
// document.body detaches it without the module noticing — later toasts would
// then render into a node no longer in the document.
afterEach(() => { _resetToast(); document.body.innerHTML = ''; reset(); });

describe('home-page — structure', () => {
  it('renders a <main> landmark', () => {
    const el = mount();
    expect(el.shadowRoot.querySelector('main')).not.toBeNull();
  });

  it('renders a year-header component', () => {
    const el = mount();
    expect(el.shadowRoot.querySelector('year-header')).not.toBeNull();
  });

  it('renders the capstone section', () => {
    const el = mount();
    expect(el.shadowRoot.querySelector('#capstone-section')).not.toBeNull();
  });

  it('renders milestone and wow sections', () => {
    const el = mount();
    expect(el.shadowRoot.querySelector('#milestone-section')).not.toBeNull();
    expect(el.shadowRoot.querySelector('#wow-section')).not.toBeNull();
  });
});

describe('home-page — capstone edit mode', () => {
  it('capstone section shows edit class when edit button clicked', () => {
    const el = mount();
    el.shadowRoot.querySelector('#capstone-edit-btn').click();
    expect(el.shadowRoot.querySelector('#capstone-section').classList.contains('edit')).toBe(true);
  });

  it('capstone edit button text becomes Done when active', () => {
    const el = mount();
    el.shadowRoot.querySelector('#capstone-edit-btn').click();
    expect(el.shadowRoot.querySelector('#capstone-edit-btn').textContent).toBe('Done');
  });

  it('capstone edit button text returns to Edit on second click', () => {
    const el = mount();
    el.shadowRoot.querySelector('#capstone-edit-btn').click();
    el.shadowRoot.querySelector('#capstone-edit-btn').click();
    expect(el.shadowRoot.querySelector('#capstone-edit-btn').textContent).toBe('Edit');
    expect(el.shadowRoot.querySelector('#capstone-section').classList.contains('edit')).toBe(false);
  });

  it('capstone edit is independent of milestone and wow edits', () => {
    const el = mount();
    el.shadowRoot.querySelector('#capstone-edit-btn').click();
    expect(el.shadowRoot.querySelector('#milestone-section').classList.contains('edit')).toBe(false);
    expect(el.shadowRoot.querySelector('#wow-section').classList.contains('edit')).toBe(false);
  });
});

describe('home-page — milestone edit mode', () => {
  it('milestone section shows edit class when edit button clicked', () => {
    const el = mount();
    el.shadowRoot.querySelector('#milestone-edit-btn').click();
    expect(el.shadowRoot.querySelector('#milestone-section').classList.contains('edit')).toBe(true);
  });

  it('milestone edit button text becomes Done when active', () => {
    const el = mount();
    el.shadowRoot.querySelector('#milestone-edit-btn').click();
    expect(el.shadowRoot.querySelector('#milestone-edit-btn').textContent).toBe('Done');
  });

  it('milestone edit button text returns to Edit on second click', () => {
    const el = mount();
    el.shadowRoot.querySelector('#milestone-edit-btn').click();
    el.shadowRoot.querySelector('#milestone-edit-btn').click();
    expect(el.shadowRoot.querySelector('#milestone-edit-btn').textContent).toBe('Edit');
    expect(el.shadowRoot.querySelector('#milestone-section').classList.contains('edit')).toBe(false);
  });

  it('wow section edit is independent of milestone edit', () => {
    const el = mount();
    el.shadowRoot.querySelector('#milestone-edit-btn').click();
    expect(el.shadowRoot.querySelector('#wow-section').classList.contains('edit')).toBe(false);
  });
});

describe('home-page — store integration', () => {
  it('renders capstone goal-items when goals dispatched', async () => {
    await boot({ dbName: freshName(), reducer });
    const el = mount(2026);
    await dispatch('goal:title-set', { year: '2026', id: 'c1', title: 'Grand Capstone' });
    await vi.waitFor(() =>
      expect(el.shadowRoot.querySelector('#capstone-list').querySelectorAll('goal-item').length).toBe(1)
    );
  });

  it('capstone section removes empty class when goals exist', async () => {
    await boot({ dbName: freshName(), reducer });
    const el = mount(2026);
    await dispatch('goal:title-set', { year: '2026', id: 'c1', title: 'Grand Capstone' });
    await vi.waitFor(() =>
      expect(el.shadowRoot.querySelector('#capstone-section').classList.contains('empty')).toBe(false)
    );
  });

  it('renders milestone goal-items when milestones dispatched', async () => {
    await boot({ dbName: freshName(), reducer });
    const el = mount(2026);
    await dispatch('milestone:title-set', { year: '2026', id: 'm1', title: 'Q1 target' });
    await vi.waitFor(() =>
      expect(el.shadowRoot.querySelector('#milestone-list').querySelectorAll('goal-item').length).toBe(1)
    );
  });

  it('milestone section removes empty class when items exist', async () => {
    await boot({ dbName: freshName(), reducer });
    const el = mount(2026);
    await dispatch('milestone:title-set', { year: '2026', id: 'm1', title: 'Q1' });
    await vi.waitFor(() =>
      expect(el.shadowRoot.querySelector('#milestone-section').classList.contains('empty')).toBe(false)
    );
  });

  it('renders wow goal-items when wow dispatched', async () => {
    await boot({ dbName: freshName(), reducer });
    const el = mount(2026);
    await dispatch('wow:title-set', { year: '2026', id: 'w1', title: 'First marathon' });
    await vi.waitFor(() =>
      expect(el.shadowRoot.querySelector('#wow-list').querySelectorAll('goal-item').length).toBe(1)
    );
  });

  it('does not show milestones for a different year', async () => {
    await boot({ dbName: freshName(), reducer });
    const el = mount(2026);
    await dispatch('milestone:title-set', { year: '2025', id: 'm1', title: 'Past milestone' });
    await vi.waitFor(() =>
      expect(el.shadowRoot.querySelector('#milestone-section').classList.contains('empty')).toBe(true)
    );
  });

  it('removes goal-item when milestone deleted', async () => {
    await boot({ dbName: freshName(), reducer });
    const el = mount(2026);
    await dispatch('milestone:title-set', { year: '2026', id: 'm1', title: 'Q1' });
    await vi.waitFor(() =>
      expect(el.shadowRoot.querySelector('#milestone-list').querySelectorAll('goal-item').length).toBe(1)
    );
    await dispatch('milestone:deleted', { year: '2026', id: 'm1' });
    await vi.waitFor(() =>
      expect(el.shadowRoot.querySelector('#milestone-list').querySelectorAll('goal-item').length).toBe(0)
    );
  });
});

// Swipe-to-delete used to dispatch *:deleted with no undo at all, while the
// dialog's own delete button had one — the same destructive action was
// recoverable or not depending on which route reached it.
describe('home-page — swipe-to-delete is undoable', () => {
  for (const [section, list, prefix, idPrefix] of [
    ['capstone',  '#capstone-list',  'goal',      'g'],
    ['milestone', '#milestone-list', 'milestone', 'm'],
    ['wow',       '#wow-list',       'wow',       'w'],
  ]) {
    it(`restores a deleted ${section} goal, with its progress, on undo`, async () => {
      await boot({ dbName: freshName(), reducer });
      const el = mount(2026);
      const id = `${idPrefix}1`;
      await dispatch(`${prefix}:title-set`, { year: '2026', id, title: 'Keep me' });
      await dispatch(`${prefix}:progress-set`, { year: '2026', id, percentage: 60 });

      const listEl = el.shadowRoot.querySelector(list);
      await vi.waitFor(() => expect(listEl.querySelectorAll('goal-item').length).toBe(1));

      listEl.querySelector('goal-item').dispatchEvent(new CustomEvent('goal-delete', {
        bubbles: true, composed: true, detail: { goal: { id, title: 'Keep me', percentage: 60 } },
      }));
      await vi.waitFor(() => expect(listEl.querySelectorAll('goal-item').length).toBe(0));

      // The toast carries the undo action — same mechanism as the dialog path.
      const undoBtn = [...document.querySelectorAll('.socle-toast-btn')].at(-1);
      expect(undoBtn, 'a delete must offer an undo').toBeTruthy();
      undoBtn.click();

      await vi.waitFor(() => expect(listEl.querySelectorAll('goal-item').length).toBe(1));
      // Progress survives the round trip — the reducer's upsert would otherwise
      // bring the goal back at 0.
      await vi.waitFor(() =>
        expect(listEl.querySelector('goal-item').shadowRoot.querySelector('.fill').style.width).toBe('60%')
      );
    });
  }
});

describe('home-page — goal dialog activity', () => {
  function stubDialogShow(el) {
    const dialog = el.shadowRoot.querySelector('#dialog');
    const modal = dialog.shadowRoot.querySelector('#modal');
    modal.show = () => {};
    return dialog;
  }

  it('opening an existing goal loads its real event history into the dialog', async () => {
    await boot({ dbName: freshName(), reducer });
    const el = mount(2026);
    const dialog = stubDialogShow(el);
    await dispatch('goal:title-set', { year: '2026', id: 'c1', title: 'Grand Capstone' });
    await dispatch('goal:progress-set', { year: '2026', id: 'c1', percentage: 40 });

    el.shadowRoot.querySelector('#capstone-list').dispatchEvent(new CustomEvent('goal-tap', {
      detail: { goal: { id: 'c1', title: 'Grand Capstone', percentage: 40 } },
    }));

    const modal = dialog.shadowRoot.querySelector('#modal');
    await vi.waitFor(() => expect(modal.tabCount).toBe(2));
    const items = dialog.shadowRoot.querySelectorAll('#activity-list .activity-item');
    expect(items.length).toBe(2);
    expect(items[0].textContent).toContain('40%');       // most recent event first
    expect(items[1].textContent).toContain('Grand Capstone');
  });

  it('opening the add-new-goal flow shows no activity tab (nothing has happened yet)', async () => {
    await boot({ dbName: freshName(), reducer });
    const el = mount(2026);
    const dialog = stubDialogShow(el);

    el.shadowRoot.querySelector('#add-capstone').click();

    const modal = dialog.shadowRoot.querySelector('#modal');
    await vi.waitFor(() => expect(modal.tabCount).toBe(1));
  });
});
