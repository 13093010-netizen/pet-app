// 線條圖示，顏色跟著文字（currentColor）
const line = (body, width = 1.8) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

export const ICONS = {
  home: line('<path d="M3 10l9-7 9 7v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="M9 21v-9h6v9"/>'),
  shop: line('<rect x="2" y="7" width="20" height="13" rx="2"/><path d="M8 20V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v15"/>'),
  help: line('<circle cx="12" cy="12" r="10"/><path d="M12 7v6M12 16.5v.01"/>', 1.6),
  review: line('<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/>'),
  settings: line('<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v2"/>'),
  back: line('<path d="M15 6l-6 6 6 6"/>', 2.2),
  star: line('<path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z"/>', 2),
  heart: '<svg aria-hidden="true" viewBox="0 0 24 22"><path fill="currentColor" d="M12 21.5 10.3 20C4.2 14.5 0 10.8 0 6.4 0 2.8 2.8 0 6.4 0c2 0 4 1 5.6 2.4C13.6 1 15.6 0 17.6 0 21.2 0 24 2.8 24 6.4c0 4.4-4.2 8.1-10.3 13.6z"/></svg>',
  info: line('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.01"/>', 2),
  enter: line('<path d="M19 6v4a3 3 0 0 1-3 3H6M10 9l-4 4 4 4"/>', 3),
  backCircle: line('<circle cx="12" cy="12" r="10"/><path d="M16 12H8M12 8l-4 4 4 4"/>', 2),
};
