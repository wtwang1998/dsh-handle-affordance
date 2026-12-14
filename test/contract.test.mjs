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

// Guard (2): a tag that points at a commit other than the one a version was
// published from must fail loudly. Without this, "version already on npm" is a
// silent skip, and the workflow happy-paths into attaching release notes to the
// wrong commit — the near-miss this repository hit once already.
test('publish workflow: an already-published version must match this commit', () => {
  const wf = readFileSync(
    join(import.meta.dirname, '..', '.github', 'workflows', 'publish.yml'),
    'utf8',
  );
  assert.ok(
    wf.includes('scripts/verify-published-commit.mjs'),
    'the source check must run the verifier script',
  );
  assert.match(
    wf,
    /if:\s*steps\.npmcheck\.outputs\.exists\s*==\s*'true'/,
    'the source check only applies when the version already exists',
  );
  const checkIdx = wf.indexOf('scripts/verify-published-commit.mjs');
  const pubIdx = wf.indexOf('npm publish --provenance --access public');
  const releaseIdx = wf.indexOf('gh release create');
  assert.ok(checkIdx < pubIdx, 'the source check runs before publishing');
  assert.ok(checkIdx < releaseIdx, 'the source check runs before the release step');
});

// Every released version should end with a comparison link, the way the rest of
// the ecosystem does it. It is derived, never hand-written: the workflow reads
// the previous tag, so the link cannot go stale or point at the wrong range.
test('publish workflow: release notes end with a generated compare link', () => {
  const wf = readFileSync(
    join(import.meta.dirname, '..', '.github', 'workflows', 'publish.yml'),
    'utf8',
  );
  assert.ok(wf.includes('compare/'), 'a compare link is generated');
  assert.ok(wf.includes('fetch-depth: 0'), 'the checkout must fetch tags for the previous release');
  const changelogIdx = wf.indexOf('CHANGELOG.md');
  const compareIdx = wf.indexOf('compare/');
  assert.ok(compareIdx > changelogIdx, 'the compare link is appended after the changelog section is extracted');
});

// The verifier is a pure decision over published provenance, so its behaviour
// is pinned here rather than by asserting YAML text: a mismatch fails, an exact
// match passes, and an unreadable attestation warns instead of blocking a
// legitimate re-run.
import { commitFromAttestation, decideSourceCheck } from '../scripts/verify-published-commit.mjs';

const attestation = (commit) => {
  const statement = { predicate: { buildDefinition: { resolvedDependencies: [{ digest: { gitCommit: commit } }] } } };
  return { attestations: [{ bundle: { dsseEnvelope: { payload: Buffer.from(JSON.stringify(statement)).toString('base64') } } }] };
};

test('commitFromAttestation reads the git commit out of an npm attestation bundle', () => {
  assert.equal(commitFromAttestation(attestation('a'.repeat(40))), 'a'.repeat(40));
  assert.equal(commitFromAttestation({ dsseEnvelope: attestation('b'.repeat(40)).attestations[0].bundle.dsseEnvelope }), 'b'.repeat(40));
});

test('commitFromAttestation returns undefined instead of throwing on unusable input', () => {
  assert.equal(commitFromAttestation(undefined), undefined);
  assert.equal(commitFromAttestation({}), undefined);
  assert.equal(commitFromAttestation({ attestations: [{ bundle: { dsseEnvelope: { payload: 'not-base64-json' } } }] }), undefined);
});

test('decideSourceCheck: a version published from another commit fails the run', () => {
  const verdict = decideSourceCheck({ published: 'c'.repeat(40), current: 'd'.repeat(40), version: '1.0.2' });
  assert.equal(verdict.ok, false);
  assert.match(verdict.message, /1\.0\.2/);
});

test('decideSourceCheck: the same commit passes and an unknown commit only warns', () => {
  assert.equal(decideSourceCheck({ published: 'e'.repeat(40), current: 'e'.repeat(40), version: '1.0.2' }).ok, true);
  const unknown = decideSourceCheck({ published: undefined, current: 'f'.repeat(40), version: '1.0.2' });
  assert.equal(unknown.ok, true, 'an unreadable attestation must not block a legitimate re-run');
  assert.equal(unknown.warning, true);
});
