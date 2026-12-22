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

// 「我有點撐不下去了」的六種困擾。每一種的最後一步都是 REHOME_STEPS
export const STRUGGLES = [
  {
    key: 'behaviour',
    label: '行為',
    resources: [
      '躲藏、夜叫、抓咬在剛到家的前幾週很常見，先記下什麼時候發生、持續多久。',
      '每天固定陪玩 10–15 分鐘，不打罵，做對了馬上稱讚。',
      '突然出現或越來越嚴重的行為改變，可能是身體不舒服，請找獸醫師確認。',
      '持續幾週沒有改善，可以找動物行為諮詢或訓練師協助。',
    ],
  },
  {
    key: 'money',
    label: '花費',
    resources: [
      '必要開銷是飼料、貓砂或尿布、預防針與狂犬病疫苗、驅蟲和定期健檢；玩具和衣服可以先緩一緩。',
      '每個月固定存一筆就醫預備金，臨時看診比較不慌。',
      '問各縣市動物保護單位有沒有結紮、晶片或疫苗補助。',
      '就診前可以先問醫院收費，也可以和醫師討論先做哪些檢查。',
    ],
  },
  {
    key: 'time',
    label: '沒時間',
    resources: [
      '先保住三件事：乾淨的水、固定的餐、清潔的貓砂或固定的散步。',
      '把照顧排進固定時段，用提醒功能幫你記。',
      '請家人、朋友或寵物保母分擔幾天，讓自己喘口氣。',
    ],
  },
  {
    key: 'housing',
    label: '房東或住處',
    resources: [
      '先和房東談，說明清潔方式、噪音處理和損壞賠償，約定好後寫進租約。',
      '需要搬家時，提早找可以養寵物的房子，不要等到最後一週。',
      '過渡期間可以先請親友照顧，或找合法的寵物寄宿。',
    ],
  },
  {
    key: 'allergy',
    label: '過敏',
    resources: [
      '先到醫院檢查過敏原，確認是不是由寵物引起。',
      '臥室不讓寵物進入，勤清地板和寢具，可以加上空氣清淨機。',
      '梳毛和清貓砂請沒有過敏的人做，或戴口罩和手套。',
      '出現喘不過氣或嚴重不適，請立刻就醫。',
    ],
  },
  {
    key: 'family',
    label: '家人反對',
    resources: [
      '先聽清楚家人擔心什麼：清潔、花費、噪音或健康，再一項一項回應。',
      '約定一段試行期，講好誰負責什麼。',
      '暫時把寵物的活動範圍限制在你自己照顧得到的空間。',
    ],
  },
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
// 題目、說明、選項照 docs/ui/v2/README.md，一個字都不要改
// 選項格式：[文字, 分數, 'risk'（高風險，補救清單排最前面）, 這個選項專用的補救文字]
// 後兩欄可省略；沒有專用文字就用題目的 gap。species 只用來分支，全部 0 分。
export const READINESS_QUESTIONS = [
  {
    key: 'species',
    q: '你想養的是？',
    help: '不同動物需要的空間、時間和花費不一樣，建議會依此調整。',
    opts: [['貓', 0], ['狗', 0], ['還沒決定', 0]],
    gap: '',
  },
  {
    key: 'time',
    q: '平日你大約幾點回到家？',
    help: '狗每天需要散步和陪伴，貓也需要互動。回家時間會影響適合的年齡和個性。',
    opts: [['傍晚 6 點前', 20], ['6～9 點之間', 14], ['通常 9 點以後', 5]],
    gap: '安排晚歸時的陪伴方式',
  },
  {
    key: 'housing',
    q: '你現在住的地方是？',
    help: '「房東不讓養」是很常見的送走原因，事先確認可以避免以後兩難。',
    opts: [
      ['自己或家人的房子', 20],
      ['租屋，房東已同意', 18],
      ['租屋，還沒問房東', 0, 'risk', '先和房東確認能不能養寵物'],
      ['學生或員工宿舍', 0, 'risk', '先確認宿舍能不能養寵物'],
    ],
    gap: '',
  },
  {
    key: 'budget',
    q: '每月能花多少在牠身上？',
    help: '我們只問範圍，不問你的收入。食物、砂或尿布、疫苗和健檢，每個月都有固定花費。',
    opts: [['1,500 元以下', 0], ['1,500～3,000 元', 14], ['3,000 元以上', 20]],
    gap: '規劃每月飼養預算',
  },
  {
    key: 'family',
    q: '一起住的家人或室友都同意嗎？',
    help: '家人反對是常見的退養原因，最好在迎接前就取得共識。',
    opts: [['都同意，也會一起照顧', 15], ['有人還沒問過', 5], ['有人反對', 0, 'risk'], ['我一個人住', 15]],
    gap: '和同住的人取得共識',
  },
  {
    key: 'allergy',
    q: '家裡有人對貓狗過敏嗎？',
    help: '過敏是「養了才發現」的常見狀況，可以先去醫院檢測。',
    opts: [['沒有', 10], ['不確定', 5], ['有人會過敏', 0, 'risk', '和醫師討論過敏的因應方式']],
    gap: '先到醫院做過敏檢測',
  },
  {
    key: 'backup',
    q: '你不在家時，誰能幫忙照顧牠？',
    help: '每位飼主都會有分身乏術的時候，先想好人選，牠就不會沒人照顧。',
    opts: [['已經有人選', 10], ['還沒想過', 0]],
    gap: '找好能幫忙照顧的人',
  },
  {
    key: 'change',
    q: '未來兩年可能搬家、換工作、生小孩或感情變化嗎？',
    help: '生活變動是最常見的困難時刻。先知道，我們就能提早幫你準備。',
    opts: [['應該不會', 15], ['有可能', 8], ['確定會', 0, 'risk']],
    gap: '預先想好生活變動的應對方式',
  },
];

// 到家與否的分支題（不計分）
export const ARRIVAL_QUESTION = { q: '牠已經到家了嗎？', opts: ['已經到家', '還沒，正在準備'] };

// 擔心程度：不計分，存成第 0 天的數值
export const WORRY_QUESTION = { key: 'worry', q: '你現在對養牠有多擔心？', min: 1, max: 5 };

// 建立檔案時要勾的承諾
export const COMMITMENTS = ['我會陪牠到終老，遇到困難先求助，不丟下牠'];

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
  { key: 'medical', name: '醫療', items: ['門診', '疫苗', '驅蟲', '檢查', '結紮', '藥品', '住院', '急診'] },
  { key: 'food', name: '飲食', items: ['飼料', '主食罐', '零食', '保健品'] },
  { key: 'supplies', name: '用品', items: ['貓砂', '尿布墊', '玩具', '貓抓板', '外出籠'] },
  { key: 'grooming', name: '美容', items: ['洗澡', '剪毛', '剪指甲'] },
  { key: 'other', name: '其他', items: ['寵物保險', '寄宿', '訓練'] },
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
