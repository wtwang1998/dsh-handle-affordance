// Seam 2 (agreed in grilling Q9): proximity judgement is a pure function
// over rectangles and pointer coords. Spec literals below come from the
// design decisions (inner 24px full, outer 48px zero), not from the impl.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';

globalThis.window = {
  __ModuleLoader__: {
    load(spec) { this._spec = spec; },
  },
};

const clientUrl = pathToFileURL(join(import.meta.dirname, '..', 'client.js')).href;
await import(clientUrl);

const factory = globalThis.window.__ModuleLoader__._spec.factory;
const fakeReact = { createElement: () => null, useEffect: () => {} };
const mod = factory((id) => {
  if (id === 'react') return fakeReact;
  throw new Error(`unexpected require: ${id}`);
});
assert.ok(mod, 'factory returns a module spec');

const proximity = factory.proximity;
assert.ok(proximity, 'factory exposes pure proximity helpers for testing');
const { horizontalGap, nearLevel, pointerOffsetY } = proximity;

test('horizontalGap: zero when pointer x is inside the strip rect', () => {
  const rect = { left: 100, right: 110 };
  assert.equal(horizontalGap(rect, 100), 0);
  assert.equal(horizontalGap(rect, 105), 0);
  assert.equal(horizontalGap(rect, 110), 0);
});

test('horizontalGap: distance to nearest edge outside the strip', () => {
  const rect = { left: 100, right: 110 };
  assert.equal(horizontalGap(rect, 90), 10);
  assert.equal(horizontalGap(rect, 120), 10);
  assert.equal(horizontalGap(rect, 0), 100);
});

test('nearLevel: full inside 24px, zero at and beyond 48px, linear between', () => {
  assert.equal(nearLevel(0), 1);
  assert.equal(nearLevel(24), 1);
  assert.equal(nearLevel(36), 0.5);
  assert.equal(nearLevel(48), 0);
  assert.equal(nearLevel(96), 0);
});

test('pointerOffsetY: mirrors host formula clientY - rectTop (unclamped)', () => {
  assert.equal(pointerOffsetY(150, 100), 50);
  assert.equal(pointerOffsetY(80, 100), -20);
});

// Seam S1 (confirmed in grilling): module registration. The host loader
// receives this package id and the factory; a drift here silently breaks
// installation while every pure-function test stays green.
test('module registration: loader receives the package id and a factory', () => {
  const spec = globalThis.window.__ModuleLoader__._spec;
  assert.equal(spec.id, '@wtwang1998/dsh-handle-affordance');
  assert.equal(typeof spec.factory, 'function');
  assert.equal(spec.factory, factory);
});

// Regression (1.0.2): the host concatenates a batch of plugins into ONE classic
// script, and when that batch is interrupted before this plugin's chunk runs,
// the loader falls back to re-executing this file on its own. Classic scripts
// share the page's global lexical environment, so a top-level `const` made that
// replay die with "Identifier ... has already been declared" BEFORE
// `__ModuleLoader__.load`, and the plugin stayed unregistered on every retry.
// Executing the file twice as a classic script pins the invariant.
test('classic-script replay: re-executing this file must not throw', async () => {
  const { readFileSync } = await import('node:fs');
  const vm = await import('node:vm');
  const src = readFileSync(new URL('../client.js', import.meta.url), 'utf8');
  vm.runInThisContext(src, { filename: 'batch-run-1.js' });
  assert.doesNotThrow(
    () => vm.runInThisContext(src, { filename: 'fallback-replay-2.js' }),
    'a one-resource replay must parse cleanly: nothing may be declared at top level',
  );
});
