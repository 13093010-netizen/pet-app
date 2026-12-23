// 外觀的插圖（商店和頁首共用）
export const svg = (body, box = '0 0 52 52') => `<svg aria-hidden="true" viewBox="${box}">${body}</svg>`;

const fill = (color, body) => `<g style="fill:var(--${color})">${body}</g>`;

export const fishShape = (color, at = '') => fill(color, `<g transform="${at}"><ellipse cx="23" cy="26" rx="14" ry="9"/><path d="M34 26l11-9v18z"/></g>`);
export const boneShape = (color) => fill(color, '<g transform="rotate(-35 26 26)"><rect x="14" y="22" width="24" height="8"/><circle cx="14" cy="21" r="6"/><circle cx="14" cy="31" r="6"/><circle cx="38" cy="21" r="6"/><circle cx="38" cy="31" r="6"/></g>');
export const spark = (x, y, r) => fill('orange', `<path d="M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z"/>`);
export const star = (color, x, y, s = 1) => fill(color, `<path transform="translate(${x} ${y}) scale(${s})" d="M0-8L2.4-2.6 8-2 4 2 5 8 0 5-5 8-4 2-8-2-2.4-2.6Z"/>`);
export const bow = (x, y, s = 1) => fill('level-red', `<path opacity=".65" transform="translate(${x} ${y}) rotate(-20) scale(${s})" d="M0 0L-9-6V6ZM0 0L9-6V6Z"/>`);
export const PERSON = fill('pink-400', '<circle cx="26" cy="20" r="9"/><path d="M20 24h12l4 20H16z"/>');

const DOG = '<path d="M13 44Q11 36 17 32L20 24Q22 18 28 17L29 10Q31 6 36 7L41 10Q44 12 42 15L37 17L36 23Q39 31 37 44Z"/><path d="M15 40Q8 39 9 31" fill="none" style="stroke:var(--butter)" stroke-width="3.5" stroke-linecap="round"/>';
const CAT = '<path d="M15 44Q13 34 19 28L21 20L18 9L24 14H29L34 9L33 19Q35 24 33 30Q39 36 37 44Z"/><path d="M36 42Q45 40 42 29" fill="none" style="stroke:var(--mustard)" stroke-width="3.5" stroke-linecap="round"/>';

// 商店.png 的四個貼紙：藍色小魚、米色骨頭、黃色小狗、芥末黃小貓
const STICKERS = {
  'sticker-fish': () => fishShape('sky', 'rotate(-25 26 26)'),
  'sticker-bone': () => boneShape('bone'),
  'sticker-dog': () => fill('butter', DOG),
  'sticker-cat': () => fill('mustard', CAT),
  'sticker-spark': () => spark(26, 26, 15),
  'sticker-bone-spark': () => boneShape('grey-300') + spark(41, 11, 10),
};

const FRAMES = {
  'frame-fish': () => fishShape('cyan', 'translate(-6 -6) scale(.45)') + fishShape('cyan', 'translate(34 14) rotate(60) scale(.45)') + fishShape('cyan', 'translate(0 34) rotate(20) scale(.4)'),
  'frame-bow': () => bow(10, 6) + bow(43, 44, 0.6),
  'frame-plain': () => '',
  'frame-star': () => star('violet', 45, 8) + star('violet', 7, 40, 0.6) + star('violet', 43, 43, 0.6),
};

export const stickerArt = (id) => svg(STICKERS[id]());
export const frameShapes = (id) => FRAMES[id]();

// 名字旁邊的小貼紙；沒裝備就是空字串
export const stickerHtml = (id) => (Object.hasOwn(STICKERS, id) ? `<span class="sticker">${stickerArt(id)}</span>` : '');

// 大頭框疊在頭像上的裝飾；不是大頭框回傳 null
export const frameDeco = (id) => (Object.hasOwn(FRAMES, id) ? svg(frameShapes(id)) : null);
