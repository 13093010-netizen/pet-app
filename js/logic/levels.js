// 燈號：green < yellow < red

const ORDER = ['green', 'yellow', 'red'];

const BY_STATE = { calm: 'green', watch: 'green', vet: 'yellow', urgent: 'red' };

// 紀錄分析的 state → 燈號；none（資料不足）回傳 null
export function levelFromState(state) {
  return BY_STATE[state] ?? null;
}

// triage() 的 0/1/2 → 燈號
export function levelFromTriage(n) {
  return ORDER[n];
}

// AI 只能把燈號往上調。規則沒有結果時以黃燈為底，AI 沒有結果就忽略
export function mergeLevel(rule, ai) {
  const base = ORDER.includes(rule) ? rule : 'yellow';
  return ORDER.indexOf(ai) > ORDER.indexOf(base) ? ai : base;
}
