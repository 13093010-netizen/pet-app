// 趨勢紀錄圖：#/trend/water|food|urine|weight（後面可接 /7、/30、/all）。只看不記，記錄在首頁
import { shell, topbar } from '../ui.js';
import { S } from '../state.js';
import { FIELDS } from '../logic/observe.js';
import { RANGES, trendSeries, trendDays, trendSummary } from '../logic/trend.js';
import { todayISO, fmtDate } from '../util.js';

const LEVEL_NAMES = ['少', '中', '高'];
const DAY_WIDTH = 36; // 天數多的時候每天至少這麼寬，超過就左右滑

const valueLabel = (p, unit) => (p.isLevel ? `${p.value}（${LEVEL_NAMES[p.value - 1]}）` : `${p.value} ${unit}`);
const num = (n) => `${Math.round(n * 100) / 100}%`;

// 長條圖從 0 畫起；體重畫折線，上下只取紀錄的範圍才看得出變化
function chart(points, days, { line = false, max, caption }) {
  const x = (p) => ((days.indexOf(p.date) + 0.5) / days.length) * 100;
  const values = points.map((p) => p.value);
  const low = Math.min(...values);
  const high = max ?? Math.max(...values);
  let y = (v) => 100 - (high ? (v / high) * 100 : 0);
  if (line) y = (v) => (high === low ? 50 : 85 - ((v - low) / (high - low)) * 70);
  const marks = line
    ? points.slice(1).map((p, i) => `<line x1="${num(x(points[i]))}" y1="${num(y(points[i].value))}" x2="${num(x(p))}" y2="${num(y(p.value))}"/>`).join('')
      + points.map((p) => `<circle cx="${num(x(p))}" cy="${num(y(p.value))}" r="4"/>`).join('')
    : points.map((p) => `<rect x="${num(x(p) - 30 / days.length)}" y="${num(y(p.value))}" width="${num(60 / days.length)}" height="${num(100 - y(p.value))}"/>`).join('');
  return `<figure class="trend__chart">
    <figcaption>${caption}</figcaption>
    <div class="trend__scroll">
      <div class="trend__canvas" style="min-width:${days.length * DAY_WIDTH}px">
        <div class="trend__plot">
          <svg aria-hidden="true">${marks}</svg>
          ${points.map((p) => `<span class="trend__value" style="left:${num(x(p))};top:${num(y(p.value))}">${p.value}</span>`).join('')}
        </div>
        <div class="trend__dates">${days.map((d) => `<span>${fmtDate(d, false)}</span>`).join('')}</div>
      </div>
    </div>
  </figure>`;
}

export function trendHtml(key, logs, range = 'all', today = todayISO()) {
  const { label } = FIELDS[key];
  const unit = Object.keys(FIELDS[key].units)[0];
  const head = topbar(`${label}紀錄`, '#/review');
  if (!trendSeries(logs, key, 'all', today).length) {
    return shell(`${head}<div class="trend"><a class="trend__empty" href="#/home">還沒有紀錄，到首頁記錄第一筆</a></div>`, 'review');
  }
  const points = trendSeries(logs, key, range, today);
  const days = trendDays(points, range, today);
  const summary = trendSummary(points);
  const amounts = points.filter((p) => !p.isLevel);
  const levels = points.filter((p) => p.isLevel);
  const tabs = RANGES.map(([r, text]) => `<a class="chip" href="#/trend/${key}/${r}"${r === range ? ' aria-current="true"' : ''}>${text}</a>`).join('');
  const body = !summary ? '<p class="hint">這段時間沒有紀錄，換一個範圍看看。</p>' : `
    <div class="trend__stats">
      <div class="stat"><b>${summary.isLevel ? summary.average : `${summary.average} ${unit}`}</b><span>平均</span></div>
      <div class="stat"><b>${valueLabel(summary.latest, unit)}</b><span>最新・${fmtDate(summary.latest.date, false)}</span></div>
    </div>
    ${amounts.length ? chart(amounts, days, { line: key === 'weight', caption: `單位：${unit}` }) : ''}
    ${levels.length ? chart(levels, days, { max: 3, caption: '大約的量：1 少・2 中・3 高' }) : ''}
    <ul class="rows">${[...points].reverse().map((p) => `<li><time>${fmtDate(p.date)}</time><b>${valueLabel(p, unit)}</b></li>`).join('')}</ul>`;
  return shell(`${head}<div class="trend"><nav class="trend__ranges" aria-label="時間範圍">${tabs}</nav>${body}</div>`, 'review');
}

const parse = (arg = '') => {
  const [key, range] = arg.split('/');
  return { key: FIELDS[key] ? key : 'water', range: RANGES.some(([r]) => r === range) ? range : 'all' };
};

export async function view(arg) {
  if (!S.pet) return shell('', 'review');
  const { key, range } = parse(arg);
  const db = await import('../db.js');
  // 要從第一筆畫起，不能用預設的 60 筆（1000 是資料庫單次上限）
  return trendHtml(key, await db.listLogs(S.pet.id, undefined, 1000), range);
}

export function bind(root) {
  if (!S.pet) return location.replace('#/pet/new');
  // 一打開先看到最新的日子
  root.querySelectorAll('.trend__scroll').forEach((el) => { el.scrollLeft = el.scrollWidth; });
}
