// 趨勢圖的資料：某一項從第一筆紀錄到今天。純函式
import { FIELDS, weightSeries } from './observe.js';
import { addDays, daysBetween } from '../util.js';

export const RANGES = [['7', '7天'], ['30', '30天'], ['all', '全部']];

const has = (v) => v !== null && v !== undefined && v !== '';

// 每天一個值：有數字用數字；沒有就把少中高記成 1、2、3（isLevel）
function allPoints(logs, field) {
  if (field === 'weight') return weightSeries(logs).map((p) => ({ date: p.date, value: p.kg, isLevel: false }));
  const { amount, level } = FIELDS[field];
  return logs.flatMap((l) => {
    if (has(l[amount])) return [{ date: l.log_date, value: Number(l[amount]), isLevel: false }];
    return has(l[level]) ? [{ date: l.log_date, value: l[level] + 1, isLevel: true }] : [];
  }).sort((a, b) => a.date.localeCompare(b.date));
}

// 由舊到新。range：'7'、'30'（含今天的最近幾天）或 'all'
export function trendSeries(logs, field, range, today) {
  const from = range === 'all' ? '' : addDays(today, 1 - Number(range));
  return allPoints(logs, field).filter((p) => p.date >= from && p.date <= today);
}

// 圖的橫軸：每一天一格，沒記的日子留空
export function trendDays(points, range, today) {
  if (range === 'all' && !points.length) return [];
  const from = range === 'all' ? points[0].date : addDays(today, 1 - Number(range));
  return Array.from({ length: daysBetween(from, today) + 1 }, (_, i) => addDays(from, i));
}

// 數字和少中高不能混著平均：有數字就只算數字
export function trendSummary(points) {
  if (!points.length) return null;
  const amounts = points.filter((p) => !p.isLevel);
  const used = amounts.length ? amounts : points;
  const average = used.reduce((sum, p) => sum + p.value, 0) / used.length;
  return { average: Math.round(average * 100) / 100, isLevel: !amounts.length, latest: points.at(-1) };
}
