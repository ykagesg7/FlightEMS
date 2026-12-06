# AGENTS.md — FlightAcademyTsx

> Cursor / Codex / CLI 共有のエージェント前提（要約）。詳細は `.cursor/rules`・`.cursor/skills`・`docs/`・必要時 `DESIGN.md` に委譲。

## 参照の優先順位

1. **UI** → `DESIGN.md`
2. **手順・チェックリスト** → `.cursor/skills/*/SKILL.md`
3. **隔離した専門作業** → `.cursor/agents/*.md`
4. **パス別・条件付き制約** → `.cursor/rules/*.mdc`

## コスト運用（Cursor）

- 日常: **Composer** または **Grok**（Cursor Models 枠で選べる最新版。版番号はここに固定しない）
- 難設計・法規・航空安全の難問のみ frontier（Other Models）を明示切替
- 調査は Ask、編集が固まったら Agent。単純な1ファイル修正はサブエージェント不要

## 実行場所と MCP

分担の正本: [`docs/ops/Work_Allocation.md`](docs/ops/Work_Allocation.md)

| 場所 | 使える MCP・前提 | やること |
|------|------------------|----------|
| **Cloud Agent（Cursor Project）** | Supabase / Vercel / GitHub / Sentry などダッシュボード連携の MCP。秘密は Cloud Agents > Secrets | 実装、PR、SQL、MDX 確定稿。マージはユーザーの明示時のみ |
| **ローカル Cursor（Desktop）** | Global `mcp.json` の Obsidian MCP、GA4 MCP（ローカル SA / ADC） | 土曜 Ingest・日曜 Editorial、Desktop での pull |
| **GrokBot（家老・斥候）** | GitHub（Issue / PR / Checks の読み取りとラベル・Issue 操作）、Slack `#fa-gungi`、Cursor クラウドエージェント起動 | `gungi-task` Issue の起票と進行管理、三振管理、法令・通達の巡回。コード・SQL・マージはしない |

- クラウドから Obsidian の Vault は見えない。クリップや Ideas を捏造せず、ローカル Editorial の結果だけを前提にする。
- **廃止（2026-11-10）**: 旧 GA4 週次 Slack 承認パイプラインは撤去済み。週次 GA4 報告は **My将軍** が担当する。
- MCP の設定手順は [`docs/Cursor_MCP_Setup.md`](docs/Cursor_MCP_Setup.md)。

## プロジェクト概要

PPL/CPL 向け学習コンテンツとフライトプランニングの **React + Vite** アプリ。信頼性（学習・計画データ）と既存パターンとの一貫性を優先。

## 技術スタック（要約）

- Vite 5 + React 18 + TypeScript（strict）+ Tailwind CSS
- react-router-dom / Supabase / Vitest + Playwright
- MDX（`remark-gfm`、`remark-math` + KaTeX）— `src/content/lessons` 等

## よく使うコマンド

```bash
npm run dev          # Vite 開発サーバー
npm run build        # 本番ビルド（prebuild で public docs 同期）
npm run lint         # ESLint
npm run test         # Vitest（ウォッチ）
npm run test:run     # Vitest 単発
npm run test:e2e     # Playwright
npm run test:golden  # ゴールデン（gungi/golden-tests）
npm run type-check   # tsc -b
```

## ディレクトリ

| パス | 役割 |
|------|------|
| `src/` | アプリ本体・MDX |
| `api/` | Vercel Serverless |
| `public/` | 静的配信（`public/docs` は同期のみ・手編集しない） |
| `docs/` | 仕様・運用の正本 |
| `scripts/` | SQL・取込・同期スクリプト |
| `e2e/` | Playwright |
| `vite/` | Vite プラグイン |

詳細: [`docs/FOLDER_STRUCTURE.md`](docs/FOLDER_STRUCTURE.md)、[`docs/Component_Structure_Guide.md`](docs/Component_Structure_Guide.md)

## 不変制約（要約）

常時ルール: [`.cursor/rules/core-project.mdc`](.cursor/rules/core-project.mdc)  
（日本語応答、版変更・UI 無断変更禁止、秘密情報は `.env.local`、`any` 多用禁止）

## 再発防止ルール表

| ルール | 強制する仕組み |
|--------|----------------|
| MDX の `**太字**` は「」『』（）の隣でもそのまま書く（`<strong>` への手置換は不要） | `vite/mdxPipeline.ts`（`remark-cjk-friendly`）＋ `vite/mdxPipeline.test.ts` |
| 日時・時刻の表示は `timeZone` を必ず指定する（端末のタイムゾーンに任せない） | ESLint `no-restricted-syntax`（`eslint.config.js`）。エラーメッセージが `JST_TIME_ZONE` / `formatJstWallClockTime()`（`src/utils/flightTime.ts`）を案内する |
| planning の地形余裕の「赤」は差（計画高度 − 地形）がマイナスの区間だけ。しきい値ボタンは断面図の目安線専用 | 型：`splitRouteTerrainProfileByNegativeClearance(profile)` だけが赤を判定し、しきい値の引数がない（渡すと tsc エラー）＋ `src/__tests__/planning/routeClearanceSegments.test.ts` |
| 取り下げ記事（`WITHDRAWN_ARTICLE_IDS`）には、記事名でも slug でも事前生成 HTML（`dist/articles/*`）を作らない | `src/__tests__/vite/prerenderArticlesPlugin.test.ts`（本物の `prerenderArticlesPlugin` を一時フォルダで動かして出力を確かめる） |

## ワークフロー

1. 大きな仕様/UI/DB/機能変更 → Skill [`docs-sync`](.cursor/skills/docs-sync/SKILL.md)
2. レッスン MDX → [`.cursor/rules/mdx-article-guide.mdc`](.cursor/rules/mdx-article-guide.mdc)（必要なら agent `mdx-content`）。精緻化時の **脱AI臭診断のみ** → Skill [`mdx-ai-smell-inspect`](.cursor/skills/mdx-ai-smell-inspect/SKILL.md)（upstream [`tools/natural-japanese`](tools/natural-japanese)；全文リライト禁止）
3. `learning_contents` 登録 → Skill [`learning-contents-registration`](.cursor/skills/learning-contents-registration/SKILL.md)
4. コミットメッセージ → Skill [`git-commit-en`](.cursor/skills/git-commit-en/SKILL.md)（英語・Conventional Commits）
4.5. `gungi-task` Issue からの作業 → Issue の受入条件と `.cursor/rules/aviation.mdc` に従い Draft PR（本文に `Closes #N`）。`gungi/golden-tests/` の期待値は変更しない（`golden-change-approved` はユーザーのみ）。仕様 [`gungi/SPEC.md`](gungi/SPEC.md)
5. 週末クリップ整理／週次発信弧 → Skill [`weekend-ingest`](.cursor/skills/weekend-ingest/SKILL.md) / [`weekend-editorial`](.cursor/skills/weekend-editorial/SKILL.md)（正本 [`docs/ops/Weekend_Content_Pipeline.md`](docs/ops/Weekend_Content_Pipeline.md)）。**Skill＝手順、Context＝その週の材料**。公式 Obsidian スキルの丸設置はしない（うちのルールはフォルダ契約）
6. 週次記事メール文案 → Skill [`weekly-article-digest`](.cursor/skills/weekly-article-digest/SKILL.md)（送信は明示時のみ）
7. 記事ドリップ公開確認 → Skill [`article-publish-check`](.cursor/skills/article-publish-check/SKILL.md)
8. **廃止（2026-11-10）**: 火曜の旧 GA4+Slack 週次テレメトリ CI は撤去。履歴とボードは [`docs/ops/Weekly_Telemetry_Review.md`](docs/ops/Weekly_Telemetry_Review.md)。新運用の週次 GA4 は **My将軍**。

## サブエージェント / Skills

| 用途 | 使うもの |
|------|----------|
| 構造化・深掘り（必要時） | Rule `deep-analysis`（Agent Decide）+ agent `deep-analysis` |
| MDX ペルソナ執筆 | agent `mdx-content` |
| MDX 脱AI臭の検査（診断のみ） | Skill `mdx-ai-smell-inspect` |
| フライトプラン手順レビュー | Skill `flight-plan-review` |
| 航空安全の隔離監査 | agent `aviation-safety-review` |
| 完了検証（テスト・抜け漏れ） | agent `verifier` |
| 土曜 Ingest / 日曜 Editorial | `weekend-ingest` / `weekend-editorial` |
| 週次 digest 文案 / 公開確認 | `weekly-article-digest` / `article-publish-check` |

組み込み Explore / Bash / Browser は設定不要（ノイズ隔離用）。

危険なシェル（`main`/`master` への force-push 等）は [`.cursor/hooks.json`](.cursor/hooks.json) で拒否。

## 関連ドキュメント

- [DESIGN.md](DESIGN.md)
- [docs/README.md](docs/README.md)
- [docs/Product_North_Star_and_GTM.md](docs/Product_North_Star_and_GTM.md)（§0 が現行の段階）
- [docs/01_Current_Status_and_Roadmap.md](docs/01_Current_Status_and_Roadmap.md)
- [docs/ops/Work_Allocation.md](docs/ops/Work_Allocation.md)
- [docs/Cursor_MCP_Setup.md](docs/Cursor_MCP_Setup.md)
