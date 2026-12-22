import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BANNED = ['診斷', '確診', '沒事', '不用看醫生'];
const BRANDS = ['Royal Canin', '皇家', '希爾思', "Hill's", '渴望', 'Orijen'];

const walk = (dir) => readdirSync(dir, { withFileTypes: true })
  .flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));

const FILES = [...walk(join(ROOT, 'js')), join(ROOT, 'index.html')]
  .map((path) => ({ name: relative(ROOT, path), text: readFileSync(path, 'utf8') }));

// 只拿掉註解；行尾註解限定接在標點後面，避免誤砍字串裡的網址
const stripComments = (s) => s
  .replace(/<!--[\s\S]*?-->/g, '')
  .replace(/^\s*\/\*[\s\S]*?\*\//gm, '')
  .replace(/(^[ \t]*|[;,{}()[\]][ \t]+)\/\/.*$/gm, '$1');

// 第 35 條提示文字是唯一允許出現禁用字的地方
const stripDisclaimer = (name, s) => (name === join('js', 'content.js')
  ? s.replace(/export const DISCLAIMER =\s*'[^']*';/, '')
  : s);

test('介面文字沒有禁用字', () => {
  const hits = [];
  for (const { name, text } of FILES) {
    const copy = stripDisclaimer(name, stripComments(text));
    for (const word of BANNED) if (copy.includes(word)) hits.push(`${name}: ${word}`);
  }
  assert.deepEqual(hits, []);
});

test('沒有寵物食品品牌名稱', () => {
  const hits = [];
  for (const { name, text } of FILES) {
    for (const brand of BRANDS) {
      if (text.toLowerCase().includes(brand.toLowerCase())) hits.push(`${name}: ${brand}`);
    }
  }
  assert.deepEqual(hits, []);
});
