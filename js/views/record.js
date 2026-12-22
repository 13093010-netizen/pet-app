// 紀錄（之後的工作填內容）
import { shell, topbar } from '../ui.js';

export async function view() {
  return shell(`${topbar('紀錄', '#/home')}<p class="hint">紀錄功能準備中。</p>`, 'home');
}
