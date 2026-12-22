import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BANNED } from '../js/logic/safety.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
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

// 禁用字只能出現在兩處宣告：第 35 條提示文字，以及禁用字清單本身
const ALLOWED = {
  [join('js', 'content.js')]: /export const DISCLAIMER =\s*'[^']*';/,
  [join('js', 'logic', 'safety.js')]: /export const BANNED =\s*\[[^\]]*\];/,
};
const stripAllowed = (name, s) => (ALLOWED[name] ? s.replace(ALLOWED[name], '') : s);

test('介面文字沒有禁用字', () => {
  const hits = [];
  for (const { name, text } of FILES) {
    const copy = stripAllowed(name, stripComments(text));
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

// 顏色只能寫在 css/tokens.css（manifest.webmanifest 不是 CSS，吃不到變數）
test('tokens.css 以外沒有色碼', () => {
  const css = walk(join(ROOT, 'css')).map((path) => ({ name: relative(ROOT, path), text: readFileSync(path, 'utf8') }));
  const hits = [];
  for (const { name, text } of [...FILES, ...css]) {
    if (name === join('css', 'tokens.css')) continue;
    for (const [hex] of stripComments(text).matchAll(/(?<!&)#[0-9a-fA-F]{3,8}\b/g)) hits.push(`${name}: ${hex}`);
  }
  assert.deepEqual(hits, []);
});
