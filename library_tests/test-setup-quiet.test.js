/**
 * core/test-setup.js must not probe for localStorage — library developer test.
 *
 * Node 22+ defines globalThis.localStorage as a lazy accessor whose getter
 * emits an ExperimentalWarning when no --localstorage-file is configured.
 * Reading the global at all — even `typeof localStorage` — printed that warning
 * on every worker process of every test run, in every project on this version
 * of Socle. A downstream app diagnosed it and reported it upstream.
 *
 * The two shapes that look like fixes and are not:
 *   - `typeof localStorage === 'undefined'` — the original. Resolves correctly
 *     but triggers the warning as a side effect of asking.
 *   - `'localStorage' in globalThis` — silent, but reports true for a global
 *     that throws on first use, so the fake is skipped exactly when it is
 *     needed. Fails loudly later, in an unrelated test, which is worse.
 *
 * Assignment goes through the setter and is silent, so the fake is installed
 * unconditionally and nothing reads the global. This test pins that: any probe
 * reintroduced here brings the noise back without failing anything.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const src = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), '..', 'core', 'test-setup.js'),
  'utf8',
);

// Comments explain the traps by name, so only real code is examined.
const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

describe('core/test-setup.js installs the localStorage fake without reading the global', () => {
  it('does not use typeof on the bare localStorage identifier', () => {
    expect(code).not.toMatch(/typeof\s+localStorage/);
  });

  it('does not guard on the `in` operator, which reports a throwing global as present', () => {
    expect(code).not.toMatch(/['"]localStorage['"]\s+in\s+/);
  });

  it('still installs a complete Storage-like fake', () => {
    expect(code).toMatch(/localStorage\s*=/);
    for (const method of ['getItem', 'setItem', 'removeItem', 'clear']) {
      expect(code, `the fake must implement ${method}`).toContain(method);
    }
  });
});
