import test from 'node:test';
import assert from 'node:assert/strict';
import { chatReply, buildChatContext, chatMessages } from '../js/logic/chat.js';
import { S } from '../js/state.js';

const card = {
  level: 'yellow', title: '今天聯絡醫院', reasons: ['超過一天沒吃'], todo: ['打電話給動物醫院'], seeVetIf: ['一直吐'],
};
const pet = { id: 'p1', name: '小橘', species: 'cat', birthday: '2026-06-23', weight_kg: 4.2 };

test('chatReply：四種回應', () => {
  assert.deepEqual(chatReply({ text: '可以多觀察喝水量' }, '小橘'), { role: 'ai', text: '可以多觀察喝水量' });
  assert.deepEqual(chatReply({ refused: true }, '小橘'),
    { role: 'ai', text: '這個問題我沒辦法回答，我只能回答和照顧小橘有關的問題。' });
  assert.deepEqual(chatReply({ quotaExceeded: true }, '小橘'),
    { role: 'ai', text: '今天的 AI 次數（20 次）已用完，明天再來問吧。' });
  assert.deepEqual(chatReply(null, '小橘'),
    { role: 'ai', text: 'AI 暫時無法回應，可以先看結果卡的建議，或直接打給醫院。' });
});

test('chatReply：沒有名字時用「牠」', () => {
  assert.match(chatReply({ refused: true }).text, /照顧牠有關/);
});

test('buildChatContext：帶燈號、原因、建議、就醫條件和寵物資料，不帶名字', () => {
  const text = buildChatContext(card, pet, '2026-12-23');
  for (const t of ['黃燈', '今天聯絡醫院', '超過一天沒吃', '打電話給動物醫院', '一直吐', '貓', '6 個月', '4.2 公斤']) assert.ok(text.includes(t), t);
  assert.ok(!text.includes('小橘'));
});

test('buildChatContext：沒有寵物、清單是空的也可以，長度不超過 1000', () => {
  const bare = buildChatContext({ ...card, reasons: [], todo: [], seeVetIf: [] }, null);
  assert.match(bare, /黃燈/);
  assert.doesNotMatch(bare, /原因|寵物：|null|undefined/);
  assert.equal(buildChatContext({ ...card, reasons: ['長'.repeat(2000)] }, pet).length, 1000);
});

test('chatMessages：背景放第一則，最多 20 則，每則不超過 1000 字，最後是這次的問題', () => {
  const history = Array.from({ length: 30 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: `${i}`.padEnd(1500, 'x') }));
  const list = chatMessages('背景', history, '現在呢');
  assert.equal(list.length, 20);
  assert.deepEqual(list[0], { role: 'user', content: '背景' });
  assert.equal(list[1].role, 'user');
  assert.ok(list[1].content.startsWith('12'));
  assert.deepEqual(list.at(-1), { role: 'user', content: '現在呢' });
  assert.ok(list.every((m) => m.content.length <= 1000));
});

test('聊天畫面：結果卡摘要、輸入框、提示文字；沒有卡就不顯示內容', async () => {
  const view = await import('../js/views/chat.js');
  const { DISCLAIMER } = await import('../js/content.js');
  assert.doesNotMatch(await view.view(), /<form/);
  assert.doesNotMatch(await view.view('nope'), /<form/);
  S.pet = pet;
  view.rememberCard('c1', { petId: 'p1', card: { ...card, reasons: ['<x>'] } });
  const html = await view.view('c1');
  for (const t of ['黃燈', '今天聯絡醫院', '&lt;x&gt;', '<form', '送出', DISCLAIMER]) assert.ok(html.includes(t), t);
  assert.ok(html.indexOf('chat__log') < html.indexOf(DISCLAIMER));
  S.pet = { ...pet, id: 'p2' };
  assert.doesNotMatch(await view.view('c1'), /<form/);
  S.pet = null;
});

test('聊天裡的緊急狀況：不呼叫 AI，回緊急泡泡和紅色按鈕', async () => {
  const view = await import('../js/views/chat.js');
  S.pet = pet;
  view.rememberCard('c2', { petId: 'p1', card });
  let calls = 0;
  const chatAi = async () => { calls += 1; return { text: '多喝水' }; };
  const talk = { card, history: [], closed: false };
  assert.deepEqual(await view.respond(talk, '牠在抽搐', { chatAi }),
    { role: 'ai', text: '這聽起來是緊急狀況，請立刻就醫。', emergency: 'seizure', question: '牠在抽搐' });
  assert.equal((await view.respond(talk, '牠被車撞了', { chatAi })).emergency, 'critical');
  assert.equal(calls, 0);
  assert.deepEqual(talk.history, []);
  assert.deepEqual(await view.respond(talk, '一天要喝多少', { chatAi }), { role: 'ai', text: '多喝水' });
  assert.equal(calls, 1);
  assert.equal(talk.history.length, 2);
  assert.match(view.bubble({ role: 'ai', text: 'x', emergency: 'seizure' }, 3), /<button[^>]*btn--danger[^>]*data-emergency="3"/);
  S.pet = null;
});
