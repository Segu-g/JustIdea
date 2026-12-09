/** 別ウインドウを開く。表示ウインドウは Chromium の Window Management API で別モニターに置けるときは置く。 */
export async function openWindow(view: 'display' | 'setup' | 'run') {
  const url = `${location.pathname}?view=${view}`;
  let feat = 'popup,width=1280,height=720';
  if (view === 'display') {
    try {
      const w = window as unknown as { getScreenDetails?: () => Promise<{ screens: Screen[]; currentScreen: Screen }> };
      if (w.getScreenDetails) {
        const d = await w.getScreenDetails();
        const o = (d.screens.find((s) => s !== d.currentScreen) ?? d.currentScreen) as Screen & { availLeft: number; availTop: number };
        feat = `popup,left=${o.availLeft},top=${o.availTop},width=${o.availWidth},height=${o.availHeight}`;
      }
    } catch { /* 許可されなければ通常配置 */ }
  } else feat = 'popup,width=1000,height=800';
  window.open(url, `schedule-timer-${view}`, feat);
}
