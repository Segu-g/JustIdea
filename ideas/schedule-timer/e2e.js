// 使い方: node e2e.js  (playwright が必要。リポジトリには依存を入れていない)
const { chromium } = require('playwright'); const assert = require('assert'); const path = require('path');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } });
  const url = 'file://' + path.resolve(__dirname, 'index.html');
  const errs = []; 
  const c = await ctx.newPage(); c.on('pageerror', (e) => errs.push(e.message)); await c.goto(url);
  // 時間を短く設定
  await c.locator('#rows tr').nth(0).locator('input[type=number]').nth(0).fill('0.5'); await c.locator('#rows tr').nth(0).locator('input[type=number]').nth(0).dispatchEvent('change');
  const [d] = await Promise.all([ctx.waitForEvent('page'), c.click('#btnOpen')]);
  d.on('pageerror', (e) => errs.push(e.message)); await d.waitForLoadState();
  await d.waitForTimeout(500);
  assert.equal(await d.textContent('#time'), '0:30'); assert.equal(await d.textContent('#title'), '発表1');
  await c.click('#btnToggle'); await d.waitForTimeout(1500);
  const t = await d.textContent('#time'); assert.ok(['0:29', '0:28'].includes(t), t);
  assert.equal(await c.textContent('#btnToggle'), '一時停止 (Space)');
  await c.click('#btnToggle'); const p = await d.textContent('#time'); await d.waitForTimeout(1200); assert.equal(await d.textContent('#time'), p);
  await c.click('#btnNext'); await d.waitForTimeout(400);
  assert.equal(await d.textContent('#title'), '発表2'); assert.match(await d.textContent('#drift'), /巻き/);
  // 色変更が反映される
  await c.locator('#design input[type=color]').first().evaluate((e) => { e.value = '#223344'; e.dispatchEvent(new Event('input')); });
  await d.waitForTimeout(400); assert.equal(await d.evaluate(() => getComputedStyle(document.body).backgroundColor), 'rgb(34, 51, 68)');
  // 背景画像・ロゴ
  const img = path.resolve(__dirname, 'sample-bg.png');
  require('fs').writeFileSync(img, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==', 'base64'));
  await c.locator('#design input[type=file]').nth(1).setInputFiles(img); await d.waitForTimeout(800);
  assert.equal(await d.evaluate(() => !document.getElementById('logo').hidden), true);
  require('fs').unlinkSync(img);
  // 超過: 項目1に戻して 1 秒設定 → +表示
  await c.click('#btnPrev'); await c.locator('#rows tr').nth(0).locator('input[type=number]').nth(0).fill('0.02'); await c.locator('#rows tr').nth(0).locator('input[type=number]').nth(0).dispatchEvent('change');
  await c.click('#btnToggle'); await d.waitForTimeout(2500);
  assert.match(await d.textContent('#time'), /^\+0:0[12]$/); assert.equal(await d.getAttribute('body', 'data-phase') , 'over');
  await d.screenshot({ path: process.argv[2] || 'screenshot-display.png' });
  await c.screenshot({ path: process.argv[3] || 'screenshot-control.png' });
  // フルスクリーン
  await d.keyboard.press('f'); await d.waitForTimeout(500);
  console.log('fullscreen:', await d.evaluate(() => !!document.fullscreenElement));
  assert.deepEqual(errs, []); await b.close(); console.log('e2e passed');
})().catch((e) => { console.error(e); process.exit(1); });
