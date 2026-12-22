// 緊急狀況：直接給紅燈，不連網、不經過 AI

export const EMERGENCY = [
  { key: 'seizure', label: '抽搐' },
  { key: 'breathing', label: '呼吸困難' },
  { key: 'ingestion', label: '誤食' },
  { key: 'cat_no_urine', label: '貓咪不尿尿' },
  { key: 'vomiting', label: '持續嘔吐' },
];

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

export function emergencyResult(key) {
  const card = Object.hasOwn(CARDS, key) ? CARDS[key] : FALLBACK;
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
