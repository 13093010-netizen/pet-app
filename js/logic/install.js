// iPhone 要先「加入主畫面」，網頁才收得到推播
export function needsInstallGuide({ ua, standalone }) {
  return /iPhone|iPad|iPod/.test(ua ?? '') && !standalone;
}
