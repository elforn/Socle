import { test, expect } from '@playwright/test';

const currentYear = new Date().getFullYear();

async function waitForPage(page) {
  await page.waitForFunction(() =>
    !!document.querySelector('app-router')?.shadowRoot?.querySelector('home-page')
  );
}

function yearHeader(page, selector) {
  return page.evaluate((sel) => {
    const yh = document.querySelector('app-router').shadowRoot
      .querySelector('home-page').shadowRoot
      .querySelector('year-header');
    return sel ? yh.shadowRoot.querySelector(sel) : yh;
  }, selector);
}

async function clickInYearHeader(page, selector) {
  await page.evaluate((sel) => {
    document.querySelector('app-router').shadowRoot
      .querySelector('home-page').shadowRoot
      .querySelector('year-header').shadowRoot
      .querySelector(sel).click();
  }, selector);
}

async function openLanguageSheet(page) {
  await clickInYearHeader(page, '#menu-btn');
  await clickInYearHeader(page, '#language-btn');
}

async function switchLocale(page, locale) {
  await openLanguageSheet(page);
  await page.evaluate((loc) => {
    document.querySelector('app-router').shadowRoot
      .querySelector('home-page').shadowRoot
      .querySelector('year-header').shadowRoot
      .querySelector(`#lang-sheet [data-locale="${loc}"]`).click();
  }, locale);
  await page.waitForLoadState('domcontentloaded');
  await waitForPage(page);
}

async function editBtnText(page) {
  return page.evaluate(() =>
    document.querySelector('app-router').shadowRoot
      .querySelector('home-page').shadowRoot
      .querySelector('#capstone-edit-btn')?.textContent?.trim()
  );
}

test.describe('Language picker', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(`/${currentYear}`);
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
    await waitForPage(page);
  });

  test.afterEach(async ({ page }) => {
    // Reset locale via localStorage so subsequent tests start in English
    await page.evaluate(() => localStorage.removeItem('locale'));
  });

  test('language sub-sheet lists EN, FR and CA options', async ({ page }) => {
    await openLanguageSheet(page);
    const locales = await page.evaluate(() =>
      Array.from(
        document.querySelector('app-router').shadowRoot
          .querySelector('home-page').shadowRoot
          .querySelector('year-header').shadowRoot
          .querySelectorAll('#lang-sheet [data-locale]')
      ).map(b => b.dataset.locale)
    );
    expect(locales).toEqual(expect.arrayContaining(['en', 'fr', 'ca']));
  });

  test('switching to French renders French strings', async ({ page }) => {
    await switchLocale(page, 'fr');
    expect(await editBtnText(page)).toBe('Modifier');
  });

  test('switching to Catalan renders Catalan strings', async ({ page }) => {
    await switchLocale(page, 'ca');
    expect(await editBtnText(page)).toBe('Edita');
  });

  test('selected locale persists across reload', async ({ page }) => {
    await switchLocale(page, 'fr');
    await page.reload();
    await waitForPage(page);
    expect(await editBtnText(page)).toBe('Modifier');
  });

  test('a first visit does not persist a locale choice', async ({ page }) => {
    expect(await page.evaluate(() => localStorage.getItem('locale'))).toBeNull();
    expect(await editBtnText(page)).toBe('Edit');
  });

  test('html lang follows the selected locale', async ({ page }) => {
    expect(await page.evaluate(() => document.documentElement.lang)).toBe('en');
    await switchLocale(page, 'ca');
    expect(await page.evaluate(() => document.documentElement.lang)).toBe('ca');
  });

  test('switching back to English restores English strings', async ({ page }) => {
    await switchLocale(page, 'fr');
    await switchLocale(page, 'en');
    expect(await editBtnText(page)).toBe('Edit');
  });
});
