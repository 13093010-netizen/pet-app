// advice-screen
// AI 聊天（之後的工作填內容）：#/chat/<checkId>
import { shell, topbar, disclaimer } from '../ui.js';

export async function view() {
  return shell(`${topbar('跟 AI 繼續聊', '#/help')}
    <section class="card"><p>AI 聊天還在準備中。有擔心的地方，請先聯絡動物醫院。</p></section>
    ${disclaimer()}`, 'help');
}
