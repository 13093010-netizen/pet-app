// 飼主狀態問卷（第 7、14、21、30 天）和花點數的判斷
export const SURVEY_DAYS = [7, 14, 21, 30];

// 現在該填哪一天的問卷：最近一個已經到的測量日，還沒填才回傳。沒同意就永遠不問
export function surveyDue(day, consented, doneDays) {
  if (!consented) return null;
  const due = SURVEY_DAYS.findLast((d) => d <= day);
  return due !== undefined && !doneDays.includes(due) ? due : null;
}

// 只有回答過是非題的才算填完；畢業頁只記分數的那筆不算
export const surveyedDays = (rows) => rows
  .filter((r) => r.day > 0 && (r.want_quit ?? r.knows_next ?? null) !== null)
  .map((r) => r.day);

export const canSpend = (balance, n) => n > 0 && balance >= n;
