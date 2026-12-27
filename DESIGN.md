---
name: FlightAcademy
version: 1.1.0
colors:
  bg: "#0B1220"
  panel: "#132033"
  text_primary: "#E6EEF8"
  text_muted: "#94A6BD"
  brand_primary: "#7DAAF7"
  brand_primary_dark: "#5C86CC"
  brand_primary_light: "#9BC4FF"
  brand_secondary: "#0B1220"
  brand_surface: "#132033"
  semantic_border: "#1B2B45"
  hud_warning: "#ffaa00"
  hud_danger: "#ff2244"
  hud_green: "#39FF14"
typography:
  h1: "1.875rem / 2.25rem line (sm: 1.875→3xl scale in MDX)"
  h2: "1.25rem / tight, sm 1.5rem"
  h3: "1.125rem / tight, sm 1.25rem"
  body: "1rem / 1.65 (記事), 1rem / 1.5 (UI)"
  caption: "0.75rem–0.875rem / snug, muted color"
  mono: "Courier New, Consolas, JetBrains Mono — coordinates, HUD readouts, spec tables"
spacing:
  scale_px: [4, 8, 12, 16, 24, 32, 48]
  unit: "4px base — use Tailwind 1=4px (p-1, gap-2, …)"
  article_max_width: "42.5rem"
rounded:
  sm: "0.25rem"
  md: "0.5rem"
  lg: "0.75rem–1rem (cards)"
  full: "9999px (pills, avatars)"
---

## Overview

**Flight Academy** はダーク専用 UI（`.dark` クラス切替なし）。実装は **Apple HIG** の階層・タップ領域・VoiceOver ラベルを意識し、余白は **4px 間隔スケール**（4 / 8 / 12 / 16 / 24 / 32 / 48px）に揃える。

**ゲスト面**（`/`、未ログイン記事）と**アプリ内**（ログイン後の学習・計画）でトーンを分ける（[「ゲスト面とアプリ内」](#ゲスト面とアプリ内)）。記事本文は `MDXContent` の **`prose-invert`** と幅 `42.5rem` で読みやすさを優先する。

Tailwind は [`tailwind.config.js`](tailwind.config.js) の `brand.*` / `hud.*` / `semantic.*` と [`src/index.css`](src/index.css) の CSS 変数を正とする。**`dark:` プレフィックスは使わない**（効かないため）。触るときはダーク向け色を直接指定する。

## Colors

| 役割 | Token / 変数 | 用途 |
|------|----------------|------|
| 背景 | `--bg` `#0B1220` | ページ下地 |
| パネル | `--panel` `#132033` | カード・記事ラッパー |
| 本文 | `--text-primary` `#E6EEF8` | 見出し以外の主テキスト |
| 補助 | `--text-muted` `#94A6BD` | キャプション・プレースホルダ・副情報 |
| リンク・主アクセント | `brand-primary` `#7DAAF7` | CTA 枠、リンク、強調（ゲスト面の主色） |
| 主アクション濃色 | `brand-primary-dark` `#5C86CC` | hover・押下の補助 |
| 罫線 | `--semantic-border` `#1B2B45` | 区切り・表枠 |
| 警告 | `hud-warning` | 非破壊的アラート・blockquote 警告系 |
| 危険 | `hud-danger` | 破壊的操作・重大エラー |
| 達成（アプリ内のみ） | `hud.green` | XP・完了など Cockpit 表現 |

**コントラスト**: 本文・補助文字・リンク・状態色はいずれも背景に対し **WCAG 2.1 AA の 4.5:1 以上**を満たす。補助文字に `text-gray-500` 等の固定グレーを暗背景に置かない（`text-[var(--text-muted)]` を使う）。

**命名・hex**: 新規コードで `whiskyPapa-*` / `military-*` およびトークンで代替できる生 hex は禁止。既存は触るときに `brand-*` / `hud-*` / `semantic-*` / CSS 変数へ置換する。

## Typography

| 要素 | 方針 |
|------|------|
| Display / マーケ見出し | `font-display` |
| UI 本文 | `font-body` |
| 数値・座標・スペック | `font-mono` / `font-hud` |
| MDX 記事 h1–h3 | `MDXContent` テーマ（`brand-primary` 見出し、本文 `#E6EEF8`） |
| 記事幅 | 内側 `max-w-[42.5rem]`（`article_max_width` と同期） |

MDX の細部は [`docs/Component_Structure_Guide.md`](docs/Component_Structure_Guide.md)（`prose-invert`、コードブロック、monetization `not-prose`）。

## Layout

- 記事本文カラム: **`max-w-[42.5rem]`** + `min-w-0`（flex 子で縮むように）。
- 横長ブロック（表・コード）: 親に `overflow-x-auto`。
- ブレークポイント: Tailwind 既定（`md`, `lg`, …）。

## Elevation & Depth

ダーク版は**引き算**を基本とする（図解・カード共通）。

- 背景 `#0B1220`、本文 `#E6EEF8`、補助 `#94A6BD`。
- 細い罫線（`--semantic-border`）。アクセントは **`brand-primary` 1 色**に抑える。
- 余計な枠・影・グラデーションを足さない（既存の強いグローはゲスト面では撤去）。
- 表はネイティブ HTML / Markdown のまま画像化しない。
- Mermaid はダークテーマ既定（`DiagramComponent` 方針に従う）。

## Shapes

| Token | 用途 |
|-------|------|
| `rounded-sm` | チップ・小ボタン |
| `rounded-md` | 入力・標準ボタン |
| `rounded-lg` / `xl` | カード・パネル |
| `rounded-full` | アバター・ピル |

## Motion

- 既存の Framer Motion パターンを踏襲。装飾目的の過剰アニメーションは避ける。
- `prefers-reduced-motion` には既存フック・CSS を尊重する。

## Voice

- 対象: 社会人訓練生・航空学生、PPL/CPL 志望者。
- 法規は学習テーマとして名指し可。法的結論は書かない。HUD 語彙を実運用手順のように見せない。
- 価格表記・プラン名は書かない。
- ユーザー向け文字列に `§` を使わない。

## Components

- 新規プリミティブより **`src/components/ui/*`** を再利用。
- MDX: `src/components/mdx/` の共有コンポーネントを使う。レッスンに生 `<img>` を増やさない。
- **Blockquote（記事）**: 先頭語でスタイル分岐（試験問題 → `brand-primary` 罫＋パネル、警告 → `hud-warning`、その他 → ニュートラル罫）。MDX 原稿は変えず `MDXContent` 側で描画。
- **表（5 列以上）**: 必要時のみ横スクロール。列は読める最小幅・`tabular-nums` で潰れないようにする。
- **アクセシビリティ**: 色だけに頼らない。スキップリンク等のフォーカスはコントラスト 4.5:1 以上（例: プライマリ背景上は `text-[var(--bg)]`）。

## ゲスト面とアプリ内

| 面 | 対象 | トーン |
|----|------|--------|
| ゲスト面 | `/`, `/about`, 未ログイン `/articles`, 記事ヘッダークローム | 紺（`--bg` / `--panel`）、落ち着いた青（`brand-primary`）。**HUD ネオン（`#39FF14` 等）は使わない** |
| アプリ内 | ダッシュボード、計画、ログイン後クローム | Cockpit / HUD 美学（ネオンアクセント可） |

記事本文幅・`prose-invert`、Profile Hub の規定は維持する。

## CTA の順

ゲスト面 CTA（主 → 副 → 第三）。価格表記なし。

| 順位 | ラベル例 | スタイル |
|------|----------|----------|
| Primary | 登録 | 白地ボタン、文字 `brand.secondary` |
| Secondary | 記事を読む | アウトライン、`brand.primary` |
| Tertiary | ログイン | テキストリンク `brand.primary` |

**使わない文言**: ミッション開始、スクランブル。

## OG・SNS

- OG・シリーズカードはゲスト面トーン（紺・落ち着いた青）。**HUD ネオン禁止**。Impact / Arial Black 系レタリング禁止。
- 画像上の文字は少なく。
- `topgun_*` アセット名、「ミッション開始」「スクランブル」禁止。
- main の習慣ヒーロー画像は現状維持。本規定は**新規** OG・シリーズカードに適用。

## 信頼

- 記事と学習コンテンツを提供するプロダクトであることを明示するトーン。
- HUD 語彙を運用マニュアル風にしない。

## Profile Hub (`/profile`)

- **Mobile (`< md`)**: iOS Settings 風リスト → `?tab=` で詳細。戻る: `ProfileHubBackLink`。
- **Desktop (`md+`)**: 左 `ProfileHubSidebar` 固定 + コンテンツ。
- **Completion**: `ProfileCompletionStrip`（モバイルヘッダー・サイドバー内）。
- **Danger zone**: `border-red-500/40`、確認フレーズ必須。
- **Unsaved**: モバイル `ProfileStickySaveBar`（明示保存フォームのみ）。
- **Admin**: Profile に載せずヘッダー ADMIN + `/admin`。

## Japanese content

- レッスン voice: [`.cursor/rules/mdx-article-guide.mdc`](.cursor/rules/mdx-article-guide.mdc)。
- CJK 太字・MDX パイプライン規則は既存テストに従う。

## Do's and Don'ts

**Do**

- 4px スケールの余白・4.5:1 コントラスト・トークン利用を徹底する。
- ゲスト面は紺＋`brand-primary` に統一する。
- MDX の `<Highlight>` は**1 記事あたり目安 1〜3 箇所**（強調の過多を避ける）。既存 MDX の一括変更はしない。

**Don't**

- `dark:` Tailwind クラスを追加しない。
- ゲスト面に `#39FF14` ネオン・強グローを出さない。
- 新規に `whiskyPapa-*` / 生 hex を増やさない。
- 図解を不用意に画像化したり、表を画像に置き換えたりしない。
- UI/UX の大幅変更を `DESIGN.md` 未確認で行わない（ルール `ui-design.mdc`）。