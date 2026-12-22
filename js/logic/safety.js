export const BANNED = ['診斷', '確診', '沒事', '不用看醫生'];

export const COST_NOTE = '實際費用依醫院而定';

export const containsBanned = (text) =>
  typeof text === 'string' && BANNED.some((word) => text.includes(word));
