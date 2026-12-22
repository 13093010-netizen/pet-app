import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

const walk = (dir) => readdirSync(dir, { withFileTypes: true })
  .flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));

test('網頁程式裡沒有 AI 金鑰', () => {
  const files = [...walk(join(ROOT, 'js')), join(ROOT, 'config.js'), join(ROOT, 'index.html')];
  const hits = files
    .filter((path) => /sk-ant-|ANTHROPIC_API_KEY/.test(readFileSync(path, 'utf8')))
    .map((path) => relative(ROOT, path));
  assert.deepEqual(hits, []);
});
