// Seam 1 (agreed in grilling Q9): static CSS/JS contract. All expected
// values are literals from the design decisions (grilling rounds 1-2):
// resting line 1px l2 with 64px faded ends, no resting grabber, segment
// follows --dsh-width-handle-pointer-y, outer handles deepen on
// hover/near/drag, 120ms fade, JS proximity wiring present.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const src = readFileSync(join(import.meta.dirname, '..', 'client.js'), 'utf8');
const cssStart = src.indexOf('const CSS = `') + 'const CSS = `'.length;
const cssEnd = src.indexOf('`;', cssStart);
assert.ok(cssStart > 0 && cssEnd > cssStart, 'CSS template literal found');
const css = src.slice(cssStart, cssEnd);

function blockAfter(selectorRegex) {
  const m = css.match(selectorRegex);
  assert.ok(m, `rule block found for ${selectorRegex}`);
  return m[1];
}

test('conversation resting line: 1px, l2, 64px faded ends', () => {
  const block = blockAfter(/div\[data-width-handle\]::after\s*\{([^}]*)\}/);
  assert.match(block, /width:\s*1px/);
  assert.match(block, /var\(--dsw-alias-border-l2\)/);
  assert.match(block, /64px/);
  assert.match(block, /transparent/);
});

test('no thick bars anywhere (old 3px lines are gone)', () => {
  assert.ok(!css.includes('width: 3px'), 'no width: 3px in CSS');
  assert.ok(!css.includes('56px'), 'no 56px resting grip height');
});

test('conversation segment: ::before follows pointer Y with l4 core, hidden at rest', () => {
  const block = blockAfter(/div\[data-width-handle\]::before\s*\{([^}]*)\}/);
  assert.match(block, /--dsh-width-handle-pointer-y/);
  assert.match(block, /var\(--dsw-alias-border-l4\)/);
  assert.match(block, /opacity:\s*var\(--avr-near,\s*0\)/);
});

test('segment appears only via JS near or host drag, never pure CSS hover (stale Y)', () => {
  assert.ok(css.includes('[data-width-handle][data-dragging]::before'));
  assert.ok(!css.includes('[data-width-handle]:hover::before'),
    'pure :hover must not reveal the segment at a stale Y');
});

test('outer resting line: 1px, l2, 64px faded ends', () => {
  const block = blockAfter(/\[data-side='rightbar'\]::after\s*\{([^}]*)\}/);
  assert.match(block, /width:\s*1px/);
  assert.match(block, /var\(--dsw-alias-border-l2\)/);
  assert.match(block, /64px/);
  assert.match(block, /transparent/);
});

test('outer lines deepen to l4 on near/drag', () => {
  assert.ok(css.includes("[data-side='sidebar'][data-near]"));
  assert.ok(css.includes("[data-side='sidebar'][data-dragging]"));
  const block = blockAfter(/\[data-side='rightbar'\]\[data-dragging\]::after[^{]*\{([^}]*)\}/);
  assert.match(block, /var\(--dsw-alias-border-l4\)/);
});

test('near fade transition is 120ms', () => {
  assert.match(css, /120ms/);
});

test('JS proximity wiring: pointermove drives --avr-near, pointer-y and data-near', () => {
  assert.ok(src.includes("'pointermove'"));
  assert.ok(src.includes("setProperty('--avr-near'"));
  assert.ok(src.includes("setProperty('--dsh-width-handle-pointer-y'"));
  assert.ok(src.includes("toggleAttribute('data-near'"));
  assert.ok(src.includes('MutationObserver'), 'late-mounted handles recollect via observer');
});

test('publish workflow: stable-tag OIDC publish, guarded and test-first', () => {
  const wf = readFileSync(
    join(import.meta.dirname, '..', '.github', 'workflows', 'publish.yml'),
    'utf8',
  );
  assert.match(wf, /tags:\s*\n\s*-\s*'v\[0-9\]\+\.\[0-9\]\+\.\[0-9\]\+'/);
  assert.match(wf, /id-token:\s*write/);
  assert.match(wf, /contents:\s*write/);
  assert.match(wf, /actions\/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1/);
  assert.match(wf, /actions\/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce/);
  assert.match(wf, /node-version:\s*'24\.24\.0'/);
  assert.ok(!wf.includes('secrets.NPM_TOKEN'), 'no long-lived npm token may be wired in');
  assert.ok(
    wf.includes('package.json') && wf.includes('GITHUB_REF_NAME'),
    'tag/version guard present',
  );
  assert.ok(wf.includes('CHANGELOG.md'), 'changelog preflight present');
  const testIdx = wf.indexOf('node --test');
  const pubIdx = wf.indexOf('npm publish --provenance --access public');
  assert.ok(testIdx > 0 && pubIdx > testIdx, 'tests run before publish');
  assert.ok(wf.includes('gh release create'), 'github release step present');
});
