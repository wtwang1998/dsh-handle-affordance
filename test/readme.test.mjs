// Docs contract: both READMEs must stay aligned with repository reality
// (install commands, badges, screenshots, language links, test files).
// Expected literals below are the agreed specs from the README rewrite
// (community skeleton), not derived from the current README text.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const en = readFileSync(join(root, 'README.md'), 'utf8');
const zh = readFileSync(join(root, 'README.zh-CN.md'), 'utf8');
const both = [
  ['README.md', en],
  ['README.zh-CN.md', zh],
];

const PKG = '@wtwang1998/dsh-handle-affordance';
const CLI_INSTALL = `dsh plugin --profile web add ${PKG}`;
const TEST_FILES = ['contract.test.mjs', 'manifest.test.mjs', 'proximity-dom.test.mjs', 'proximity.test.mjs', 'readme.test.mjs'];

test('both READMEs give the CLI install command with the full package name', () => {
  for (const [name, doc] of both) {
    assert.ok(doc.includes(CLI_INSTALL), `${name} missing CLI install command`);
  }
});

test('both READMEs carry the npm version badge for the scoped package', () => {
  for (const [name, doc] of both) {
    assert.ok(
      doc.includes('img.shields.io/npm/v/@wtwang1998%2Fdsh-handle-affordance.svg'),
      `${name} missing npm version badge`,
    );
  }
});

test('both READMEs embed the animated preview illustration and no local screenshots', () => {
  assert.ok(existsSync(join(root, 'docs/preview.svg')), 'docs/preview.svg exists in repo');
  const svg = readFileSync(join(root, 'docs/preview.svg'), 'utf8');
  assert.ok(svg.includes('<animate'), 'preview.svg is animated (SMIL)');
  for (const [name, doc] of both) {
    assert.ok(doc.includes('docs/preview.svg'), `${name} references docs/preview.svg`);
    assert.ok(!doc.includes('screenshots/'), `${name} must not embed local screenshots`);
  }
});

test('language switch: current language bold, other linked, both directions', () => {
  // Markdown or equivalent HTML inside the centered hero both count:
  // GitHub does not parse Markdown links inside raw HTML blocks.
  const bold = (doc, text) => doc.includes(`**${text}**`) || doc.includes(`<strong>${text}</strong>`);
  const linked = (doc, href, text) =>
    doc.includes(`[${text}](${href})`) || doc.includes(`href="${href}"`);
  assert.ok(bold(en, 'English'));
  assert.ok(linked(en, 'README.zh-CN.md', '简体中文'));
  assert.ok(bold(zh, '简体中文'));
  assert.ok(linked(zh, 'README.md', 'English'));
});

test('both READMEs state the verified host versions and hard-refresh step', () => {
  for (const [name, doc] of both) {
    assert.ok(doc.includes('0.2.2-rc.5'), `${name} missing verified host version`);
    assert.ok(doc.includes('0.2.2-rc.1'), `${name} missing oldest verified host version`);
    assert.ok(doc.includes('Ctrl+Shift+R'), `${name} missing hard-refresh instruction`);
  }
});

test('documented test files match the actual test directory', () => {
  const actual = readdirSync(join(root, 'test')).filter((f) => f.endsWith('.test.mjs')).sort();
  assert.deepEqual(actual, [...TEST_FILES].sort());
  for (const [name, doc] of both) {
    for (const f of TEST_FILES) {
      assert.ok(doc.includes(f), `${name} missing test file ${f}`);
    }
  }
});

test('both READMEs link the MIT LICENSE file', () => {
  for (const [name, doc] of both) {
    assert.ok(doc.includes('](LICENSE)'), `${name} missing LICENSE link`);
  }
});

// Troubleshooting guide: it ships inside the package (files includes "docs"),
// so a guide nobody links is a guide nobody reads. Each language links its own
// file, and the incident anchors keep the file from being emptied into a stub.
test('troubleshooting guide exists in both languages and each README links its own', () => {
  assert.ok(existsSync(join(root, 'docs/TROUBLESHOOTING.md')), 'docs/TROUBLESHOOTING.md exists');
  assert.ok(existsSync(join(root, 'docs/TROUBLESHOOTING.zh.md')), 'docs/TROUBLESHOOTING.zh.md exists');
  assert.ok(en.includes('docs/TROUBLESHOOTING.md'), 'README.md links the English guide');
  assert.ok(zh.includes('docs/TROUBLESHOOTING.zh.md'), 'README.zh-CN.md links the Chinese guide');
});

test('troubleshooting guide keeps the anchors that make it useful', () => {
  const guide = readFileSync(join(root, 'docs/TROUBLESHOOTING.zh.md'), 'utf8');
  for (const anchor of ['loaded without registering', 'rev', 'Identifier']) {
    assert.ok(guide.includes(anchor), `guide mentions ${anchor}`);
  }
});

// The publish workflow copies a version section into the GitHub Release, and
// GitHub renders a single newline there as <br>. A hand-wrapped paragraph
// therefore shows up as one line per source line, leaving a ragged column of
// white space on the right. Author one line per paragraph and per bullet.
test('changelog: every version section carries no hard wraps', () => {
  const changelog = readFileSync(join(root, 'CHANGELOG.md'), 'utf8');
  const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  const blockStart = /^(#{1,6}\s|[-*+]\s|\d+\.\s|```|\|)/;
  const sections = changelog.split(/^(?=## )/m).filter((part) => part.startsWith('## '));
  assert.ok(sections.some((part) => part.startsWith(`## ${version} `)), `CHANGELOG.md has a section for ${version}`);
  for (const section of sections) {
    const title = section.split('\n', 1)[0].trim();
    const lines = section.split('\n');
    lines.forEach((line, index) => {
      assert.ok(
        !/^\s{2,}\S/.test(line),
        `${title}: line ${index + 1} is an indented continuation; join it into the bullet above: ${line.trim().slice(0, 60)}`,
      );
    });
    for (let i = 0; i < lines.length - 1; i += 1) {
      const current = lines[i];
      const next = lines[i + 1];
      if (current.trim() === '' || next.trim() === '') continue;
      if (blockStart.test(current) || blockStart.test(next)) continue;
      assert.fail(`${title}: lines ${i + 1}-${i + 2} wrap one paragraph; join them: ${current.trim().slice(0, 60)}`);
    }
  }
});

// A release note answers "what is different for me, and do I need to act?".
// Diagnosis, verification logs and release-pipeline internals belong in
// docs/TROUBLESHOOTING.md, the Discussion, or the PR — not here. Both rules are
// content-agnostic: a length budget and a short list of process headings.
test('changelog: version sections stay release-note sized and skip process headings', () => {
  const changelog = readFileSync(join(root, 'CHANGELOG.md'), 'utf8');
  const sections = changelog.split(/^(?=## )/m).filter((part) => part.startsWith('## '));
  assert.ok(sections.length > 0, 'CHANGELOG.md has version sections');
  const processHeading = /^#{3,}\s*(验证|发布链路|上游|Prior Art|Verification)\s*$/m;
  for (const section of sections) {
    const title = section.split('\n', 1)[0].trim();
    assert.ok(
      section.length <= 1200,
      `${title} is ${section.length} characters; keep a release note under 1200`,
    );
    assert.ok(!processHeading.test(section), `${title} carries a process heading; move it to the guide or the Discussion`);
  }
});
