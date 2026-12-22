// 畫面模組不碰 DOM 就能產生 HTML
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { S } from '../js/state.js';

const load = (n) => import(`../js/views/${n}.js`);

test('五個分頁有標題與底部選單，目前分頁有標示', async () => {
  for (const [name, title] of [['home', '主頁'], ['shop', '商店'], ['help', '求助'], ['review', '回顧'], ['settings', '個人設定']]) {
    const html = await (await load(name)).view();
    assert.match(html, new RegExp(`<h1[^>]*>${title}</h1>`), name);
    assert.match(html, new RegExp(`href="#/${name}"[^>]*aria-current="page"`), name);
    assert.deepEqual([...html.matchAll(/class="nav__item[^"]*" href="(#\/\w+)"/g)].map((m) => m[1]),
      ['#/home', '#/shop', '#/help', '#/review', '#/settings']);
  }
});

test('啟動畫面與開始畫面', async () => {
  const splash = await (await load('splash')).view();
  assert.match(splash, /毛孩安心指南/);
  assert.match(splash, /aria-label="FurEver"/);

  const start = await load('start');
  S.pet = null;
  assert.match(await start.view(), /href="#\/assess\/0"/);
  S.pet = { name: '<小橘>', adopted_on: '2026-12-08' };
  const html = await start.view();
  assert.match(html, /你和&lt;小橘&gt;的相遇/);
  assert.match(html, /2026 年 12 月 8 日/);
  assert.match(html, /href="#\/home"[^>]*>開始</);
  S.pet = null;
});

test('登入三個畫面照設計稿的字', async () => {
  const auth = await load('auth');
  const gate = await auth.view();
  assert.match(gate, /href="#\/auth\/login"[^>]*>登入</);
  assert.match(gate, /href="#\/auth\/signup"[^>]*>註冊</);
  const login = await auth.view('login');
  for (const t of ['>Email<', '>Passord<', 'Remeber me', 'Forget password', '>Continue<', 'or Continue with']) assert.ok(login.includes(t), t);
  assert.match(login, /name="remember" checked>/);
  const signup = await auth.view('signup');
  assert.ok(signup.includes('Repeat passord'));
  assert.ok(!signup.includes('Remeber me'));
});

test('評估各步驟的畫面', async () => {
  const assess = await load('assess');
  const { pendingAssessment } = await import('../js/logic/assess.js');
  pendingAssessment.save({ arrived: false, answers: { species: 1 } });
  const branch = await assess.view('0');
  assert.match(branch, /牠已經到家了嗎？/);
  assert.match(branch, /已經到家/);
  assert.match(branch, /還沒，正在準備/);
  assert.doesNotMatch(branch, /\/8/);
  assert.match(branch, /href="#\/auth\/login"[^>]*>已經有帳號？登入</);
  const q1 = await assess.view('1');
  assert.doesNotMatch(q1, /已經有帳號/);
  for (const t of ['>1/8<', '你想養的是？', '還沒決定', '>先跳過<', '>下一題<']) assert.ok(q1.includes(t), t);
  assert.match(q1, /value="1" checked/);
  assert.ok((await assess.view('8')).includes('>看評估建議<'));
  const worry = await assess.view('worry');
  for (const t of ['你現在對養牠有多擔心？', '1 不擔心', '5 非常擔心']) assert.ok(worry.includes(t), t);
  assert.ok(!(await assess.view('8')).includes('AI'));
  pendingAssessment.clear();
});

test('結果頁：百分比、補救清單、按鈕和提示文字', async () => {
  const assess = await load('assess');
  const { pendingAssessment } = await import('../js/logic/assess.js');
  const { DISCLAIMER, READINESS_QUESTIONS } = await import('../js/content.js');
  const all = Object.fromEntries(READINESS_QUESTIONS.map((q) => [q.key, 0]));
  pendingAssessment.save({ arrived: false, answers: { ...all, budget: 0 }, worry: 3, done: true });
  const html = await assess.view('result');
  assert.match(html, /再做這 1 件事就更安心/);
  assert.match(html, /規劃每月飼養預算/);
  assert.match(html, />建立我的終養計畫</);
  assert.ok(html.includes(DISCLAIMER));
  assert.doesNotMatch(html, /略過/);
  pendingAssessment.save({ arrived: false, answers: { ...all, budget: 2 }, done: true });
  assert.match(await assess.view('result'), /準備得很周全/);
  pendingAssessment.save({ arrived: false, answers: { backup: 0 }, done: true });
  const skipped = await assess.view('result');
  assert.match(skipped, /你已經準備好 100%<\/h1>\s*<p[^>]*>（略過 7 題）<\/p>/);
  assert.match(skipped, /再做這 7 件事就更安心/);
  assert.match(skipped, /回答略過的題目：你想養的是？/);
  assert.doesNotMatch(skipped, /準備得很周全/);
  pendingAssessment.clear();
});

test('建立檔案畫面照設計稿，加上到家日期和緊急照顧人', async () => {
  const form = await load('pet-form');
  S.pets = [];
  const html = await form.view('new');
  const order = ['>建立檔案<', '照片', '寵物名稱', '>貓<', '>狗<', '它今年幾歲', '體重', '到家日期', '緊急照顧人（姓名、電話）',
    '我會陪牠到終老，遇到困難先求助，不丟下牠', '>迎接他<'];
  const at = order.map((t) => html.indexOf(t));
  assert.ok(at.every((n, i) => n >= 0 && (i === 0 || n > at[i - 1])), String(at));
  assert.match(html, /name="adopted_on" type="date" value="\d{4}-\d{2}-\d{2}"/);
  S.pets = [{ id: 'p' }];
  assert.ok(!(await form.view('new')).includes('迎接他'));
  S.pets = [];
});

test('service worker 預先快取所有模組與樣式', () => {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const sw = readFileSync(`${root}sw.js`, 'utf8');
  const files = ['js', 'css'].flatMap((d) => readdirSync(root + d, { recursive: true })
    .filter((f) => /\.(js|css)$/.test(f)).map((f) => `./${d}/${f}`));
  assert.deepEqual(files.filter((f) => !sw.includes(`'${f}'`)), []);
});

test('求助首頁：照設計稿，加緊急狀況和撐不下去', async () => {
  const help = await load('help');
  const typed = await help.view();
  for (const t of ['有什麼想問的？', '常見問題', '>吃飯<', '>生病<', '>行為<', '>就醫費用<', '之前的建議', '緊急狀況', '我有點撐不下去了',
    '抽搐', '呼吸困難', '誤食', '貓咪不尿尿', '持續嘔吐', '其他危急狀況']) assert.ok(typed.includes(t), t);
  assert.doesNotMatch(typed, /id="mic"/);
  assert.match(typed, /<textarea/);
  globalThis.webkitSpeechRecognition = class {};
  const voice = await help.view();
  delete globalThis.webkitSpeechRecognition;
  assert.match(voice, /id="mic"/);
  assert.match(voice, /點一下說話，或選常見問題/);
});

test('就醫費用與追問畫面', async () => {
  const help = await load('help');
  const { DISCLAIMER, COST_ASOF, COST_SOURCES } = await import('../js/content.js');
  const cost = await help.view('cost');
  for (const t of [DISCLAIMER, COST_ASOF, '實際費用依醫院而定', COST_SOURCES[0].name, '500–3,000']) assert.ok(cost.includes(t), t);
  const ask = await help.view('ask/吃飯');
  assert.equal([...ask.matchAll(/<fieldset/g)].length, 3);
  assert.match(ask, /quiz__opt/);
});

test('結果卡：三種燈號的出口與提示文字', async () => {
  const result = await load('result');
  const { buildCard, HOSPITAL_URL } = await import('../js/logic/result.js');
  const { emergencyResult } = await import('../js/logic/emergency.js');
  const { DISCLAIMER } = await import('../js/content.js');
  const card = (ruleLevel) => result.cardHtml({ card: buildCard({ ruleLevel, ai: null, reasons: ['<x>'], todo: [], seeVetIf: [] }) }, null);
  const [green, yellow, red] = ['green', 'yellow', 'red'].map(card);
  for (const html of [green, yellow, red]) {
    for (const t of [DISCLAIMER, '現在可以做的事', '出現以下情況請就醫', '加入今天的紀錄', '跟 AI 繼續聊', '本次僅依規則判斷', '&lt;x&gt;', HOSPITAL_URL]) assert.ok(html.includes(t), t);
  }
  assert.match(green, /綠燈・<\/span>目前的狀況可以先觀察/);
  assert.match(yellow, /黃燈・<\/span>今天聯絡醫院/);
  assert.match(yellow, /打給醫院/);
  assert.match(yellow, /跟醫生說的重點/);
  assert.match(red, /紅燈・<\/span>立刻就醫/);
  assert.match(red, /target="_blank"[^>]*>24 小時醫院</);
  assert.match(result.cardHtml({ card: emergencyResult('seizure') }, null), /紅燈・<\/span>立刻就醫/);
  assert.match(result.cardHtml({ card: buildCard({ ruleLevel: 'yellow', ai: null, reasons: [], todo: [], seeVetIf: [] }) }, { hospital_phone: '02-1234' }), /href="tel:02-1234"/);
});

test('撐不下去：六種困擾，最後一步是負責任送養', async () => {
  const struggle = await load('struggle');
  const { STRUGGLES, REHOME_STEPS, DISCLAIMER } = await import('../js/content.js');
  assert.deepEqual(STRUGGLES.map((s) => s.label), ['行為', '花費', '沒時間', '房東或住處', '過敏', '家人反對']);
  const list = await struggle.view();
  for (const s of STRUGGLES) {
    assert.ok(list.includes(`>${s.label}<`));
    const html = await struggle.view(s.key);
    for (const t of [...s.resources, ...REHOME_STEPS, DISCLAIMER]) assert.ok(html.includes(t), `${s.key} ${t}`);
    assert.ok(html.lastIndexOf(s.resources.at(-1)) < html.indexOf(REHOME_STEPS[0]));
  }
});

test('緊急狀況不呼叫 AI；一般狀況才呼叫', async () => {
  const help = await load('help');
  S.pet = null;
  let calls = 0;
  const triageAi = async () => { calls += 1; return null; };
  const answers = { duration: 'today', energy: '很好' };
  for (const description of ['我家貓一直嘔吐怎麼辦', '貓咪不尿尿', '抽搐', '呼吸困難', '吃了老鼠藥']) {
    const r = await help.assess('其他', answers, description, { triageAi });
    assert.equal(r.card.level, 'red', description);
    assert.equal(r.card.source, 'emergency', description);
  }
  const picked = await help.assess('生病', { sign: '蹲很久尿不出來', duration: 'today', energy: '普通' }, '', { triageAi });
  assert.equal(picked.card.source, 'emergency');
  assert.equal(calls, 0);
  const mild = await help.assess('其他', answers, '吐了一次精神很好', { triageAi });
  assert.notEqual(mild.card.source, 'emergency');
  assert.equal(calls, 1);
});

test('頭像：有照片用照片，沒有就畫橘貓', async () => {
  const { petAvatar } = await import('../js/ui.js');
  const drawn = petAvatar({ name: '小橘' }, 54);
  assert.match(drawn, /<svg/);
  assert.doesNotMatch(drawn, /<img/);
  assert.match(petAvatar({ photo_url: 'https://x/a.jpg?v=1&b="' }, 54), /<img src="https:\/\/x\/a\.jpg\?v=1&amp;b=&quot;"/);
  assert.match(petAvatar(null), /<svg/);
});

test('主頁：標題、點數、轉盤、三個快捷鍵、任務與提醒；畢業後是日常模式', async () => {
  const home = await load('home');
  const pet = { id: 'p1', name: '<小橘>', species: 'cat' };
  const data = { pet, journey: { day: 6, graduated: false, label: 'DAY 6/30' }, points: 30, done: [0], reminders: [{ title: '餵早餐', remind_time: '08:00:00' }] };
  const html = home.homeHtml(data);
  for (const t of ['&lt;小橘&gt;和相遇的', 'DAY 6/30', '第 1 週・適應新家', 'href="#/record/urine"', 'href="#/record/food"', 'href="#/record/water"',
    '>小便<', '>食量<', '>飲水<', '今天的任務', '量體重並記錄', '查好附近的動物醫院', '+10', '今天的提醒', '餵早餐', '08:00']) assert.ok(html.includes(t), t);
  assert.ok(!html.includes('+20'));
  assert.equal([...html.matchAll(/data-task="\d"/g)].length, 3);
  assert.match(html, /data-task="0" aria-pressed="true"/);
  const daily = home.homeHtml({ ...data, journey: { day: 40, graduated: true, label: '日常模式' }, reminders: [] });
  assert.match(daily, /日常模式/);
  assert.doesNotMatch(daily, /DAY 40|data-task=|今天的任務/);
});

test('畢業回顧：紀錄摘要、擔心程度、證書', async () => {
  const graduation = await load('graduation');
  const pet = { id: 'p1', name: '小橘', species: 'cat', adopted_on: '2026-11-01' };
  const base = { pet, graduated: true, summary: { tasks: 12, logs: 5, checks: 1 } };
  const ask = graduation.graduationHtml({ ...base, worry: { first: 4, latest: null, hasFinal: false } });
  for (const t of ['新手畢業證書', '小橘', '2026/11/30', '12', '你現在對養牠有多擔心？', '這 30 天有想過放棄嗎？', '你知道下一步嗎？', 'name="worry"', 'name="want_quit"', 'name="knows_next"', '開始日常模式']) assert.ok(ask.includes(t), t);
  const done = graduation.graduationHtml({ ...base, answered: true, worry: { first: 4, latest: 2, hasFinal: true } });
  assert.match(done, /到家時 4 分，現在 2 分/);
  assert.doesNotMatch(done, /name="want_quit"/);
});

test('回顧：照設計稿的內容、療程只在有用藥提醒時出現、有提示文字', async () => {
  const review = await load('review');
  const { DISCLAIMER } = await import('../js/content.js');
  const pet = { id: 'p1', name: '<小橘>', adopted_on: '2026-12-18' };
  const today = '2026-12-23';
  const log = (log_date, water_ml, kg) => ({ log_date, water_ml, note: `體重 ${kg} kg` });
  const logs = [log('2026-12-23', 40, 4.15), log('2026-12-22', 40, 4.1), log('2026-12-21', 100, 4.05),
    log('2026-12-20', 100, 4), log('2026-12-19', 100, 3.95), log('2026-12-18', 100, 3.9)];
  const med = { id: 'r1', kind: 'med', title: '皮膚炎療程 7 天', enabled: true, freq: 'daily', next_date: today, created_at: '2026-12-21T12:00:00Z' };
  const html = review.reviewHtml({ pet, points: 30, logs, reminders: [med], today });
  for (const t of ['&lt;小橘&gt;和相遇的', 'DAY 6/30', '近 8 天', '<polyline', '>4.15<', '>3.9<', '>D1<', '4.15 kg', '體重・穩定增加',
    '40 ml', '今天喝水', '第 3 / 7 天', '今天吃藥了', '觀察提醒：&lt;小橘&gt;這兩天喝水比平常少', 'href="#/review/water"',
    'href="#/review/food"', 'href="#/review/urine"', '>相簿<', '第一天帶', 'href="#/records"', DISCLAIMER]) assert.ok(html.includes(t), t);
  const empty = review.reviewHtml({ pet, today });
  assert.doesNotMatch(empty, /course|<polyline/);
  assert.match(empty, /還沒有體重紀錄/);
});

test('紀錄面板：少中高、單位；體重只填數字', async () => {
  const record = await load('record');
  const water = record.recordHtml('water');
  for (const t of ['今日量紀錄', '飲水', '>少<', '>中<', '>高<', '詳細數量', '>ml<', '單位', '>紀錄<']) assert.ok(water.includes(t), t);
  assert.doesNotMatch(record.recordHtml('weight'), /data-level/);
});

test('檔案與紀錄：舊資料都列出來，讀不到和沒有要分清楚', async () => {
  const records = await load('records');
  const pets = [{ id: 'a', name: '小橘', species: 'cat' }, { id: 'b', name: '<阿黑>', species: 'dog', weight_kg: '8.0' }];
  const html = records.recordsHtml({
    pets, pet: pets[1],
    logs: [{ log_date: '2026-12-01', food: 0, water_ml: 120, urine_count: 2, stool: 'soft', energy: 2, signals: ['躲起來'], note: '<備註>', food_g: null }],
    checks: [{ created_at: '2026-12-01T12:00:00Z', level: 1, symptoms: ['吐了'], duration: '1-2d' }],
    reminders: [{ title: '餵早餐', freq: 'daily', remind_time: '08:00:00', next_date: '2026-12-02', enabled: true }],
    expenses: null,
  });
  for (const t of ['&lt;阿黑&gt;的檔案與紀錄', 'data-pet="a"', 'data-pet="b" aria-pressed="true"', '食量 偏少', '飲水 120 ml', '小便 2 次', '便便 偏軟',
    '精神 好', '躲起來', '&lt;備註&gt;', '黃燈', '吐了', '1–2 天', '餵早餐', '08:00', '之前的花費紀錄', '暫時讀不到']) assert.ok(html.includes(t), t);
  const none = records.recordsHtml({ pets: [pets[0]], pet: pets[0], logs: [], checks: [], reminders: [], expenses: [{ spent_on: '2026-11-01', item: '飼料', amount: 1200, category: 'food' }] });
  assert.doesNotMatch(none, /data-pet/);
  assert.match(none, /還沒有紀錄/);
  assert.match(none, /1,200 元/);
});

test('回顧的觀察：規則算的不叫 AI；比不出來就直說；貓沒尿給緊急按鈕', async () => {
  const review = await load('review');
  const pet = { id: 'p1', name: '小橘', species: 'cat', adopted_on: '2026-12-01' };
  const today = '2026-12-23';
  const water = (log_date, water_ml) => ({ log_date, water_ml });
  const usual = [water('2026-12-18', 100), water('2026-12-19', 100), water('2026-12-20', 100)];
  const unsure = review.reviewHtml({ pet, today, logs: [...usual, water(today, 0)] });
  assert.match(unsure, /觀察提醒：再記錄幾天就能比較/);
  assert.doesNotMatch(unsure, /AI 觀察|沒有看到明顯的變化/);
  const steady = review.reviewHtml({ pet, today, logs: [...usual, water('2026-12-22', 100), water(today, 100)] });
  assert.match(steady, /最近兩天的喝水紀錄，沒有看到明顯的變化/);
  const counts = [18, 19, 20, 21, 22].map((d) => ({ log_date: `2026-12-${d}`, urine_count: 3 }));
  const dog = review.reviewHtml({ pet: { ...pet, species: 'dog' }, today, logs: [...counts, { log_date: today, urine: 0, urine_count: null }] });
  assert.match(dog, /再記錄幾天就能比較/);
  assert.doesNotMatch(dog, /沒有看到明顯的變化/);
  const red = review.reviewHtml({ pet, today, logs: [{ log_date: today, urine_count: 0 }] });
  assert.match(red, /observe--red[\s\S]*貓咪今天沒有尿尿，請立刻就醫[\s\S]*data-emergency="cat_no_urine"/);
  const yellow = review.reviewHtml({ pet, today, logs: [...usual.map((l) => ({ ...l, urine_count: 4 })), { log_date: today, urine_count: 1 }] });
  assert.match(yellow, /observe--yellow[\s\S]*尿量明顯變少，今天聯絡醫院/);
});

test('檔案與紀錄：建議區塊下面就有提示文字，頁尾也有', async () => {
  const records = await load('records');
  const { DISCLAIMER } = await import('../js/content.js');
  const pet = { id: 'a', name: '小橘', species: 'cat' };
  const html = records.recordsHtml({ pets: [pet], pet, logs: [{ log_date: '2026-12-01', note: '備註' }],
    checks: [{ created_at: '2026-12-01T12:00:00Z', level: 1, symptoms: [], duration: 'today' }], reminders: [], expenses: [] });
  const advice = html.indexOf('之前的建議');
  const note = html.indexOf(DISCLAIMER);
  assert.ok(advice >= 0 && note > advice && note < html.indexOf('每日紀錄'));
  assert.equal(html.split(DISCLAIMER).length - 1, 2);
  assert.ok(html.lastIndexOf(DISCLAIMER) > html.indexOf('之前的花費紀錄'));
});

test('個人設定：照設計稿的內容，加上提醒設定', async () => {
  const settings = await load('settings');
  const html = settings.settingsHtml({ pet: { id: 'p1', name: '<小橘>', adopted_on: '2026-12-16' }, points: 30, earned: 160, today: '2026-12-23', consent: true, contact: { name: '阿明', phone: '0912' } });
  const order = ['新手飼主', 'Lv.2', '照顧&lt;小橘&gt;第 8 天', '升到 Lv.3', '還差 40 點', '&lt;小橘&gt;的檔案與紀錄', '緊急照顧人', '我的資料與隱私', '看看第 30 天（示意）', '提醒設定', '>刪除帳號<', '>新增帳號<', '>登出<'];
  const at = order.map((t) => html.indexOf(t));
  assert.ok(at.every((n, i) => n >= 0 && (i === 0 || n > at[i - 1])), String(at));
  for (const href of ['#/records', '#/graduation', '#/reminders']) assert.ok(html.includes(`href="${href}"`), href);
  assert.match(html, /value="阿明"/);
  assert.match(html, /id="consent"[^>]*aria-pressed="true"/);
});

test('商店：沒有海報和品牌，有示意橫幅、進度和兩個點數項目', async () => {
  const shop = await load('shop');
  const html = shop.shopHtml({ points: 30, total: 2500, owned: ['sticker-fish'] });
  for (const t of ['一起捐飼料給收容所（示意）', '大家累積到 1 萬點，就捐一袋飼料給收容所', '捐一餐給收容所', '150 點', '新手畢業證書', '300 點', '大頭貼', '大頭框', '主題', 'type="search"']) assert.ok(html.includes(t), t);
  assert.doesNotMatch(html, /for Pets|報名|獎金|<img/);
  assert.match(html, /width:25%/);
  assert.match(html, /data-item="sticker-fish"[^>]*data-owned/);
  assert.doesNotMatch(html, /data-item="sticker-bone"[^>]*data-owned/);
  assert.match(shop.shopHtml({ total: 20000 }), /width:100%/);
});

test('問卷：先同意，再問三題；畢業問 30 天', async () => {
  const survey = await load('survey');
  const consent = survey.surveyHtml({ due: 7, consent: null });
  for (const t of ['只有你自己看得到', 'type="checkbox"', '同意並開始', '不同意']) assert.ok(consent.includes(t), t);
  assert.ok(!consent.includes('name="worry"'));
  const form = survey.surveyHtml({ due: 7, consent: true });
  for (const t of ['你現在對養牠有多擔心？', '這週有想過放棄嗎？', '遇到狀況時，你知道下一步嗎？', 'name="worry" value="5"', 'name="want_quit"', 'name="knows_next"']) assert.ok(form.includes(t), t);
  assert.ok(survey.surveyHtml({ due: 30, consent: true }).includes('這 30 天有想過放棄嗎？'));
  assert.ok(!survey.surveyHtml({ due: null, consent: true }).includes('name="worry"'));
  assert.ok(survey.surveyHtml({ due: 7, consent: false }).includes('個人設定'));
});

test('主頁問卷橫幅只在該填時出現；畢業回顧沒同意就不直接問', async () => {
  const home = await load('home');
  const data = { pet: { id: 'p1', name: '小橘', species: 'cat' }, journey: { day: 7, graduated: false, label: 'DAY 7/30' }, points: 0 };
  assert.match(home.homeHtml({ ...data, survey: 7 }), /href="#\/survey"/);
  assert.doesNotMatch(home.homeHtml(data), /#\/survey/);
  const graduation = await load('graduation');
  const ask = graduation.graduationHtml({ pet: data.pet, graduated: true, consented: null, summary: { tasks: 0, logs: 0, checks: 0 }, worry: { first: null, latest: null, hasFinal: false } });
  assert.doesNotMatch(ask, /name="worry"/);
  assert.match(ask, /href="#\/survey"/);
  const declined = graduation.graduationHtml({ pet: data.pet, graduated: true, consented: false, summary: { tasks: 0, logs: 0, checks: 0 }, worry: { first: null, latest: null, hasFinal: false } });
  assert.doesNotMatch(declined, /name="worry"|#\/survey/);
});

test('商店與頁首：擁有的外觀可以使用，裝備後看得到', async () => {
  const shop = await load('shop');
  const html = shop.shopHtml({ owned: ['sticker-fish', 'frame-bow'], equipped: { sticker: 'sticker-fish' } });
  assert.match(html, /data-item="sticker-fish"[^]*?使用中/);
  assert.match(html, /data-item="frame-bow"(?:(?!<\/button>)[^])*>使用</);
  assert.doesNotMatch(html, /data-item="sticker-bone"(?:(?!<\/button>)[^])*使用/);
  const cosmetics = { sticker: 'sticker-fish', frame: 'frame-bow', theme: 'theme-lilac' };
  const pet = { id: 'p1', name: '小橘', species: 'cat' };
  const home = (await load('home')).homeHtml({ pet, journey: { day: 6, graduated: false, label: 'DAY 6/30' }, points: 0, cosmetics });
  const review = (await load('review')).reviewHtml({ pet, cosmetics });
  const settings = (await load('settings')).settingsHtml({ pet, cosmetics });
  for (const page of [home, review, settings]) {
    assert.match(page, /class="sticker"/);
    assert.match(page, /avatar-frame avatar-frame--frame-bow/);
  }
  assert.match(home, /home--theme-lilac/);
  const plain = (await load('home')).homeHtml({ pet, journey: { day: 6, graduated: false, label: 'DAY 6/30' }, points: 0 });
  assert.doesNotMatch(plain, /sticker|avatar-frame|home--theme/);
});
