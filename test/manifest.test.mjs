// Seam S4 (confirmed in grilling): package manifest contract. Expected
// literals are the published package spec (scoped npm name, GitHub repo,
// bundle patch shape, declared engines.dsh host requirement), cross-checked
// across package.json, the bundle patch, the client module id,
// exports/files and locale detail paths. This is the seam the
// awesome-list installability check reads.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const PKG = '@wtwang1998/dsh-handle-affordance';

test('package identity: scoped name, MIT license, repository at this repo', () => {
  assert.equal(pkg.name, PKG);
  assert.equal(pkg.license, 'MIT');
  assert.ok(existsSync(join(root, 'LICENSE')), 'LICENSE file exists');
  assert.equal(pkg.repository.url, 'git+https://github.com/wtwang1998/dsh-handle-affordance.git');
});

test('bundle declaration: dsh.bundle patch exists and inserts this package', () => {
  assert.equal(pkg.dsh.bundle.patch, './cordis.patch.yml');
  const patch = readFileSync(join(root, 'cordis.patch.yml'), 'utf8');
  assert.match(patch, /-\s+insert:/);
  assert.ok(patch.includes('id: always-visible-resize-handles'));
  assert.ok(patch.includes(`name: '${PKG}'`), 'patch inserts the scoped package name');
  assert.equal(pkg.dsh.client.platform, 'web');
});

test('client module id matches the package name', () => {
  const src = readFileSync(join(root, 'client.js'), 'utf8');
  assert.ok(src.includes(`id: '${pkg.name}'`), 'client __ModuleLoader__ id equals package.json name');
});

test('exports targets exist and files whitelist covers them', () => {
  assert.ok(existsSync(join(root, 'index.js')));
  assert.ok(existsSync(join(root, 'client.js')));
  assert.ok(existsSync(join(root, 'icon.svg')));
  assert.ok(existsSync(join(root, 'locale', 'en.json')));
  assert.ok(existsSync(join(root, 'locale', 'zh.json')));
  assert.equal(pkg.exports['.'], './index.js');
  assert.equal(pkg.exports['./client'], './client.js');
  assert.equal(pkg.exports['./icon'], './icon.svg');
  for (const f of ['index.js', 'client.js', 'cordis.patch.yml', 'icon.svg', 'locale/*.json']) {
    assert.ok(pkg.files.includes(f), `files whitelist covers ${f}`);
  }
});

test('locale detail paths resolve inside the repo', () => {
  for (const loc of ['en', 'zh']) {
    const meta = JSON.parse(readFileSync(join(root, 'locale', `${loc}.json`), 'utf8')).meta;
    assert.ok(meta.detail.startsWith('docs/'), `${loc} detail under docs/`);
    assert.ok(existsSync(join(root, meta.detail)), `${loc} detail exists: ${meta.detail}`);
  }
});

test('declares host requirement engines.dsh as >=0.2.2-rc.1', () => {
  // Literal from grilling Q2: earliest runtime-verified host is 0.2.2-rc.1.
  // Guards against dropping or altering the declaration, which would
  // return dsh-market to "undeclared".
  assert.equal(typeof pkg.engines?.dsh, 'string');
  assert.equal(pkg.engines.dsh, '>=0.2.2-rc.1');
});
