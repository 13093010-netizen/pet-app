import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const root = new URL('..', import.meta.url);
const read = (p) => readFileSync(new URL(p, root));

test('manifest 有安裝需要的欄位，圖示尺寸正確', () => {
  const m = JSON.parse(read('manifest.webmanifest'));
  const cream = /--cream:\s*(#[0-9A-Fa-f]{6})/.exec(read('css/tokens.css').toString())[1];
  assert.equal(m.name, 'FurEver 毛孩安心指南');
  assert.equal(m.short_name, 'FurEver');
  assert.equal(m.start_url, './');
  assert.equal(m.display, 'standalone');
  assert.equal(m.theme_color, cream);
  assert.equal(m.background_color, cream);
  for (const size of [192, 512]) {
    const icon = m.icons.find((i) => i.sizes === `${size}x${size}` && i.type === 'image/png');
    const png = read(icon.src);
    assert.equal(png.readUInt32BE(16), size);
    assert.equal(png.readUInt32BE(20), size);
  }
});

test('index.html 連到 manifest 和 iOS 需要的標籤', () => {
  const html = read('index.html').toString();
  for (const re of [/rel="manifest" href="manifest\.webmanifest"/, /rel="apple-touch-icon"/, /name="apple-mobile-web-app-capable" content="yes"/,
    /name="apple-mobile-web-app-title" content="FurEver"/, /name="apple-mobile-web-app-status-bar-style"/]) assert.match(html, re);
});
