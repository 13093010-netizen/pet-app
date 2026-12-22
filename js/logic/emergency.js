// 緊急狀況：直接給紅燈，不連網、不經過 AI

export const EMERGENCY = [
  { key: 'seizure', label: '抽搐' },
  { key: 'breathing', label: '呼吸困難' },
  { key: 'ingestion', label: '誤食' },
  { key: 'cat_no_urine', label: '貓咪不尿尿' },
  { key: 'vomiting', label: '持續嘔吐' },
];

// 打字或語音的說法。寧可多認，不能漏認（「沒有抽搐」也算）。順序就是優先順序
const TOXIC = '巧克力|葡萄|百合|老鼠藥|殺蟲劑|洋蔥|木糖醇|異物';
const SWALLOWED = /吃到|吃了|吃掉|吃下|吃進|吞了|吞下|吞掉|咬了|咬到|咬斷|舔了|舔到|舔掉|喝了/;
const OBJECTS = new RegExp(`${TOXIC}|藥|電線|繩|線|骨頭`);

const PATTERNS = [
  ['seizure', /抽搐|抽蓄|抽筋|痙攣|癲癇|抖.{0,6}倒|倒.{0,6}抖|全身僵硬|口吐白沫/],
  ['breathing', /呼吸(很|有點|有些)?困難|喘不過|張[口嘴]呼吸|呼吸(很|好)?[喘急]|呼吸急促|沒辦法呼吸|無法呼吸|很喘|喘得很厲害|(舌頭?|牙齦|嘴唇).{0,2}(發紫|發黑|紫色)/],
  ['ingestion', (text) => /誤食|誤吞|中毒|吞了|吞下/.test(text)
    || new RegExp(`吃(${TOXIC})`).test(text)
    || (SWALLOWED.test(text) && OBJECTS.test(text))],
  ['cat_no_urine', /不尿尿|尿不(太|大)?出|小便不(太|大)?出|沒有?尿|沒有?小便|蹲(貓)?砂盆.{0,6}沒有?尿|一直(跑|去|蹲|進)(貓)?砂盆/],
  ['vomiting', /(一直|持續|不停|不斷|狂|反覆|重複)(在|地|的)?(嘔吐|吐(?!舌))|吐(個)?不(停|止)|吐了?(很多|好幾|好多)次/],
  ['other', /昏迷|叫不醒|站不起來|大量出血|吐血/],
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
