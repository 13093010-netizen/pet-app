// 商店（之後的工作填內容）
import { shell, topbar } from '../ui.js';

export async function view() {
  return shell(topbar('商店'), 'shop');
}
