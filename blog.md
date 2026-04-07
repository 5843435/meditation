---
title: "瞑想アプリを自作した話 ― Web Audio APIで音も全部生成する"
emoji: "🧘"
type: "idea"
topics: ["javascript", "pwa", "webaudioapi", "個人開発"]
published: false
---

## きっかけ

瞑想を習慣にしたくて、タイマーアプリを探してみた。でも既存のアプリはどれも機能が多すぎる。サブスク誘導、ガイド音声、SNS連携……。欲しいのは「時間を測って、音を鳴らして、やった日を記録する」それだけだった。

ないなら作ろう。

## 作ったもの

**フレームワークなし、HTML/CSS/JS だけの PWA 瞑想タイマー。**

![](/images/meditation-app-screenshot.png)
*※スクリーンショットがあれば差し替えてください*

できることはシンプルに3つ：

1. **タイマー** — 2分 / 3分 / 4分を選んでスタート
2. **BGM** — Web Audio API でアンビエント音楽をリアルタイム生成
3. **カレンダー** — やった日に印がつく（localStorage）

音声ファイルはゼロ。Service Worker でオフライン対応。スマホのホーム画面に追加すればネイティブアプリのように使える。

## 技術スタック

| 項目 | 選定 |
|------|------|
| フレームワーク | なし（Vanilla JS） |
| スタイリング | 素の CSS |
| 音声 | Web Audio API |
| データ保存 | localStorage |
| PWA | manifest.json + Service Worker |
| ビルドツール | なし |

ビルドツールなし。`index.html` をブラウザで開けばそのまま動く。ファイルは全部で6つだけ。

## Web Audio API で瞑想BGMを作る

一番楽しかったのがここ。音声ファイルを使わず、JavaScript だけで瞑想っぽい音楽を生成している。

### パッド音（ドローン）

瞑想アプリの背景にずっと流れている、あの「ふわーっ」とした持続音。

```js
// C4-E4-G4-C5 の協和音を重ねる
const voices = [
  { freq: 261.6, gain: 0.035, type: 'sine' },      // C4
  { freq: 392.0, gain: 0.020, type: 'sine' },      // G4
  { freq: 523.3, gain: 0.012, type: 'sine' },      // C5
  { freq: 329.6, gain: 0.015, type: 'triangle' },  // E4
];
```

ポイントは：

- **完全5度とオクターブ**で構成された協和音。不協和音が混じると瞑想どころではなくなる
- 各オシレータに**ごくわずかなLFO**（0.03Hz程度）をかけて、生きた音にする。ビブラートではなくコーラス的な広がり
- **6秒かけてフェードイン**。突然鳴り始めると驚くので

### そよ風ノイズ

ホワイトノイズをバンドパスフィルタに通して風の音にする。

```js
// バンドパスで800Hz付近だけ通す
const filter = ctx.createBiquadFilter();
filter.type = 'bandpass';
filter.frequency.setValueAtTime(800, now);
filter.Q.setValueAtTime(0.5, now);
```

さらにLFOで音量を周期的に上下させると、まるで呼吸に合わせて風が吹いているような音になる。8秒で1サイクル。

### シンギングボウル

12〜20秒ごとにランダムなタイミングで「チーン」と鳴る。

```js
const fundamental = 523 + Math.random() * 137; // C5〜E5 の範囲
const partials = [1, 2, 3, 4]; // 整数比の倍音のみ
```

シンギングボウルの音の特徴は**調和的な倍音構成**。整数比の倍音だけを使い、それぞれに異なる減衰時間を設定する。基音は5秒、最高倍音は1.5秒で消える。この差が「チーーーン……」という余韻を生む。

### 終了ベル

瞑想が終わると A5（880Hz）のベル音が1.5秒間隔で3回。「お疲れさまでした」の合図。

## 呼吸アニメーション

瞑想中、画面中央にぼんやり光る円が膨らんだり縮んだりする。CSSアニメーションだけで実現。

```css
@keyframes breathe {
  0%, 100% { transform: scale(0.8); opacity: 0.3; }
  50%      { transform: scale(1.2); opacity: 0.6; }
}

.breathing-circle {
  background: radial-gradient(circle, rgba(226,185,111,0.3) 0%, transparent 70%);
  animation: breathe 8s ease-in-out infinite;
}
```

8秒サイクル。吸って4秒、吐いて4秒。これに合わせて呼吸すると、自然と瞑想に入れる。

## PWA にする

ファイル2つ追加するだけ。

**manifest.json** — アプリ名、アイコン、表示モードを定義：

```json
{
  "name": "瞑想",
  "display": "standalone",
  "background_color": "#1a1a2e",
  "theme_color": "#1a1a2e"
}
```

**sw.js** — アセットをキャッシュしてオフライン対応：

```js
const ASSETS = ['./', './index.html', './style.css', './app.js', './audio.js'];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open('meditation-v1').then(cache => cache.addAll(ASSETS))
  );
});
```

`display: "standalone"` にすることで、ホーム画面から開いたときにブラウザのUIが消え、ネイティブアプリのような見た目になる。

## カレンダーで記録を可視化

瞑想を完了するとその日に印がつく。月ごとに「◯日 瞑想しました」と表示。

データは `localStorage` に `{ "2026-04-07": [{ time: "07:30", duration: 3 }] }` のような形で保存している。サーバー不要。自分だけのデータ。

カレンダーのドット表示はシンプルな CSS pseudo-element：

```css
.calendar-day.meditated::after {
  content: '';
  width: 6px;
  height: 6px;
  background: var(--accent);
  border-radius: 50%;
  position: absolute;
  bottom: 4px;
}
```

瞑想した日にゴールドのドットが並んでいくのは、地味にモチベーションになる。

## こだわったところ

### 音声ファイルゼロ

すべて Web Audio API で生成するので、アプリ全体のサイズが極めて小さい。外部リソースへの依存もない。オフラインでも完全に動く。

### 最小限のUI

画面は3つ（ホーム、瞑想中、カレンダー）。ボタンは最小限。瞑想アプリに複雑なUIは要らない。

### ダークテーマ固定

瞑想は朝や夜にやることが多い。目に優しい紺色（`#1a1a2e`）ベースに、ゴールド（`#e2b96f`）のアクセント。ライトテーマは存在しない。

### 終了時のフェードアウト

瞑想終了8秒前からBGMがゆっくりフェードアウトし、ベル音に移行する。突然ブツッと切れたら台無しなので。

## ファイル構成

```
瞑想/
├── index.html      # 3画面分のHTML
├── style.css       # 全スタイル
├── app.js          # タイマー、カレンダー、画面遷移
├── audio.js        # Web Audio API による音楽生成
├── manifest.json   # PWA マニフェスト
├── sw.js           # Service Worker
├── icon-192.png    # アプリアイコン
└── icon-512.png    # アプリアイコン（大）
```

8ファイル。ビルド不要。これで瞑想アプリが動く。

## 使ってみて

毎朝3分。起きたらスマホでポチッと押して、目を閉じる。シンギングボウルの音が時々聞こえて、ベルが3回鳴ったら終わり。

カレンダーにドットが増えていくのを見ると「今日もやるか」という気持ちになる。機能が少ないからこそ、開いて→押して→瞑想する、の流れに迷いがない。

自分のために自分で作ったアプリは、やっぱり一番しっくりくる。

## まとめ

- 瞑想タイマーは Vanilla JS + PWA で十分作れる
- Web Audio API はオシレータとフィルタの組み合わせだけで、意外とまともな瞑想BGMが作れる
- 音声ファイルゼロ・ビルドツールゼロ・サーバーゼロで完結するのは気持ちいい
- 自分用のツールは最小限が最強
