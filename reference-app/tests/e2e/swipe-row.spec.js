import { test, expect } from '@playwright/test';

// Covers what unit tests structurally cannot: real pointer events through the
// Gestures mixin driving <swipe-row>'s reveal. happy-dom does not deliver a
// pointer sequence faithfully, and the whole point of `driven` mode is that the
// host's disambiguator and the row cooperate over one real gesture.

const currentYear = new Date().getFullYear();

const HOME = `document.querySelector('app-router').shadowRoot.querySelector('home-page')`;

async function waitForPage(page) {
  await page.waitForFunction(() =>
    !!document.querySelector('app-router')?.shadowRoot?.querySelector('home-page')
  );
}

async function createMilestone(page, title) {
  await page.evaluate(() => {
    document.querySelector('app-router').shadowRoot
      .querySelector('home-page').shadowRoot.querySelector('#milestone-edit-btn').click();
  });
  await page.evaluate(() => {
    document.querySelector('app-router').shadowRoot
      .querySelector('home-page').shadowRoot.querySelector('#add-milestone').click();
  });
  await page.waitForFunction(() => {
    const d = document.querySelector('app-router')?.shadowRoot
      ?.querySelector('home-page')?.shadowRoot
      ?.querySelector('goal-dialog')?.shadowRoot
      ?.querySelector('#modal')?.shadowRoot?.querySelector('dialog');
    return d?.open;
  });
  await page.evaluate((t) => {
    const root = document.querySelector('app-router').shadowRoot
      .querySelector('home-page').shadowRoot.querySelector('goal-dialog').shadowRoot;
    const inp = root.querySelector('input');
    inp.value = t;
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    root.querySelector('#save').click();
  }, title);
  await page.waitForFunction(() => {
    const list = document.querySelector('app-router').shadowRoot
      .querySelector('home-page').shadowRoot.querySelector('#milestone-list');
    return list?.querySelectorAll('goal-item').length === 1;
  });
}

function barBox(page) {
  return page.evaluate(() => {
    const item = document.querySelector('app-router').shadowRoot
      .querySelector('home-page').shadowRoot
      .querySelector('#milestone-list').querySelector('goal-item');
    const r = item.shadowRoot.querySelector('.bar').getBoundingClientRect();
    return { x: r.x, y: r.y, width: r.width, height: r.height };
  });
}

// Reads the row's own state rather than a transform string — this is the
// library-side contract goal-item drives.
function rowOpen(page) {
  return page.evaluate(() => {
    const item = document.querySelector('app-router').shadowRoot
      .querySelector('home-page').shadowRoot
      .querySelector('#milestone-list').querySelector('goal-item');
    return item.shadowRoot.querySelector('swipe-row').open;
  });
}

async function ensureEditMode(page) {
  const inEditMode = () => page.evaluate(() =>
    document.querySelector('app-router').shadowRoot
      .querySelector('home-page').shadowRoot
      .querySelector('#milestone-list').querySelector('goal-item')
      .classList.contains('edit-mode')
  );
  if (await inEditMode()) return;
  await page.evaluate(() => {
    document.querySelector('app-router').shadowRoot
      .querySelector('home-page').shadowRoot.querySelector('#milestone-edit-btn').click();
  });
  await page.waitForFunction(() =>
    document.querySelector('app-router').shadowRoot
      .querySelector('home-page').shadowRoot
      .querySelector('#milestone-list').querySelector('goal-item')
      .classList.contains('edit-mode')
  );
}

async function swipeBar(page, dx) {
  const box = await barBox(page);
  const y = box.y + box.height / 2;
  const startX = box.x + box.width - 20;
  await page.mouse.move(startX, y);
  await page.mouse.down();
  // Several steps: the mixin needs to see movement cross its threshold and
  // classify the gesture before the row gets driven at all.
  for (let i = 1; i <= 6; i++) await page.mouse.move(startX + (dx * i) / 6, y);
  await page.mouse.up();
}

test.describe('swipe-row driven by goal-item', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(`/${currentYear}`);
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
    await waitForPage(page);
    await createMilestone(page, 'Swipe me');
  });

  test('a left swipe past the threshold opens the reveal and leaves the item in place', async ({ page }) => {
    await swipeBar(page, -70);
    await page.waitForFunction(() =>
      document.querySelector('app-router').shadowRoot
        .querySelector('home-page').shadowRoot
        .querySelector('#milestone-list').querySelector('goal-item')
        .shadowRoot.querySelector('swipe-row').open === true
    );
    expect(await rowOpen(page)).toBe(true);

    // commit="tap" — the swipe itself must never delete.
    const count = await page.evaluate(() =>
      document.querySelector('app-router').shadowRoot
        .querySelector('home-page').shadowRoot
        .querySelector('#milestone-list').querySelectorAll('goal-item').length
    );
    expect(count).toBe(1);
  });

  test('a short swipe snaps back without opening', async ({ page }) => {
    await swipeBar(page, -12);
    expect(await rowOpen(page)).toBe(false);
  });

  test('hold-drag still sets progress on the same surface the swipe uses', async ({ page }) => {
    const box = await barBox(page);
    const y = box.y + box.height / 2;
    await page.mouse.move(box.x + 10, y);
    await page.mouse.down();
    // The mixin's hold threshold is 500ms; stay still until it activates.
    await page.waitForFunction(() =>
      document.querySelector('app-router').shadowRoot
        .querySelector('home-page').shadowRoot
        .querySelector('#milestone-list').querySelector('goal-item')
        .classList.contains('hold-active'), null, { timeout: 2000 });
    await page.mouse.move(box.x + box.width * 0.5, y);
    await page.mouse.up();

    await page.waitForFunction(() => {
      const fill = document.querySelector('app-router').shadowRoot
        .querySelector('home-page').shadowRoot
        .querySelector('#milestone-list').querySelector('goal-item')
        .shadowRoot.querySelector('.fill');
      return parseInt(fill.style.width, 10) > 20;
    });

    // And the reveal was never opened by the hold-drag.
    expect(await rowOpen(page)).toBe(false);
  });

  test('deleting from the revealed button offers an undo that restores the goal', async ({ page }) => {
    // The revealed button is Fail / Restore / Delete depending on state — only
    // edit mode makes it a delete. createMilestone already turned edit mode on,
    // so assert that rather than toggling blind and flipping it back off.
    await ensureEditMode(page);
    await swipeBar(page, -70);
    await page.waitForFunction(() =>
      document.querySelector('app-router').shadowRoot
        .querySelector('home-page').shadowRoot
        .querySelector('#milestone-list').querySelector('goal-item')
        .shadowRoot.querySelector('swipe-row').open === true
    );

    await page.evaluate(() => {
      document.querySelector('app-router').shadowRoot
        .querySelector('home-page').shadowRoot
        .querySelector('#milestone-list').querySelector('goal-item')
        .shadowRoot.querySelector('#action').click();
    });
    await page.waitForFunction(() =>
      document.querySelector('app-router').shadowRoot
        .querySelector('home-page').shadowRoot
        .querySelector('#milestone-list').querySelectorAll('goal-item').length === 0
    );

    const undo = page.locator('.socle-toast-btn').last();
    await expect(undo).toBeVisible();
    await undo.click();

    await page.waitForFunction(() =>
      document.querySelector('app-router').shadowRoot
        .querySelector('home-page').shadowRoot
        .querySelector('#milestone-list').querySelectorAll('goal-item').length === 1
    );
  });
});
