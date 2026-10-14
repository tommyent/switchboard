import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
const root = fileURLToPath(new URL('../', import.meta.url));
test('manifest requests only the original two permissions and points to real assets', () => {
  const manifest = JSON.parse(readFileSync(join(root, 'manifest.json')));
  assert.equal(manifest.name, 'Switchboard'); assert.equal(manifest.manifest_version, 3);
  assert.deepEqual(manifest.permissions, ['management', 'storage']);
  assert.equal(manifest.host_permissions, undefined);
  for (const path of [manifest.action.default_popup, manifest.options_page, ...Object.values(manifest.icons), ...Object.values(manifest.action.default_icon)]) assert.ok(existsSync(join(root, path)), path);
  for (const [size, path] of Object.entries(manifest.icons)) {
    const png = readFileSync(join(root, path));
    assert.equal(png.readUInt32BE(16), Number(size)); assert.equal(png.readUInt32BE(20), Number(size));
  }
});
test('all screens reference existing local assets and no inline script handlers', () => {
  for (const path of ['index.html', 'options.html', 'profiles.html']) {
    const html = readFileSync(join(root, path), 'utf8');
    assert.match(html, /<html lang="en">/);
    assert.doesNotMatch(html, /\son[a-z]+\s*=/i);
    assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)/i);
    for (const [, target] of html.matchAll(/(?:src|href)="([^"#]+)"/g)) if (!target.includes('://')) assert.ok(existsSync(join(root, target)), `${path}: ${target}`);
  }
});
