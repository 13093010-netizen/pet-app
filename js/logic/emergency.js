// 緊急狀況：直接給紅燈，不連網、不經過 AI

export const EMERGENCY = [
  { key: 'seizure', label: '抽搐' },
  { key: 'breathing', label: '呼吸困難' },
  { key: 'ingestion', label: '誤食' },
  { key: 'cat_no_urine', label: '貓咪不尿尿' },
  { key: 'vomiting', label: '持續嘔吐' },
  { key: 'critical', label: '其他危急狀況' },
];

// 打字或語音的說法。用「部位／動作＋狀況」組合比對，不靠完整詞彙。
// 寧可多認，不能漏認（「沒有抽搐」也算）。順序就是優先順序
const GAP = '[^。，,、！？!?；;]'; // 同一個短句裡的任意字
const near = (n) => `${GAP}{0,${n}}`;
const any = (...parts) => new RegExp(parts.join('|'));

const TOXIC = '巧克力|葡萄|百合|老鼠藥|殺蟲劑|漂白水|漂白劑|清潔劑|清潔液|洗衣精|洗碗精|洗潔精|消毒水|消毒液|農藥|洋蔥|木糖醇|酒精|乾燥劑|電池|咖啡|普拿疼|香[菸煙]|有毒|異物';
const OBJECTS = `${TOXIC}|藥|電線|繩|線|骨頭|襪子|橡皮筋`;
const VERB = '(吃|吞|舔|喝|咬|啃|嗑|嚼)';
const SWALLOW = new RegExp(`${VERB}${near(6)}(${OBJECTS})`);
// 東西寫在動作前面：「漂白水被牠喝掉了」
const SWALLOWED = new RegExp(`${VERB}(到|了|掉|下|進|斷)`);

// 正在吃醫生開的藥
const PRESCRIBED = /(有在|正在|在|按時|定時|每天)(吃|餵)藥|吃藥中|獸醫開的藥|(?<![我你他她人媽爸])醫生開的藥|餵藥/g;

const VOMIT = '吐(?!舌)'; // 「吐舌頭」不是嘔吐

// 次數。「三四次」「十幾次」「第五次」整串抓出來，裡面有三以上或「幾、多」就算
const COUNT = '[0-9一二兩三四五六七八九十百幾好多到至~-]+';
const many = (count) => /[三四五六七八九十百幾多3-9]|\d\d/.test(count);
const vomitCount = [
  new RegExp(`${VOMIT}${near(4)}?第?(${COUNT})次`, 'g'),
  new RegExp(`(${COUNT})次${near(2)}${VOMIT}`, 'g'),
];
// 吐了一次、兩次不算；三次以上、幾次、連著吐才算
const VOMITING = any(`${VOMIT}${near(3)}(不停|不止|沒完|很多|好多|好幾|一直|白沫|血|${VOMIT})`,
  `(一直|持續|不停|不斷|狂|反覆|重複|拼命|連續)${near(3)}(乾嘔|作嘔|嘔|${VOMIT})`,
  '嘔吐不止', `${VOMIT}到現在`, `${VOMIT}什麼`, `喝${near(3)}(也|就|都)${VOMIT}`, '上吐下[瀉泄]');

const PATTERNS = [
  ['seizure', any('抽[搐慉蓄筋]', '一直抽', `抽${near(2)}不停`, '在抽(?![血菸煙])', `抽了${near(3)}分鐘`, '一抽一抽',
    '痙攣', '癲癇', '羊癲[瘋風]', '僵硬', '僵直', '繃緊', '口吐白沫', '翻白眼|眼睛翻白', '划水', '一直踢',
    `抖${near(3)}(不停|停不)`, '全身(一直)?抖', `抖${near(6)}倒`, `倒${near(6)}抖`)],
  ['breathing', any(`呼吸${near(5)}(困難|不過來|不到|喘|急|快|淺|用力)`, '喘不(過|上|停|了)', `一直${near(2)}喘`, '喘個不停', '(很|好|狂)喘', '喘得',
    '(沒辦法|無法|不能|停止)呼吸', '沒有?在?呼吸', '吸不到氣', '上氣不接下氣', '大口(吸氣|呼吸|喘)', '肚子起伏(很)?[大快]',
    '窒息', '噎', '哽住', '卡(住|在|到)(喉嚨|氣管)', '(喉嚨|氣管)(被)?(東西)?卡',
    `(張|開)(開)?著?(口|嘴巴?)${near(2)}(呼吸|喘)`, `嘴巴?[張開]${near(4)}(呼吸|喘)`,
    `(舌頭?|牙齦|嘴唇|嘴巴)${near(3)}(紫|(發|變)(白|青|黑))`)],
  ['ingestion', (text) => {
    if (/誤食|誤吞|誤喝|中毒|吞了|吞下|吞進/.test(text)) return true;
    // 照醫生開的藥在吃（吃藥中、按時餵藥）不算；拿掉這些說法後還有別的東西才算
    const rest = text.replace(PRESCRIBED, '');
    return SWALLOW.test(rest) || (SWALLOWED.test(rest) && new RegExp(OBJECTS).test(rest));
  }],
  ['cat_no_urine', any(`(沒|無法|不能|尿不|排不)${near(4)}(尿|小便|小號)`, '(尿|小便|小號)不(太|大)?(出|了|下)', '不尿尿', '尿閉',
    `(排尿|小便|尿尿|小號)${near(2)}(困難|痛苦)`, '尿道(被)?(塞|阻)', `尿${near(3)}滴`,
    `一直(跑|去|蹲|進|往)${near(3)}(砂盆|廁所)`, `砂盆${near(4)}(沒|蹲很久)`)],
  ['vomiting', (text) => VOMITING.test(text)
    || vomitCount.some((re) => [...text.matchAll(re)].some((m) => many(m[1])))],
  ['critical', any('危急狀況', '沒有?心跳', '心跳停', '休克', '血流不止', '止不住血', '大量出血', `(流|噴)${near(2)}(很多|好多|大量)血`,
    `被${near(3)}車${near(2)}[撞輾壓]`, '車禍', `從${near(8)}(摔|掉|跌)(下|落)`, '高處(摔|墜|掉)', '墜(樓|落)', '摔下(樓|來|去)',
    '燙傷|燙到|燒傷', '中暑', '熱衰竭', '昏迷', '昏倒', '昏過去', '暈倒', '暈過去', '倒地', '癱軟', '癱瘓',
    '(失去|沒有?)意識', '沒有?(反應|回應)', '叫不醒', '站不起來')],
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
  critical: {
    reason: '這是危急狀況，需要獸醫立刻處理',
    todo: ['盡量少移動牠，用毯子墊著或放進紙箱平穩地帶走', '有出血就用乾淨的布輕輕壓住', '燙傷或中暑用常溫水降溫，不要用冰', '不要餵食物、水或人用的藥'],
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
