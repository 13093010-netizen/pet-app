// AI 聊天的純函式：回應轉成對話泡泡、整理要帶給 AI 的背景。不做任何 I/O。
import { LIGHTS } from './result.js';
import { ageMonths } from '../rules.js';
import { todayISO } from '../util.js';

// Edge Function 的上限：最多 20 則，每則 1000 字（supabase/functions/_shared/ai.ts）
const MAX_MESSAGES = 20;
export const MAX_LENGTH = 1000;

export function chatReply(result, petName) {
  let text = 'AI 暫時無法回應，可以先看結果卡的建議，或直接打給醫院。';
  if (result?.quotaExceeded) text = '今天的 AI 次數（20 次）已用完，明天再來問吧。';
  else if (result?.refused) text = `這個問題我沒辦法回答，我只能回答和照顧${petName || '牠'}有關的問題。`;
  else if (result?.text) text = result.text;
  return { role: 'ai', text };
}

// 名字不送出去，AI 只需要知道是貓是狗、多大、多重
export function buildChatContext(card, pet, today = todayISO()) {
  const months = pet ? ageMonths(pet.birthday, today) : null;
  const who = pet ? [
    pet.species === 'dog' ? '狗' : '貓',
    months === null ? '' : `${months} 個月大`,
    pet.weight_kg ? `${pet.weight_kg} 公斤` : '',
  ].filter(Boolean).join('，') : '';
  const lists = [['原因', card.reasons], ['現在可以做的事', card.todo], ['出現以下情況請就醫', card.seeVetIf]]
    .filter(([, items]) => items?.length)
    .map(([title, items]) => `${title}：${items.join('；')}`);
  return [
    '以下是剛才結果卡的內容，回答後面的問題時請參考，不可以降低警示程度。',
    who && `寵物：${who}`,
    `燈號：${LIGHTS[card.level].word}（${card.title}）`,
    ...lists,
  ].filter(Boolean).join('\n').slice(0, MAX_LENGTH);
}

// 背景 + 最近幾組問答 + 這次的問題。history 是成對的 user / assistant
export function chatMessages(context, history, question) {
  const room = MAX_MESSAGES - 2;
  return [
    { role: 'user', content: context },
    ...history.slice(-room),
    { role: 'user', content: question },
  ].map(({ role, content }) => ({ role, content: content.slice(0, MAX_LENGTH) }));
}
