// 照護知識內容：肢體訊號、適應期小知識、壓力支持
// 所有文字都是「觀察參考」，不做診斷。

export const DISCLAIMER =
  '本作品提供之資訊僅供輔助參考，不能取代獸醫師之診斷、治療或專業建議。貓犬之健康與營養需求可能因個體狀況而異，如有健康疑慮或需要調整飲食與照護方式，請諮詢合格獸醫師。';

// 適應期小知識（依到家天數）
export function adaptationTip(species, day) {
  const cat = species !== 'dog';
  if (day <= 3) {
    return {
      title: `到家第 ${day} 天：先讓牠躲`,
      body: cat
        ? '剛到家躲起來、吃得少都很常見。準備一個安靜的躲藏空間，不要硬抱出來，讓牠自己探索。'
        : '新環境會讓狗狗緊張，先固定一個安靜的休息角落，少一點訪客，讓牠慢慢熟悉家裡的聲音和氣味。',
    };
  }
  if (day <= 14) {
    return {
      title: `到家第 ${day} 天：建立固定作息`,
      body: cat
        ? '固定時間餵食、每天清貓砂。如果是領養的貓，記得和獸醫確認驅蟲與疫苗進度。換飼料要用七天慢慢混換。'
        : '固定時間餵食和散步，帶牠到同一個地方上廁所，做對了就立刻稱讚。換飼料要用七天慢慢混換。',
    };
  }
  if (day <= 30) {
    return {
      title: `到家第 ${day} 天：多一點互動`,
      body: cat
        ? '每天固定 10–15 分鐘用逗貓棒玩，不要用手直接逗，可以減少抓咬。靜靜待在同一個空間也是一種陪伴。'
        : '開始練習簡單指令和短時間獨處，從幾分鐘慢慢拉長，可以預防分離焦慮。',
    };
  }
  if (day <= 90) {
    return {
      title: `到家第 ${day} 天：你們正在變熟`,
      body: '多數新手在 1 到 3 個月之間會慢慢找到節奏。持續記錄，你會越來越看得懂牠的「平常」。',
    };
  }
  return null;
}

// 心情自評
export const MOODS = ['很累', '有點累', '還好', '不錯', '很好'];

// 飼主最常見的困擾與建議
export const CONCERNS = [
  {
    key: 'hide',
    title: '牠一直躲著，跟我不親',
    tips: [
      '剛到家幾週內躲起來是常見的適應反應，給牠時間。',
      '每天在牠附近安靜地做自己的事，讓牠習慣你的存在。',
      '用零食或肉泥建立好印象，讓牠自己靠近，不要硬抱。',
    ],
  },
  {
    key: 'night',
    title: '半夜或清晨一直叫',
    tips: [
      '睡前多陪玩 10–15 分鐘消耗體力，玩完再餵一小餐。',
      '不要在牠叫的時候回應或給吃的，否則會強化這個行為。',
      '持續好幾週沒改善，或叫聲聽起來很痛苦，請諮詢獸醫。',
    ],
  },
  {
    key: 'worry',
    title: '怕自己照顧不好牠',
    tips: [
      '會擔心，代表你很在乎牠。研究發現將近一半的新手頭幾個月都有類似的焦慮。',
      '持續做每日紀錄，App 會幫你看出牠的「平常」，有變化再處理就好。',
      '把擔心的事寫下來，下次看診時一次問獸醫。',
    ],
  },
  {
    key: 'time',
    title: '時間或生活排不過來',
    tips: [
      '把必要的照顧（餵食、清潔、陪玩）排成固定時段，用提醒功能管理。',
      '先找好一位能臨時幫忙照顧的親友或寵物保母。',
      '遇到搬家、畢業、換工作，提早規劃寵物要怎麼安排。',
    ],
  },
];

export const REHOME_STEPS = [
  '先別急著決定，找家人朋友或原本的送養單位聊聊，很多困難是暫時的。',
  '如果真的無法照顧，優先聯絡原本的收容所、送養人或繁殖者，很多單位會協助回收或轉送養。',
  '自行送養時，仔細篩選領養人、簽認養切結，並轉移寵物登記資料。',
  '不要把牠放生或丟在外面。在台灣棄養寵物違反《動物保護法》，牠也很難在外面活下去。',
];

export const FREQ_LABEL = {
  daily: '每天',
  weekdays: '平日',
  weekly: '每週',
  monthly: '每月',
  yearly: '每年',
  once: '一次',
};

// 飼養前準備度評估
// 選項格式：[文字, 分數, 'risk'（高風險，補救清單排最前面）, 這個選項專用的補救文字]
// 後兩欄可省略；沒有專用文字就用題目的 gap。species 只用來分支，全部 0 分。
export const READINESS_QUESTIONS = [
  {
    key: 'species',
    q: '你想養的是？',
    opts: [['貓', 0], ['狗', 0], ['還沒決定', 0]],
    gap: '',
  },
  {
    key: 'time',
    q: '平日每天能花多少時間陪伴和照顧？',
    opts: [['少於 30 分鐘', 0], ['30 分鐘到 1 小時', 10], ['1 到 2 小時', 18], ['2 小時以上', 20]],
    gap: '每天的照顧時間偏少。貓每天至少需要清潔、餵食和 15 分鐘互動；狗還需要每天散步。',
  },
  {
    key: 'budget',
    q: '每月能負擔的寵物開銷大約多少？',
    opts: [['1,000 元以下', 0], ['1,000 到 2,000 元', 10], ['2,000 到 4,000 元', 16], ['4,000 元以上', 20]],
    gap: '每月預算偏緊。除了飼料和貓砂，還要預留疫苗、驅蟲和臨時看病的費用。',
  },
  {
    key: 'housing',
    q: '目前的住處可以養寵物嗎？',
    opts: [
      ['不確定或不行', 0, 'risk'],
      ['租屋，還沒問房東', 0, 'risk', '先問房東能不能養寵物，並取得書面同意，避免之後被迫送養。'],
      ['租屋，房東同意', 14],
      ['自己家或家人同意', 20],
    ],
    gap: '住處還沒確認能養。請先取得房東或家人的書面同意，避免之後被迫送養。',
  },
  {
    key: 'family',
    q: '同住的人都同意，也沒有人對貓狗過敏嗎？',
    opts: [['還沒確認', 0, 'risk'], ['有人會過敏', 0, 'risk', '家裡有人會過敏，先和醫師討論過敏程度，再決定怎麼安排生活空間。'], ['大部分同意', 8], ['都同意也沒過敏', 15]],
    gap: '同住者的意見或過敏狀況還沒確認，這是常見的棄養原因之一。',
  },
  {
    key: 'change',
    q: '未來一兩年有搬家、換工作、生小孩或感情變化嗎？',
    opts: [['有，而且還沒想好寵物怎麼辦', 0, 'risk'], ['有，但已經想好安排', 10], ['沒有', 15]],
    gap: '近期有生活變動。先想好搬家、出國時寵物要跟著走還是託誰照顧。',
  },
  {
    key: 'backup',
    q: '你生病或出遠門時，有人可以幫忙照顧嗎？',
    opts: [['沒有', 0], ['有，但不確定', 5], ['有固定可以拜託的人', 10]],
    gap: '缺少備援照顧者。先找好一位可以臨時幫忙的人，或查好附近的寵物旅館。',
  },
  // 草稿：第 8 題的內容可由使用者自行修改
  {
    key: 'lifespan',
    q: '你知道牠可能陪你 15 年以上嗎？',
    opts: [['不知道', 0], ['聽過，但還沒認真想過', 5], ['知道，也想好了', 10]],
    gap: '先想想未來十幾年的生活，確認自己願意一直照顧牠到老。',
  },
];

// 擔心程度：不計分，存成第 0 天的數值
export const WORRY_QUESTION = { key: 'worry', q: '你現在對養牠有多擔心？', min: 1, max: 5 };

// 看診費用試算（新台幣，2026 年參考行情）
// 低標：實際動物醫院公開價目；高標：台北市獸醫師公會單項收費上限或財經網站估計
export const COST_ASOF = '2026 年 11 月';
export const COST_GROUPS = [
  {
    group: '看診',
    items: [
      { key: 'visit', name: '一般門診（含基本藥物）', min: 500, max: 3000 },
      { key: 'er', name: '夜間急診掛號', min: 1000, max: 4000, note: '營業時間外，各院差很多' },
    ],
  },
  {
    group: '疫苗與預防',
    items: [
      { key: 'vac_cat', name: '貓三合一疫苗', min: 600, max: 1600, species: 'cat' },
      { key: 'vac_dog8', name: '狗八合一疫苗', min: 500, max: 1300, species: 'dog' },
      { key: 'vac_dog10', name: '狗十合一疫苗', min: 700, max: 1600, species: 'dog' },
      { key: 'rabies', name: '狂犬病疫苗', min: 200, max: 1200, note: '無佐劑疫苗較貴' },
      { key: 'chip', name: '晶片植入＋登記', min: 250, max: 300 },
    ],
  },
  {
    group: '檢查',
    items: [
      { key: 'checkup', name: '健康檢查套組', min: 2000, max: 6000 },
      { key: 'blood', name: '血液檢查（血球＋生化）', min: 1500, max: 4500 },
      { key: 'xray', name: 'X 光', unit: '張', qty: true, min: 500, max: 1600 },
      { key: 'us', name: '腹部超音波', min: 1000, max: 3000 },
    ],
  },
  {
    group: '手術與住院',
    items: [
      { key: 'neuter_m', name: '結紮（公）', min: 3000, max: 8000 },
      { key: 'neuter_f', name: '結紮（母）', min: 5000, max: 15000 },
      { key: 'dental', name: '洗牙（需麻醉）', min: 3000, max: 8000 },
      { key: 'stay', name: '住院', unit: '天', qty: true, min: 700, max: 3500, note: '籠位費依體型，不含藥物與治療' },
    ],
  },
];

// 常見情境：一鍵帶入
export function costPresets(species, sex) {
  const vac = species === 'dog' ? 'vac_dog8' : 'vac_cat';
  const neuter = sex === 'male' ? 'neuter_m' : 'neuter_f';
  return [
    { key: 'first', name: '第一年基本照顧', items: { [vac]: 2, rabies: 1, chip: 1, checkup: 1, [neuter]: 1 } },
    { key: 'tummy', name: '腸胃不舒服看診', items: { visit: 1, blood: 1, xray: 2 } },
    { key: 'night', name: '半夜急診', items: { er: 1, blood: 1, xray: 2, stay: 1 } },
  ];
}

export const COST_SOURCES = [
  { name: '台北市獸醫師公會單項收費上限（Money101 整理，2026/8）', url: 'https://www.money101.com.tw/blog/%E5%8B%95%E7%89%A9%E9%86%AB%E9%99%A2%E6%94%B6%E8%B2%BB%E9%A0%85%E7%9B%AE' },
  { name: '愛心堡動物醫院收費標準（新北板橋）', url: 'https://lovefield.vet/pricing' },
  { name: '五福動物醫院收費標準（台中）', url: 'https://www.woofvet.com.tw/pricing/' },
];

// 花費記帳的分類
export const EXPENSE_CATS = [
  { key: 'medical', name: '醫療', color: '#C2410C', items: ['門診', '疫苗', '驅蟲', '檢查', '結紮', '藥品', '住院', '急診'] },
  { key: 'food', name: '飲食', color: '#2E7466', items: ['飼料', '主食罐', '零食', '保健品'] },
  { key: 'supplies', name: '用品', color: '#2F5F8F', items: ['貓砂', '尿布墊', '玩具', '貓抓板', '外出籠'] },
  { key: 'grooming', name: '美容', color: '#7B4FA0', items: ['洗澡', '剪毛', '剪指甲'] },
  { key: 'other', name: '其他', color: '#6B7378', items: ['寵物保險', '寄宿', '訓練'] },
];

// ---------- 新介面 ----------
// 「牠這樣正常嗎？」的症狀選項
export function askGroups(species) {
  const dog = species === 'dog';
  const painSigns = dog ? [] : ['母雞蹲而且不太動', '叫聲異常'];
  return [
    { label: '吃喝', items: ['不吃', '吃很少', '吐了', '喝很多水'] },
    { label: '上廁所', items: ['拉肚子', '蹲很久尿不出來', '尿很多', '沒有便便'] },
    { label: '樣子', items: ['一直躲起來', '一直叫', '沒精神', dog ? '夾尾巴' : '飛機耳', '一直抓癢', '打噴嚏', ...painSigns] },
  ];
}
export const DURATIONS = [
  { key: 'today', label: '今天才開始' },
  { key: '1-2d', label: '1–2 天' },
  { key: '2d+', label: '超過 2 天' },
];

export const STOOL = [
  { key: 'formed', label: '成形' },
  { key: 'soft', label: '偏軟' },
  { key: 'diarrhea', label: '拉肚子' },
  { key: 'none', label: '沒有' },
];
// 精神：2 很好、1 普通、0 沒精神
export const ENERGY = [
  { v: 2, label: '很好' },
  { v: 1, label: '普通' },
  { v: 0, label: '沒精神' },
];

// 提醒（鬧鐘）的類型
export const KINDS = [
  { key: 'feed', label: '餵食', look: '看看有沒有吃完', tone: '' },
  { key: 'litter', label: '清貓砂', look: '順便數尿塊', tone: 'sage', cat: true },
  { key: 'walk', label: '散步', look: '順便看看便便', tone: 'sage', dog: true },
  { key: 'med', label: '餵藥', look: '照醫生交代的份量', tone: 'peach' },
  { key: 'deworm', label: '驅蟲', look: '體內外驅蟲', tone: 'peach' },
  { key: 'vaccine', label: '疫苗', look: '以醫生排的日期為準', tone: 'peach' },
  { key: 'other', label: '其他', look: '', tone: '' },
];

// 餵食頁：依生命階段建議準備的食物（不推薦品牌）
export function shopList(species, months) {
  const dog = species === 'dog';
  const young = months !== null && months < 12;
  const who = dog ? (young ? '幼犬' : '成犬') : (young ? '幼貓' : '成貓');
  return {
    yes: [
      [`${who}配方乾糧`, young ? `包裝寫「${who}」或「12 個月以下」` : `包裝寫「${who}」或「全齡」`],
      dog ? ['乾淨的水', '每天換水，散步回來多補充'] : [`${who}主食罐`, '一週幾次，幫助多喝水'],
    ],
    no: young ? `成${dog ? '犬' : '貓'}飼料、牛奶、各種零食` : '人吃的食物、牛奶、過多零食',
  };
}
