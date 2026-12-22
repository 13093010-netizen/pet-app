// 緊急狀況：直接給紅燈，不連網、不經過 AI

export const EMERGENCY = [
  { key: 'seizure', label: '抽搐' },
  { key: 'breathing', label: '呼吸困難' },
  { key: 'ingestion', label: '誤食' },
  { key: 'cat_no_urine', label: '貓咪不尿尿' },
  { key: 'vomiting', label: '持續嘔吐' },
];

// 打字或語音的說法。用「部位／動作＋狀況」組合比對，不靠完整詞彙。
// 寧可多認，不能漏認（「沒有抽搐」也算）。順序就是優先順序
const GAP = '[^。，,、！？!?；;]'; // 同一個短句裡的任意字
const near = (n) => `${GAP}{0,${n}}`;
const any = (...parts) => new RegExp(parts.join('|'));

const TOXIC = '巧克力|葡萄|百合|老鼠藥|殺蟲劑|漂白水|清潔劑|清潔液|洗衣精|農藥|洋蔥|木糖醇|酒精|乾燥劑|電池|異物';
const OBJECTS = `${TOXIC}|藥|電線|繩|線|骨頭`;
const SWALLOW = new RegExp(`(吃|吞|舔|喝|咬|啃|嗑)${near(6)}(${OBJECTS})`);
// 東西寫在動作前面：「漂白水被牠喝掉了」
const SWALLOWED = /(吃|吞|舔|喝|咬|啃|嗑)(到|了|掉|下|進|斷)/;

const VOMIT = '吐(?!舌)'; // 「吐舌頭」不是嘔吐

const PATTERNS = [
  ['seizure', any('抽[搐慉蓄筋]', '一直抽', `抽${near(2)}不停`, '痙攣', '癲癇', '僵硬', '僵直', '口吐白沫',
    `抖${near(6)}倒`, `倒${near(6)}抖`)],
  ['breathing', any(`呼吸${near(4)}(困難|不過來|不到|喘|急)`, '喘不(過|上|停)', `一直${near(2)}喘`, '喘個不停', '(很|好|狂)喘', '喘得',
    '(沒辦法|無法|不能)呼吸', '沒有?呼吸', '吸不到氣', `張(開)?著?(口|嘴巴?)${near(2)}(呼吸|喘)`,
    `(舌頭?|牙齦|嘴唇|嘴巴)${near(3)}(紫|(發|變)(白|青|黑))`)],
  ['ingestion', (text) => /誤食|誤吞|中毒|吞了|吞下/.test(text) || SWALLOW.test(text)
    || (SWALLOWED.test(text) && new RegExp(OBJECTS).test(text))],
  ['cat_no_urine', any(`(沒|無法|不能|尿不|排不)${near(4)}(尿|小便)`, '(尿|小便)不(太|大)?(出|了|下)', '不尿尿', '尿閉',
    `一直${near(3)}砂盆`, `砂盆${near(4)}(沒|蹲很久)`)],
  // 吐了一次、兩次不算；三次以上、幾次、連著吐才算
  ['vomiting', any(`${VOMIT}${near(3)}(不停|不止|沒完|很多|好多|好幾|一直|白沫|血|${VOMIT})`, `${VOMIT}[了過]?([3-9]|[1-9]\\d|[三四五六七八九十幾])次`,
    `(一直|持續|不停|不斷|狂|反覆|重複|拼命)${near(2)}(嘔吐|${VOMIT})`)],
  ['other', /昏迷|昏倒|暈倒|倒地|(失去|沒有?)意識|沒有?反應|叫不醒|站不起來|大量出血/],
];

// 打字或語音裡有緊急狀況就回傳它的 key，沒有回傳 null
export function detectEmergency(text) {
  const plain = String(text ?? '').replace(/\s+/g, '');
  const hit = PATTERNS.find(([, match]) => (typeof match === 'function' ? match(plain) : match.test(plain)));
  return hit ? hit[0] : null;
}

const GO = '馬上前往 24 小時動物醫院';
const CALL = '出發前先打電話，讓醫院做好準備';

const CARDS = {
  seizure: {
    reason: '抽搐需要獸醫盡快處理',
    todo: ['移開旁邊的尖銳物品，不要壓住牠，也不要把手放進嘴裡', '記下發作時間，方便的話錄影給醫生看'],
  },
  breathing: {
    reason: '呼吸困難可能很快變危險',
    todo: ['保持安靜和通風，盡量少移動、不要緊抱', '用外出籠或紙箱平穩地帶牠出門'],
  },
  ingestion: {
    reason: '誤食的東西可能有毒或卡住，越早處理越好',
    todo: ['不要自行催吐，也不要餵任何東西', '把吃到的東西或包裝一起帶去'],
  },
  cat_no_urine: {
    reason: '貓咪尿不出來可能是泌尿道阻塞，會很快變危險',
    todo: ['不要按壓肚子，也不要自行餵藥', '告訴醫生最後一次看到尿塊的時間'],
  },
  vomiting: {
    reason: '持續嘔吐容易脫水，也可能有其他問題',
    todo: ['先不要餵食物或藥', '記下吐了幾次，拍下嘔吐物給醫生看'],
  },
};

const FALLBACK = { reason: '緊急狀況需要獸醫盡快處理', todo: ['保持安靜和保暖，不要自行餵藥'] };

export function emergencyResult(key, species) {
  let card = Object.hasOwn(CARDS, key) ? CARDS[key] : FALLBACK;
  if (key === 'cat_no_urine' && species === 'dog') card = { ...card, reason: '尿不出來需要盡快檢查', todo: [card.todo[0], '告訴醫生最後一次正常尿尿的時間'] };
  return {
    level: 'red',
    title: '建議立刻就醫',
    reasons: [card.reason],
    todo: [GO, CALL, ...card.todo],
    seeVetIf: [],
    source: 'emergency',
    aiNote: null,
  };
}
