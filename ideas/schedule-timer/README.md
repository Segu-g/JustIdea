# schedule-timer

状態: 完成

元のアイデア: GitHub Pages で動く、よりリッチなタイマーアプリ。既存のプレゼン用タイマーは「フルスクリーンでもコントロールが映る」「複数タイマーのスケジュールを組めない」「デザインを変えられない」。スケジュールを事前に定義し、現在のイベント・次のイベントを表示する。フルスクリーン表示で、コントロールとは別ウインドウに分離したい。(Issue #3)

## Background

- 既存のプレゼン用タイマーを検索で調べた(2026-12)。
  - [Timekeeper](https://maruta.github.io/timekeeper/): Issue で挙げられたもの。総時間+ベル2回のみ(Issue の記述による。内容は未確認)。
  - [jimstoic/presentation-timer](https://github.com/jimstoic/presentation-timer): 操作画面と全画面表示が分かれているが、Python のデスクトップアプリで Web ではない。
  - [ProTimer](https://srdjankotarlic.github.io/protimer/): 独立したタイマーを 3 つまで。デスクトップアプリ。
  - [webtimer.cc](https://webtimer.cc/): Web で、スマホをリモコンにできる。複数項目のスケジュールは見つからなかった。
  - [48kRAM/jstimer](https://github.com/48kRAM/jstimer): 発表→Q&A の自動切替とプリセット。スケジュール全体の管理や別窓はない。
  - [dcervenkov/presentation-timer](https://github.com/dcervenkov/presentation-timer), [BigTimer](https://github.com/Bilal-S/BigTimer): 単一タイマー+全画面。
- 「静的 Web で、複数項目スケジュール+操作と表示の別ウインドウ+デザイン変更」を併せ持つものは、検索した範囲では見つからなかった。完成した同等品はないと判断して進めた。
- 技術: 同一オリジンのウインドウ間通信は [BroadcastChannel](https://developer.mozilla.org/docs/Web/API/BroadcastChannel)、フルスクリーンは Fullscreen API(ユーザー操作が必要)、別モニターへの配置は [Window Management API](https://developer.mozilla.org/docs/Web/API/Window_Management_API)(`getScreenDetails`、Chromium 系のみ・要許可)。

## Objective

- 作るもの: ビルド不要の静的 Web アプリ(GitHub Pages にそのまま置ける)。操作ウインドウ(`index.html`)と表示ウインドウ(`display.html`)の 2 画面構成。
- やること: 複数項目のスケジュール編集(タイトル・発表者・時間・ベル2種)/ 開始・一時停止・前後移動・リセット / 表示側に現在項目・残り時間・次の項目・一覧・累計遅れ・終了見込・現在時刻 / 超過は「+」表示 / 表示窓をフルスクリーン(コントロール非表示)/ 背景色・文字色・フォント・背景画像・ロゴの設定 / 設定の保存(localStorage)と JSON の入出力 / ベル音。
- やらないこと: 別端末(スマホ等)からのリモート操作(サーバー/WebRTC が必要)、開始時刻に合わせた自動進行、多言語化。
- 品質基準:
  1. 状態遷移ロジックの単体テスト(開始・一時停止・ベル段階・超過・次へ・累計遅れ)が通る。
  2. ブラウザ(Chromium)で、操作窓の操作が表示窓に 1 秒以内に反映される。
  3. 表示窓がフルスクリーンになり、その画面にコントロール類が出ない。
  4. 色・画像・ロゴの変更が表示窓に反映される。
  5. ビルドや外部依存なしで動く。

## Experiment

- 純粋関数の `core.js`(状態遷移と表示用計算)、`control.js`/`index.html`(操作)、`display.js`/`display.html`(表示)に分けた。状態の正は操作窓が持ち、BroadcastChannel で「状態+送信時刻」を送る。表示窓は `startedAt` から自分で毎フレーム計算するので、通信が途切れても進む。表示窓は起動時に `hello` を送って状態を要求し、localStorage も読む。操作窓は 2 秒ごとに状態を再送する。
- 時刻の差は、送信時の `Date.now()` との差分で補正した(同一マシン上なら実際はほぼ 0)。
- 次へ移動時は、実績時間を記録し、累計の遅れ/巻きと終了見込みを計算する。
- 画像は canvas で縮小し dataURL にして localStorage に保存(背景 1920px、ロゴ 600px まで)。
- ベル音は操作窓の WebAudio で鳴らす(表示窓だけでなく操作者に聞こえればよいため)。
- 試行錯誤: 初版の超過表示の式が冗長だったので `'+' + fmt(-remaining)` に直した。headless Chromium で F キーだけではフルスクリーンにならず、ユーザー操作(クリック)が必要なことを確認した。そのため表示窓は最初のクリックでフルスクリーン化し、F とダブルクリックでも切り替えられる。

### 動かし方

```sh
cd ideas/schedule-timer
python3 -m http.server 8000   # または index.html を直接開く / GitHub Pages に置く
# http://localhost:8000/index.html を開き、「表示ウインドウを開く」を押す
node test.js                  # 単体テスト
node e2e.js                   # ブラウザ E2E(playwright が必要。依存はリポジトリに含めていない)
```

操作: Space で開始/一時停止、←→ で前後の項目。

## Conclusion

品質基準に対する結果:

1. 単体テスト `node test.js`: 全件通過(ベル段階、超過 `+0:25`、一時停止/再開、次へで累計 +25 秒、リセット)。
2. E2E `node e2e.js`(Chromium・`file://`): 開始後 1.5 秒で表示窓が 0:29/0:28 になる、一時停止で止まる、次へで表示窓の題が切り替わり「巻き」が出る、を確認した。ポーリング間隔 100 ms+描画で 1 秒以内。
3. フルスクリーン: 表示窓でクリックすると `document.fullscreenElement` が設定されることを headless で確認した。表示窓にはボタン類がなく、ヒント文は全画面時に非表示になる。ただし実機のフルスクリーン画面の見た目は確認していない。
4. 背景色変更が表示窓の `backgroundColor` に反映されること、ロゴ画像の設定で表示されることを確認した(背景画像は同じ経路だが個別の自動検証はしていない)。
5. ビルド・外部依存なし(ブラウザだけで動作)。

スクリーンショット: [表示窓](docs/display.png)(超過時) / [操作窓](docs/control.png)

出来ていない・未確認:
- 実際の複数モニター環境での `getScreenDetails` による配置は未検証(headless のためコードパスが走っていない)。許可されない場合は通常のポップアップになる。
- Chromium 以外(Firefox/Safari)では未確認。
- 操作窓を閉じると進行の更新・ベル音が止まる(表示窓は最後の状態から自走するが、操作は受け付けない)。
- 超過時の点滅は screenshot 上で半透明に写る(仕様)。

わかったこと: 表示側を「開始時刻からの計算」にしておくと、同期は状態変化時だけで済み、ウインドウ間のずれや遅延に強い。
