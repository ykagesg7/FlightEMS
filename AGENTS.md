# AGENTS.md — FlightEMS

Antigravity と Cursor の共通の開発ルール。承認者はリポジトリのオーナー（以下、上様）。

## 最初に読むファイル

- 作業前に [core-project.mdc](.cursor/rules/core-project.mdc) を読む。Antigravity でも、該当する [.cursor/rules/](.cursor/rules/) と [.cursor/skills/](.cursor/skills/) の手順を自分で開いて従う。
- 記事：[mdx-article-guide.mdc](.cursor/rules/mdx-article-guide.mdc)、[05_Content_Pipeline.md](docs/05_Content_Pipeline.md)、[supabase-article-registration.mdc](.cursor/rules/supabase-article-registration.mdc)
- 航空計算：[aviation.mdc](.cursor/rules/aviation.mdc)。UI：[ui-design.mdc](.cursor/rules/ui-design.mdc)。画像・生成物：[generated-and-binary-assets.mdc](.cursor/rules/generated-and-binary-assets.mdc)。コミット：[git-conventions.mdc](.cursor/rules/git-conventions.mdc)。文書の更新：[docs-sync.mdc](.cursor/rules/docs-sync.mdc)
- 環境構築と構成：[README.md](README.md)、[docs/README.md](docs/README.md)、[docs/FOLDER_STRUCTURE.md](docs/FOLDER_STRUCTURE.md)。実行場所の分担：[docs/ops/Work_Allocation.md](docs/ops/Work_Allocation.md)。変更を避ける既存機能：[docs/Closed_Sprints.md](docs/Closed_Sprints.md)
- 参照先が承認・本番操作について本書と食い違う場合は、本書の厳しい方に従う。その他の食い違いは止めて確認する。

## 承認と Git

- `main` へ直接 push しない。記事もコードも作業ブランチで変更し、必ず PR を通す。
- 上様の明示的な承認なしに PR をマージしない。実装担当のエージェントは PR 作成までとし、承認された head と異なる状態ではマージしない。`--admin` で保護を回避しない。
- 承認なしに本番 Supabase へ書き込まない。SQL、マイグレーション、関数デプロイ、DB・Storage への書き込み、本番 cron の手動実行が対象。登録手順のスキルやスクリプトを使う場合も同じ。
- 検証はローカルまたは Preview で行い、接続先が本番なら読み取りだけにする。本番へ手動デプロイしない。メールなどの外部送信、データの削除・上書き、有料サービスの利用は上様の承認後に行う。
- `vercel.json`、`gungi/golden-tests/`、`src/data/aircraftPresets.ts` は上様の承認なしに変更しない。`golden-change-approved` ラベルをエージェントが付けない。

## 秘密情報と報告

- キー、トークン、パスワード、認証情報の JSON、Webhook URL の値を、チャット、ログ、ファイル、コミット、PR に書かない。必要なときは環境変数名や置き場所の名前だけを書く。
- 数値を作らない。分からないものは「不明」と書く。実行していない確認や測っていない結果を、確認済み・成功として報告しない。

## PR 本文への追記

- 既存テストを削除・skip した、または期待値を変えた場合は、その対象と理由を書く。
- 認証、権限、RLS、Storage の公開設定、本番 SQL に触れる場合は、実装とは別に確認した「誰が何を読めるか」を書く。
- 本番 SQL やデータ移行の案には、実行前の件数、実行後の期待件数、件数が合わないときの取り消し・切り戻し方法を添える。
- 依存パッケージを追加・更新する場合は、Dependabot アラートの増減を書く。
- 画面遷移や Provider を変えた場合は、Preview で該当ページが開くことを確かめてから報告する。

## 記事の公開日と画像

- 日付は JST の `YYYY-MM-DD`。MDX の `meta.publishedAt` と [`api/_lib/articlePublishSchedule.ts`](api/_lib/articlePublishSchedule.ts) の `publishDate` を一致させる。配信表の `id` は MDX のファイル名（拡張子なし）、`slug` は `/articles/{slug}`。
- `announceDate` はメールでの案内日。省略時は `publishDate`。再掲などで案内日だけを変えるときは、公開日を変えない。
- `syncPublish` が省略または `true` の行は、日次 cron が `publishDate` 到来後に DB の `is_published` を `true`、到来前なら `false` にする。`false` の行は cron が DB を変更しないため、新規記事の DB 登録・公開を SQL 案として分けて用意する。
- 画像の追加など公開日と関係のない変更では、公開日と配信表を変えない。配信の運用は [05_Content_Pipeline.md](docs/05_Content_Pipeline.md) と [article-publish-check](.cursor/skills/article-publish-check/SKILL.md) に従う。
- `npm run build` は MDX の slug と `publishedAt` などから [`api/_generated/sitemapArticleManifest.json`](api/_generated/sitemapArticleManifest.json) を再生成する。手で編集せず、記事の追加・slug・公開日の変更後はビルドし、生成された差分を同じ PR に含める。配信表の `announceDate` は sitemap に影響しない。
- 新しいヒーロー画像は 1200×630 の JPEG、文字なしとし、`public/images/ContentImages/{slug}.jpg` に置く。`{slug}` は MDX の `meta.slug` から先頭の `/articles/` を除いたもの。
- `meta.heroImage` には `https://flight-lms.vercel.app/images/ContentImages/{slug}.jpg` を指定する。現状、この指定は OGP などに使われ、記事本文には表示されない。既存画像を無断で上書きしない。

## 実装時に維持する制約

- 日時の表示には `timeZone` を指定する（[`src/utils/flightTime.ts`](src/utils/flightTime.ts)）。
- planning の地形余裕で赤にするのは、計画高度と地形の差が負の区間だけ（[`routeClearanceSegments.test.ts`](src/__tests__/planning/routeClearanceSegments.test.ts)）。
- 取り下げ記事の事前生成 HTML は作らない（[`prerenderArticlesPlugin.test.ts`](src/__tests__/vite/prerenderArticlesPlugin.test.ts)）。

## 確認コマンド

CI の定義は [.github/workflows/mekiki-ci.yml](.github/workflows/mekiki-ci.yml)、スクリプトは [package.json](package.json)。依存関係は CI と同じ `npm ci` で入れる。

- `inspect` の主な確認：`npm run type-check`、`npm run lint`、`npm run test:run`、`npm run test:golden`、`npm run build`
- ビルド後：`npm run check:spiral-dev-bundle`、`npm run check:site-origin`。Cesium に関わる変更は `npm run check:cesium-cdn`
- 記事・配信表の変更は、単体テストに含まれる `src/__tests__/api/articlePublishSchedule.test.ts` で日付の一致を確認する。
- `npm run test:run` は `src/utils/__golden__/` を除外する。ゴールデンテストは別に実行する。
- `golden-guard` は PR 上の CI ジョブで、`gungi/golden-tests/` の変更と承認ラベルを調べる。
- E2E は `npm run test:e2e`。CI では PR への `run-e2e` ラベルまたは手動実行で動き、失敗しても CI 全体を止めないため、結果を個別に確認する。