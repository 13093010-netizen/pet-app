import test from 'node:test';
import assert from 'node:assert/strict';
import { parseAiResult, aiTriage, aiChat } from '../js/logic/ai-client.js';
import { BANNED } from '../js/logic/safety.js';

const VALID = { level: 'yellow', reasons: ['兩天吃得比較少'], todo: ['記錄喝水量'], see_vet_if: ['超過一天不吃'] };
const NORMALIZED = { level: 'yellow', reasons: ['兩天吃得比較少'], todo: ['記錄喝水量'], seeVetIf: ['超過一天不吃'] };

const reply = (body, ok = true) => async () => ({ ok, json: async () => body });
const opts = (extra) => ({ endpoint: 'https://example.test/triage-ai', token: 'user-jwt', ...extra });
const hang = () => new Promise(() => {});

test('parseAiResult：合法的結果會正規化（物件或純 JSON 字串）', () => {
  assert.deepEqual(parseAiResult(VALID), NORMALIZED);
  assert.deepEqual(parseAiResult(JSON.stringify(VALID)), NORMALIZED);
});

test('parseAiResult：格式不對一律回傳 null', () => {
  for (const raw of [null, undefined, 3, true, [VALID], '', 'not json', 'null']) {
    assert.equal(parseAiResult(raw), null, String(raw));
  }
  assert.equal(parseAiResult({ ...VALID, level: 'orange' }), null);
  for (const key of ['reasons', 'todo', 'see_vet_if']) {
    const { [key]: _, ...missing } = VALID;
    assert.equal(parseAiResult(missing), null, `少了 ${key}`);
    assert.equal(parseAiResult({ ...VALID, [key]: '文字' }), null, `${key} 不是陣列`);
    assert.equal(parseAiResult({ ...VALID, [key]: [1] }), null, `${key} 不是字串陣列`);
  }
  assert.equal(parseAiResult(`好的，結果如下：${JSON.stringify(VALID)} 希望有幫助`), null);
});

test('parseAiResult：任何欄位含禁用字就整筆丟掉', () => {
  for (const word of BANNED) {
    for (const key of ['reasons', 'todo', 'see_vet_if']) {
      assert.equal(parseAiResult({ ...VALID, [key]: [`應該${word}喔`] }), null, `${key}: ${word}`);
    }
  }
});

test('aiTriage：帶著使用者 token 送出，回傳正規化結果', async () => {
  let sent;
  const fetchImpl = async (url, init) => {
    sent = { url, init };
    return { ok: true, json: async () => ({ result: VALID }) };
  };
  const out = await aiTriage({ text: '牠吃很少', mode: 'chat' }, opts({ fetchImpl }));
  assert.deepEqual(out, NORMALIZED);
  assert.equal(sent.url, 'https://example.test/triage-ai');
  assert.equal(sent.init.method, 'POST');
  assert.equal(sent.init.headers.Authorization, 'Bearer user-jwt');
  assert.deepEqual(JSON.parse(sent.init.body), { text: '牠吃很少', mode: 'triage' });
});

test('aiTriage：沒有端點或沒登入時不送出請求', async () => {
  let calls = 0;
  const fetchImpl = async () => { calls += 1; };
  assert.equal(await aiTriage({}, opts({ fetchImpl, endpoint: '' })), null);
  assert.equal(await aiTriage({}, opts({ fetchImpl, token: undefined })), null);
  assert.equal(calls, 0);
});

test('aiTriage：失敗一律回傳 null', async () => {
  const cases = {
    斷線: async () => { throw new Error('offline'); },
    'HTTP 錯誤': reply({ result: VALID }, false),
    回應不是JSON: async () => ({ ok: true, json: async () => { throw new SyntaxError('bad'); } }),
    僅規則: reply({ rulesOnly: true, reason: 'error' }),
    空回應: reply(null),
    結果格式錯: reply({ result: { ...VALID, level: 'orange' } }),
  };
  for (const [name, fetchImpl] of Object.entries(cases)) {
    assert.equal(await aiTriage({}, opts({ fetchImpl })), null, name);
  }
});

test('aiTriage：超過時限回傳 null 並中止請求', async () => {
  let signal;
  const fetchImpl = (url, init) => { signal = init.signal; return hang(); };
  assert.equal(await aiTriage({}, opts({ fetchImpl, timeoutMs: 10 })), null);
  assert.equal(signal.aborted, true);
  // 標頭回來了但內容一直讀不完，也算逾時
  const slowBody = async () => ({ ok: true, json: hang });
  assert.equal(await aiTriage({}, opts({ fetchImpl: slowBody, timeoutMs: 10 })), null);
});

test('次數用完時回傳 quotaExceeded，其他僅規則原因仍是 null', async () => {
  const quota = reply({ rulesOnly: true, reason: 'quota' });
  assert.deepEqual(await aiTriage({}, opts({ fetchImpl: quota })), { quotaExceeded: true });
  assert.deepEqual(await aiChat([], opts({ fetchImpl: quota })), { quotaExceeded: true });
  for (const reason of ['timeout', 'banned', 'error']) {
    const fetchImpl = reply({ rulesOnly: true, reason });
    assert.equal(await aiTriage({}, opts({ fetchImpl })), null, reason);
    assert.equal(await aiChat([], opts({ fetchImpl })), null, reason);
  }
});

test('aiChat：回傳文字或婉拒', async () => {
  const messages = [{ role: 'user', content: '牠最近喝很多水' }];
  let body;
  const fetchImpl = async (url, init) => {
    body = JSON.parse(init.body);
    return { ok: true, json: async () => ({ result: { text: '可以先記錄喝水量。' } }) };
  };
  assert.deepEqual(await aiChat(messages, opts({ fetchImpl })), { text: '可以先記錄喝水量。' });
  assert.deepEqual(body, { mode: 'chat', messages });
  assert.deepEqual(await aiChat(messages, opts({ fetchImpl: reply({ result: { refused: true } }) })), { refused: true });
});

test('aiChat：失敗、空白或含禁用字回傳 null', async () => {
  const cases = {
    斷線: async () => { throw new Error('offline'); },
    'HTTP 錯誤': reply({ result: { text: '好' } }, false),
    僅規則: reply({ rulesOnly: true, reason: 'timeout' }),
    沒有文字: reply({ result: {} }),
    空字串: reply({ result: { text: '  ' } }),
    禁用字: reply({ result: { text: '這樣沒事的' } }),
    逾時: hang,
  };
  for (const [name, fetchImpl] of Object.entries(cases)) {
    assert.equal(await aiChat([], opts({ fetchImpl, timeoutMs: 10 })), null, name);
  }
  assert.equal(await aiChat([], opts({ fetchImpl: reply({ result: { text: '好' } }), endpoint: '' })), null);
});

// Edge Function 讀不到網頁的模組，禁用字和參考區間各抄了一份，這裡確保沒有走鐘
test('伺服器端抄的禁用字與費用區間和網頁一致', async () => {
  const { readFileSync } = await import('node:fs');
  const { COST_GROUPS, COST_ASOF, COST_SOURCES } = await import('../js/content.js');
  const { COST_NOTE } = await import('../js/logic/safety.js');
  const server = readFileSync(new URL('../supabase/functions/_shared/ai.ts', import.meta.url), 'utf8');
  const banned = server.match(/const BANNED = \[([^\]]*)\]/)[1].match(/'[^']*'/g).map((s) => s.slice(1, -1));
  assert.deepEqual(banned, BANNED);
  for (const { name, min, max } of COST_GROUPS.flatMap((g) => g.items)) {
    assert.ok(server.includes(`['${name}', ${min}, ${max}]`), name);
  }
  assert.ok(server.includes(COST_ASOF));
  assert.ok(server.includes(COST_NOTE));
  for (const { name } of COST_SOURCES) assert.ok(server.includes(name), name);
});

// 2026-12-23：改用 Gemini 免費額度時，送出的格式和安全規則不變
test('Gemini 請求：同一份系統提示、角色轉換、只回 JSON', async () => {
  const { toGemini, systemPrompt, readReply } = await import('../supabase/functions/_shared/ai.ts');
  const g = toGemini('chat', [{ role: 'user', content: '牠不吃飯' }, { role: 'assistant', content: '{}' }, { role: 'user', content: '還是不吃' }]);
  assert.equal(g.systemInstruction.parts[0].text, systemPrompt('chat'));
  assert.deepEqual(g.contents.map((c) => c.role), ['user', 'model', 'user']);
  assert.equal(g.contents[2].parts[0].text, '還是不吃');
  assert.equal(g.generationConfig.responseMimeType, 'application/json');
  // Gemini 的回覆一樣要過禁用字和格式檢查
  assert.deepEqual(readReply('chat', '{"text":"牠沒事"}'), { reason: 'banned' });
  assert.deepEqual(readReply('triage', '{"level":"orange","reasons":[],"todo":[],"see_vet_if":[]}'), { reason: 'error' });
});
