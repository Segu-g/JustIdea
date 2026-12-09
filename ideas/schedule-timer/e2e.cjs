// 使い方: npm run build && npx vite preview --port 4173 & node e2e.cjs   (playwright は別途必要。依存には含めていない)
const { chromium } = require('playwright'); const assert = require('assert'); const fs = require('fs'); const os = require('os'); const path = require('path');
const BASE = process.env.BASE || 'http://localhost:4173/';
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } });
  const errs = [];
  const open = async (v) => { const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.goto(BASE + '?view=' + v); return p; };
  const run = await open('run'), setup = await open('setup'), disp = await open('display');
  await disp.setViewportSize({ width: 1280, height: 720 });

  // 1. 設定窓の編集が 1 秒以内に進行窓・表示窓へ反映(複数種別・ベル自由)
  const card = setup.locator('li.card').nth(0);
  await card.getByLabel('タイトル').fill('<b>XSS</b> 発表');
  await card.getByLabel('時間').locator('input').nth(0).fill('0');
  await card.getByLabel('時間').locator('input').nth(1).fill('30');
  await setup.waitForTimeout(500);
  assert.equal(await disp.textContent('.title'), '<b>XSS</b> 発表');     // 文字列としてそのまま表示(HTML 解釈されない)
  assert.equal(await disp.locator('.title b').count(), 0);
  assert.equal(await disp.textContent('.time'), '0:30');
  // 項目の追加・ベルの追加
  await setup.getByRole('button', { name: '＋休憩' }).click(); await setup.getByRole('button', { name: '＋ベル' }).first().click();
  assert.equal(await setup.locator('li.card').count(), 7);
  // 開始固定を設定すると予定時刻に反映
  await setup.locator('li.card').nth(5).getByLabel('開始固定').fill('09:30'); await setup.waitForTimeout(300);
  assert.match(await setup.locator('li.card').nth(5).locator('.plan').textContent(), /^09:30–/);

  await setup.getByRole('button', { name: 'いまにする' }).click(); await setup.waitForTimeout(300);

  // 2. 進行窓の操作が表示窓へ 1 秒以内に反映
  await run.getByRole('button', { name: '開始' }).click(); await run.waitForTimeout(1500);
  const t = await disp.textContent('.time'); assert.ok(['0:29', '0:28'].includes(t), t);
  await run.getByRole('button', { name: '一時停止' }).click(); const p = await disp.textContent('.time'); await disp.waitForTimeout(1200); assert.equal(await disp.textContent('.time'), p);
  await run.getByRole('button', { name: '開始' }).click();
  await run.getByRole('button', { name: '次へ' }).click(); await disp.waitForTimeout(400);
  assert.equal(await disp.textContent('.kind'), '質疑 · 2 / 7');
  assert.match(await run.locator('tr.row-done td:last-child').first().textContent(), /定刻|[+-]/);
  // 行クリックで移動
  await run.locator('tbody tr').nth(3).click(); await disp.waitForTimeout(400); assert.match(await disp.textContent('.title'), /発表2/);

  // 3. 超過表示(最初の項目に戻して 2 秒設定 → +)
  await setup.locator('li.card').nth(0).getByLabel('時間').locator('input').nth(1).fill('2');
  await run.locator('tbody tr').nth(0).click(); await run.getByRole('button', { name: /開始|一時停止/ }).first().textContent();
  await run.waitForTimeout(3200);
  assert.match(await disp.textContent('.time'), /^\+0:0[1-3]$/); assert.ok((await disp.getAttribute('.display', 'class')).includes('phase-over'));
  await run.screenshot({ path: 'docs/run.png' }); await disp.screenshot({ path: 'docs/display.png' });

  // 4. デザイン反映(色・ロゴ・背景画像)
  await setup.locator('input[type=color]').first().evaluate((e) => { const s = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; s.call(e, '#223344'); e.dispatchEvent(new Event('input', { bubbles: true })); });
  const png = path.join(os.tmpdir(), 'st-e2e.png');
  fs.writeFileSync(png, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==', 'base64'));
  await setup.getByTestId('logo-file').setInputFiles(png); await setup.getByTestId('bg-file').setInputFiles(png); await disp.waitForTimeout(800);
  assert.equal(await disp.evaluate(() => getComputedStyle(document.querySelector('.display')).backgroundColor), 'rgb(34, 51, 68)');
  assert.equal(await disp.locator('#logo').count(), 1);
  assert.match(await disp.evaluate(() => getComputedStyle(document.querySelector('.display')).backgroundImage), /^url\("data:image/);
  await setup.screenshot({ path: 'docs/setup.png', fullPage: true });

  // 5. フルスクリーン: クリックで入り、その画面にボタン等が無い
  await disp.mouse.click(600, 300); await disp.waitForTimeout(500);
  assert.equal(await disp.evaluate(() => !!document.fullscreenElement), true);
  assert.equal(await disp.locator('button, input, select, a').count(), 0);
  assert.equal(await disp.locator('.fs-hint').count(), 0);

  // 6. 永続化: 新しいページ(別セッションの代わり)でも設定が残る / エクスポート→初期化→インポート
  const again = await open('setup'); assert.equal(await again.locator('li.card').nth(0).getByLabel('タイトル').inputValue(), '<b>XSS</b> 発表');
  const [dl] = await Promise.all([again.waitForEvent('download'), again.getByRole('button', { name: 'JSON を書き出す' }).click()]);
  const j = path.join(os.tmpdir(), 'st-export.json'); await dl.saveAs(j);
  again.once('dialog', (d) => d.accept()); await again.getByRole('button', { name: '初期状態に戻す' }).click(); await again.waitForTimeout(300);
  assert.equal(await again.locator('li.card').nth(0).getByLabel('タイトル').inputValue(), '発表1');
  await again.getByTestId('import-file').setInputFiles(j); await again.waitForTimeout(300);
  assert.equal(await again.locator('li.card').nth(0).getByLabel('タイトル').inputValue(), '<b>XSS</b> 発表');
  assert.equal(await again.locator('li.card').count(), 7);
  // 壊れた JSON は拒否
  fs.writeFileSync(j, '{"items":[]}'); await again.getByTestId('import-file').setInputFiles(j); await again.waitForTimeout(300);
  assert.match(await again.getByRole('status').textContent(), /読み込めませんでした/);
  assert.deepEqual(errs, []); await b.close(); console.log('e2e passed');
})().catch((e) => { console.error(e); process.exit(1); });
