// 主頁（之後的工作填內容）
import { shell, topbar, pointsBadge } from '../ui.js';

export async function view() {
  return shell(`<div class="head-row">${topbar('主頁')}${pointsBadge()}</div>`, 'home');
}
