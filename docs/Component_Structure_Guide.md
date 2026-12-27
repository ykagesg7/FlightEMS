# コンポーネント構造ガイド

## 📖 このドキュメントを読むべき人

- ✅ **AIアシスタント**: コンポーネントの配置や新規コンポーネント追加時に参照
- ✅ **フロントエンド開発者**: コンポーネント構造を理解したい場合
- ✅ **コードレビュアー**: コンポーネント配置の妥当性を確認したい場合

**推奨読み順**: [docs/README.md](README.md) → ルート [**AGENTS.md**](../AGENTS.md) → このドキュメント。UI トークンは [**DESIGN.md**](../DESIGN.md) を参照。

---

## 📋 概要

このドキュメントは、FlightAcademyTsxプロジェクトのコンポーネント構造と配置方針について説明します。

**最終更新**: 2026年6月3日（チャンクリカバリ utils・Quiz Hub URL ガード・GA4 イベント）
**バージョン**: Component Structure Guide v1.8

---

## 🏗️ コンポーネント配置方針（共通 vs ページ固有）

### 基本原則

- **共通コンポーネント**: `src/components`に配置（複数ページで使用されるコンポーネント）
- **ページ固有コンポーネント**: 各ページディレクトリの`components/`サブディレクトリに配置

### 配置判断基準

#### 共通コンポーネント（`src/components`に配置）

以下の条件を満たすコンポーネントは`src/components`に配置します：

1. **デザインシステムコンポーネント** (`ui/`)
   - Button, Card, Typography, Tabs など
   - プロジェクト全体で統一されたUI要素

2. **マーケティング共通コンポーネント** (`marketing/`)
   - RankBadge, MissionCard, ComingSoonBadge など
   - 複数のマーケティングページで使用

3. **MDX関連共通コンポーネント** (`mdx/`)
   - MDXLoader, MDXContent, CodeBlock など
   - 記事システム全体で使用

4. **共通ユーティリティコンポーネント** (`common/`)
   - ProgressRing など
   - 複数ページで使用される汎用コンポーネント

#### ページ固有コンポーネント（各ページディレクトリに配置）

以下の条件を満たすコンポーネントは各ページディレクトリに配置します：

1. **単一ページでのみ使用されるコンポーネント**
   - 例: `src/pages/articles/components/ArticleCard.tsx`
   - 例: `src/pages/mission/components/MissionRankSection.tsx`

2. **ページの機能に密接に関連するコンポーネント**
   - 例: `src/pages/planning/components/flight/PlanningTab.tsx`
   - 例: `src/pages/test/components/QuizComponent.tsx`

3. **ページ固有のサブディレクトリ構造**
   - 例: `src/pages/articles/components/learning/` (ArticlesPageで使用)
   - 例: `src/pages/articles/components/seo/` (ArticleDetailPageで使用)

---

## 📁 ディレクトリ構造

### 共通コンポーネント構造

```
src/components/
├── ui/                             # デザインシステムコンポーネント
│   ├── Button.tsx
│   ├── Card.tsx
│   ├── Typography.tsx
│   ├── Tabs.tsx
│   ├── DropdownMenu.tsx            # @radix-ui/react-dropdown-menu（計画ツールバー「ファイル」等）
│   ├── LoadingSpinner.tsx
│   ├── EnhancedErrorBoundary.tsx   # チャンク読込失敗時は再読み込み案内（chunkLoadRecovery 連携）
│   ├── AvatarMenu.tsx
│   ├── NavLink.tsx
│   ├── ProgressIndicator.tsx
│   ├── VirtualizedList.tsx
│   ├── HUDDashboard.tsx
│   ├── DmsInput.tsx
│   └── index.ts
├── marketing/                      # マーケティング共通コンポーネント
│   ├── RankBadge.tsx
│   ├── MissionCard.tsx
│   ├── ComingSoonBadge.tsx
│   └── UserMenu.tsx
├── mdx/                            # MDX関連共通コンポーネント
│   ├── MDXLoader.tsx
│   ├── MDXContent.tsx
│   ├── CodeBlock.tsx
│   ├── CalloutBox.tsx
│   ├── CalloutComponents.tsx
│   ├── DiagramComponent.tsx
│   ├── Highlight.tsx
│   ├── ImageComponent.tsx
│   ├── ImageWithOptimization.tsx
│   ├── LearningTabMDX.tsx
│   ├── QuizComponent.tsx
│   └── index.ts
├── common/                         # 共通ユーティリティコンポーネント
│   └── ProgressRing.tsx
├── profile/                        # プロフィール完成度 nudge（Dashboard / Mission）
│   └── ProfileCompletionNudge.tsx
├── learning/
│   └── LeaderboardOptInCta.tsx
└── ScrollManager.tsx               # ルートレベル共通コンポーネント
```

#### MDX 記事本文（`MDXContent.tsx` / `CalloutComponents.tsx`）

- **`MDXContentWithTheme`**: 記事本文を **`prose prose-invert`** で包み、ダークテーマと Typography の `code` スタイルを整合。ラッパーと内側 **`max-w-[42.5rem]`** に **`min-w-0 w-full`**、横長ブロックは **`overflow-x-auto`**。
- **`MDXContent`（外枠）**: 目次横並び時の記事列は **`min-w-0 w-full flex-1`** で flex 子の幅潰れを防ぐ。
- **`Callout`**: 内部の `prose` に **`prose-invert`** を付与。
- **GFM Markdown（表など）**: Vite の `@mdx-js/rollup` に **`remark-gfm`** を適用済み（`vite.config.ts`）。レッスン MDX では **GitHub Flavored Markdown の表記法**（`|` テーブル、取り消し線等）が使える。体裁は **`MDXContentWithTheme`** の `table` / `th` / `td` / `tr` と整合。
- **レッスン MDX のアフィリエイト用 raw `div`**: ルートに **`not-prose`**、レイアウトは **CSS Grid**（`src/content/lessons/*.mdx` の Monetization Spot）。新規追加時は本節と [05_Content_Pipeline.md](05_Content_Pipeline.md) §4 を参照。

### レイアウトとルート付近フック

- **`src/layouts/MarketingLayout.tsx`**: 共通ヘッダー・フッター。`NavLink` で現在ルート強調、主ナビは **ARTICLES**（`/articles`）／**QUIZ**（`/test`）等。ロゴは `F2favicon.png` をパネル色＋リングで囲み、タイポで「Flight Academy」「Learn Smart.」を表示。モバイル展開パネルは **`useMobileNavFocusTrap`**（Tab 循環・Escape・フォーカス復帰）。
- **`src/hooks/useMobileNavFocusTrap.ts`**: 上記モバイルメニュー専用（新規 npm 依存なし）。

### ページ固有コンポーネント構造

```
src/pages/
├── articles/
│   ├── ArticlesPage.tsx
│   ├── ArticleDetailPage.tsx
│   └── components/
│       ├── ArticleDashboard.tsx
│       ├── articleHubFilters.ts      # タブ・検索・フィルタロジック
│       ├── ArticleHubToolbar.tsx
│       ├── ArticleFilterDrawer.tsx
│       ├── ArticleActiveFilterChips.tsx
│       ├── ContinueReadingHero.tsx
│       ├── SeriesNextChapterCta.tsx
│       ├── ArticleCard.tsx
│       ├── ArticleHeader.tsx
│       ├── ArticleSearch.tsx
│       ├── ArticleSortControls.tsx
│       ├── ArticleStatsBar.tsx
│       ├── ArticleSection.tsx
│       ├── CommentSection.tsx
│       ├── CommentForm.tsx
│       ├── CommentItem.tsx
│       ├── CommentsModal.tsx
│       ├── EnhancedArticleCard.tsx
│       ├── NextComprehensionCTA.tsx
│       ├── KeyboardShortcuts.tsx
│       ├── MultimodalSearch.tsx
│       ├── OptimizedSearchResults.tsx
│       ├── PrevNextNav.tsx
│       ├── ProgressSidebar.tsx
│       ├── ProgressSummaryHeader.tsx
│       ├── ReadingProgressBar.tsx
│       ├── ReadingTimeEstimate.tsx
│       ├── RelatedArticles.tsx
│       ├── RelatedTestsBlock.tsx   # learning_test_mapping → /test 導線
│       ├── ScrollToButtons.tsx
│       ├── TableOfContents.tsx
│       ├── AISearchEngine.tsx
│       ├── usePrevNext.ts
│       ├── learning/               # ArticlesPageで使用
│       │   ├── AdaptiveLearningDashboard.tsx
│       │   ├── BasicLearningDashboard.tsx
│       │   ├── EnhancedRelatedTestButton.tsx
│       │   ├── EnhancedReviewContentLink.tsx
│       │   ├── LearningAnalyticsDashboard.tsx
│       │   ├── LearningContentInteraction.tsx
│       │   ├── LearningTestIntegrationDashboard.tsx
│       │   ├── RelatedTestButton.tsx
│       │   └── ReviewContentLink.tsx
│       └── seo/                    # ArticleDetailPageで使用
│           ├── ArticleJsonLd.tsx
│           └── ArticleMetaTags.tsx
├── dashboard/
│   ├── HomePage.tsx
│   └── components/
│       ├── LearningJourneyCard.tsx   # get_learning_journey 現在地
│       ├── CohortMissionSection.tsx  # 個人ミッション + 編隊ゲージ（未登録は CTA）
│       ├── FormationQuestCard.tsx    # 協力型編隊クエスト共有ゲージ（単体利用可）
│       ├── CohortCard.tsx            # コホート受験予定カード（単体利用可）
│       ├── DailyTasks.tsx
│       ├── LearningHeatmap.tsx
│       ├── SubjectAccuracyChart.tsx
│       ├── SubjectRadarChart.tsx     # SubjectAccuracyChart の互換 export
│       ├── LearningBenchmarkCard.tsx # /mission で使用
│       ├── PublicLeaderboardSection.tsx # /mission で使用
│       └── AnnouncementCard.tsx
│   # 補助: src/utils/dashboard.ts, src/utils/heatmapData.ts,
│   #        src/utils/runMasteryLoopAfterSession.ts（クイズ完了後 SRS/弱点/遅延XP）
│   #        src/utils/taskGenerator.ts（DailyTasks: weak_areas 優先）
├── planning/
│   ├── PlanningMapPage.tsx
│   ├── createInitialFlightPlan.ts
│   ├── flightPlanDraft.ts          # localStorage 下書き（PlanDocumentV1）、persist は成功時 boolean
│   ├── nav/                        # 航法計算の正本（React 非依存）
│   │   ├── computeNavLog.ts
│   │   ├── computeVerticalProfile.ts
│   │   ├── navPoints.ts
│   │   └── useRouteWinds.ts
│   ├── utils/
│   │   ├── buildWaypointFromNavaid.ts
│   │   └── magneticOffsetValidation.ts
│   # 補助: src/utils/openskyTraffic.ts、src/services/openskyTraffic.ts、api/opensky-states.ts（Vercel プロキシ）、api/_lib/openskyStatesCore.ts・api/_lib/openskyOAuthToken.ts（本番バンドル本体。lib/ は re-export）、vite/devOpenskyApiPlugin.ts；api/weather.ts、api/lib/weatherApiCore.ts・api/lib/aviationWeatherApiCore.ts（本番バンドル本体。lib/ は re-export）、vite/devWeatherApiPlugin.ts（npm run dev 時の /api/weather・/api/aviation-weather・/api/swim-notam-search）；api/swim-notam-search.ts、api/lib/swimNotamCore.ts、api/lib/swimNotamHttpShared.ts、api/lib/swimNotamGeometry.ts；src/services/swimNotam.ts；src/services/weather.ts、src/services/aviationWeather.ts；src/utils/rainViewerRadar.ts、api/weather.ts（RainViewer は `?action=rainviewer`）；src/services/openMeteo.ts、src/utils/windComponents.ts、src/utils/routeOpenMeteoWind.ts、src/utils/windTriangle.ts、src/utils/japanMagneticVariation.ts、src/utils/windGridOpenMeteo.ts、src/utils/windBarbHtml.ts、src/utils/pressureAltitudeIsa.ts；scripts/transparent_public_png.py（F2favicon / airplane 等の透過）
│   └── components/
│       ├── flight/
│       │   ├── AirportSelect.tsx
│       │   ├── ExamTab.tsx
│       │   ├── AircraftPerformancePanel.tsx  # 上昇・降下・巡航の計画単位上書き
│       │   ├── FlightParameters.tsx     # variant: setup | route | full
│       │   ├── FlightSummary.tsx        # NavLog 表示専用
│       │   ├── NavaidSelector.tsx      # WaypointAddPanel 集約後は未接続可
│       │   ├── PlanPrintView.tsx
│       │   ├── PlanningCard.tsx         # 4 カードの共通 details ラッパ
│       │   ├── PlanningTab.tsx
│       │   ├── RoutePlanning.tsx
│       │   ├── WaypointAddPanel.tsx    # NAVAID / WP / 座標の単一パネル
│       │   ├── WaypointForm.tsx
│       │   ├── WaypointList.tsx
│       │   └── WaypointSelector.tsx    # 同上
│       └── map/
│           ├── MapTab.tsx
│           ├── MapTabContent.tsx
│           ├── MapToolbar.tsx              # レイヤーチップ・レイヤーボタン（操作のみ）
│           ├── MapMapOverlays.tsx          # 空域スナップシートのオーケストレータ
│           ├── MapCursorFooter.tsx         # 地図下 DMS 1行 + 固定/解除 + 詳細トグル
│           ├── MapCenterCrosshair.tsx      # タッチ端末の中央照準オーバーレイ
│           ├── MapCursorDetailSheet.tsx    # DD・選択 NAVAID 磁方位/距離（地図上オーバーレイ）
│           ├── cursorNavaidUtils.ts        # 最寄り/距離計算・NAVAID 検索フィルタ
│           ├── navaidRadialGridUtils.ts    # ラジアル／DME 網の幾何（磁方位・海里）
│           ├── NavaidRadialGridPanel.tsx   # レイヤーパネル内の基準 NAVAID 選択
│           ├── mapPinInteraction.ts        # 地図背景クリックでピン可能かの判定
│           ├── MapAirspaceSheet.tsx        # 空域 peek/half/full スナップシート
│           ├── AirspaceSheetBody.tsx       # 空域シート本文（アコーディオン）
│           ├── snapSheetUtils.ts           # スナップ高さ・最近傍 snap 純関数
│           ├── mapSelectionPanUtils.ts     # panBy 量計算
│           ├── AirspaceDetailRows.tsx      # ACC/RAPCON 詳細行
│           ├── airspaceDisplayUtils.ts     # 空域表示フォーマット（peek サマリー含む）
│           ├── MapLayersPanel.tsx          # 右ドロワー / モバイルボトムシート
│           ├── MapLayersPanelSection.tsx
│           ├── MapLayersCollapsibleBlock.tsx
│           ├── mapLayerCatalog.ts
│           ├── mapLayerPresets.ts
│           ├── planningMapLayerPreferences.ts
│           ├── planningMapLayerControllerContext.tsx
│           ├── FlightPlanRouteLayer.tsx
│           ├── planningMapTypes.ts
│           ├── WindGridLegendPanel.tsx    # 上層風要約（FL・代表風・UTC/JST）レイヤーパネル内
│           ├── windGridOverlayContext.tsx # 凡例用オーバーレイ状態（MapTab へ）
│           ├── hooks/
│           │   ├── usePlanningMapLayerController.ts
│           │   ├── useCloseLayersOnMapClick.ts
│           │   ├── useMapLayersOpenMapLock.ts
│           │   ├── useCursorSelectedNavaid.ts
│           │   ├── liveTrafficLayerState.ts # OpenSky merge/prune/stale 純関数
│           │   ├── useLiveTrafficLayer.ts   # OpenSky 航空機（3分 poll・Stale 保持・ポップアップ追跡再 open）
│           │   ├── useRainViewerRadarLayer.ts  # RainViewer 降水レーダータイル（マニフェスト取得・rainViewerPane）
│           │   ├── usePlanningMapWindGrid.ts  # 上層風バーブ用格子取得
│           │   ├── useWindBarbLayer.ts        # 格子からバーブ描画
│           │   ├── useNavaidRadialGridLayer.ts # NAVAID ラジアル／DME 網（10°/10nm・最大100nm）
│           │   ├── useMapPinnedPosition.ts  # クリック/中央クロスヘアで座標固定
│           │   ├── useMapDoubleClickWaypoint.ts
│           │   ├── useAirspaceLayerClick.ts
│           │   ├── useClearAirspaceOnMapClick.ts
│           │   ├── useSnapSheet.ts
│           │   ├── useMapSelectionPan.ts
│           │   ├── useNavaidGeojson.ts
│           │   └── useRegionsIndex.ts
│           ├── layers/
│           │   ├── airports.ts
│           │   ├── navaids.ts
│           │   └── waypoints.ts
│           ├── popups/
│           │   ├── airportPopup.ts
│           │   ├── common.ts           # escapeHtml、kvItem、collapsibleHtmlSection 等
│           │   ├── swimNotamPopup.ts       # NOTAM 1行チップ → シート起動（bindPlanningSwimNotamChip）
│           │   ├── swimNotamMapOverlay.ts  # NOTAM 幾何の複数 FeatureGroup（current/future スタイル）
│           │   ├── MapNotamSheet.tsx       # NOTAM ボトムシート（空域シート同型）
│           │   ├── NotamSheetBody.tsx      # NOTAM カード一覧・地図強調トグル
│           │   ├── notamDisplayUtils.ts    # JST 期間・peek サマリ・カード表示
│           │   ├── planningNotamSheetContext.tsx  # シート open/close・Leaflet からの imperative 起動
│           │   ├── PlanningNotamSheetProvider.tsx # ページレベル NOTAM シート（Preflight Briefing 連動）
│           │   ├── hooks/usePlanningNotamFetch.ts
│           │   ├── openskyTrafficPopup.ts  # OpenSky 航空機 HUD ポップアップ HTML・OPENSKY_TRAFFIC_POPUP_OPTIONS
│           │   └── weatherPopup.ts   # 空港気象ポップアップ HTML。METAR/TAF は <details> 折りたたみ
│           ├── mapStyles.css
│           └── types.ts
├── test/
│   ├── TestPage.tsx                 # Quiz Hub オーケストレータ（URL 同期・出題・結果）
│   ├── testHubFilters.ts            # TestHubState・URL parse/build・applyPartialTestHubState・legacy 互換
│   ├── testFilterOptionUtils.ts     # 科目 Listbox ソート・検索ヘルパ
│   ├── testQuizFetch.ts             # Supabase 出題 fetch（診断・科目・Review・記事連動）
│   ├── quizQuestionUtils.ts         # parseUnifiedCplQuestion・shuffleAndSlice
│   ├── cplSyllabusOrder.ts          # シラバス順の科目・サブ科目順序
│   ├── hooks/
│   │   ├── useTestSubjectFilters.ts # 科目・サブ科目・問題数オプション
│   │   └── useQuestionReport.ts     # 問題報告 insert
│   ├── utils/
│   │   ├── normalizeSubSubject.ts   # サブ科目ラベル正規化
│   │   ├── formatQuizQuestionText.ts # (a)/(ア) 形式の問題文分割
│   │   ├── buildQuizLearningSession.ts # learning_sessions insert payload
│   │   └── questionReportTypes.ts   # 報告種別・エラー整形
│   └── components/
│       ├── QuizHubToolbar.tsx       # タブ・診断開始・フィルタ入口
│       ├── QuizFilterDrawer.tsx     # モバイル Bottom Sheet フィルタ
│       ├── QuizActiveFilterChips.tsx
│       ├── WeakAreasHero.tsx        # user_weak_areas 要約 CTA
│       ├── TestSubjectFilterSection.tsx
│       ├── QuizComponent.tsx
│       ├── QuestionComponent.tsx
│       ├── QuizQuestionText.tsx
│       ├── QuestionReportDialog.tsx
│       ├── QuestionReportTrigger.tsx
│       ├── QuizResultsView.tsx      # 結果 Hero・再挑戦・ReviewContentLink
│       ├── FilterListbox.tsx
│       ├── SectionComponent.tsx
│       └── quiz/
│           ├── CPLExamResults.tsx
│           ├── CPLExamSelector.tsx
│           └── CPLExamSession.tsx
├── admin/
│   ├── RankConfigPage.tsx
│   ├── XpConfigPage.tsx
│   └── QuestionReportsPage.tsx      # 問題報告トリアージ（requireAdmin）
├── profile/
│   ├── ProfilePage.tsx              # Profile Hub（完成度バー + セクションナビ）
│   ├── hooks/
│   │   └── useNotificationSettings.ts
│   └── components/
│       ├── AvatarUploader.tsx
│       ├── LeaderboardSettings.tsx
│       ├── NotificationPreferences.tsx
│       ├── ProfileAccountSection.tsx
│       ├── ProfileCompletionCard.tsx
│       ├── ProfileIdentityHeader.tsx
│       ├── ProfilePublicSection.tsx
│       ├── ProfileSectionNav.tsx
│       ├── ProfileSecuritySection.tsx
│       └── SocialLinksForm.tsx
├── lessons/
│   ├── LessonDetailPage.tsx
│   └── components/
│       └── LessonCard.tsx
├── auth/
│   ├── AuthPage.tsx
│   └── components/
│       └── AuthButton.tsx
└── mission/
    ├── Dashboard.tsx
    └── components/
        ├── MissionRankSection.tsx
        ├── MissionTabs.tsx
        ├── MissionsTab.tsx
        └── ToolsTab.tsx
```

---

## `src/pages/planning`（計画ページ）機能マップ

**エントリ**: [`PlanningMapPage.tsx`](../src/pages/planning/PlanningMapPage.tsx)。**ディレクトリ移動せず**、下表で責務を切る（外部 API・Vite の対応は直下ツリー内コメントおよび [FOLDER_STRUCTURE.md](FOLDER_STRUCTURE.md) の `api` / `vite` 節）。

| パス | 責務 |
|------|------|
| **`PlanningMapPage.tsx`** | ルートページ。xl は左 **計画 | Debrief**＋右地図、未満は **計画 / Debrief / 地図** |
| **`createInitialFlightPlan.ts`** | 初期フライトプラン状態の生成 |
| **`flightPlanDraft.ts`** | `localStorage` 下書き（`PlanDocumentV1`）、永続化フラグ |
| **`nav/`** | `computeNavLog`（純関数）・垂直プロファイル・点列・風の並列取得 |
| **`utils/`** | NAVAID からウェイポイント組み立て、磁気偏角まわりの検証など小粒ロジック |
| **`briefing/`** | `briefingTypes`、`buildPreflightBriefing`、`preflightNotamBriefing`、`usePreflightNotamBriefing` — プリフライト・ブリーフ（出発/到着 NOTAM 自動取得・3分 TTL キャッシュ）。NavLog 表は出さずレグ件数要約 |
| **`components/briefing/`** | `PreflightBriefingPanel` 等、ブリーフ UI |
| **`components/flight/`** | 計画タブの 4 カード（Setup / Route / NavLog / Briefing）。計算は `nav/` に委譲 |
| **`components/map/`** | 「地図」タブ：`MapTab` / `MapTabContent`、レイヤ（`layers/`）、フック（`hooks/`）、ポップアップ（`popups/`）、軌跡レイヤ |
| **`components/debrief/`** | Debrief タブ：トラック取込 UI、一覧、リプレイタイムライン、サマリー |
| **`components/profile/`** | 経路断面・プロファイルパネル（`RouteProfilePanel` 等） |
| **`tracks/`** | GPX/KML/CSV の取込、`parseTrackFile`、補間・間引き、`supabaseDebrief`、計画線からの偏差分析、型定義 |
| **`export/`** | KML/GPX/CSV 書き出しとダウンロード補助 |
| **`profile/`** | 地形プロバイダ、ルートサンプル生成（`terrainProvider.ts`、`buildRouteSamples.ts`） — ※ `components/profile` とは別レイヤ |

新規で地図レイヤ・気象・NOTAM を触る場合は、同ディレクトリ内の既存 `services` / `utils` / `api` 連携パターンに合わせる。

### Debrief・3D 空域（要約）

- **Debrief**: GPX / KML / CSV 取込。Geolocation 簡易記録。ログイン時は Supabase Storage + DB メタ。UI は Planning の **Debrief タブ**。
- **SWIM NOTAM**: ブラウザは `/api/swim-notam-search` のみ。Preflight Briefing と地図チップで表示。
- **3D**: 隔離ルート `/explore/airspace-3d`（Cesium `vendor-cesium`）。NavLog カードから導線。ハブ HTML に Cesium を注入しない（[Closed_Sprints.md](Closed_Sprints.md) §2）。

---

## 🔧 インポートパス規則

### 共通コンポーネントのインポート

共通コンポーネントは、ページの階層に応じて相対パスでインポートします：

```typescript
// src/pages/articles/ArticlesPage.tsx から
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import RankBadge from '../../components/marketing/RankBadge';
import MDXLoader from '../../components/mdx/MDXLoader';
```

### ページ固有コンポーネントのインポート

ページ固有コンポーネントは、同じページディレクトリ内の相対パスでインポートします：

```typescript
// src/pages/articles/ArticlesPage.tsx から
import { ArticleDashboard } from './components/ArticleDashboard';
import { ArticleCard } from './components/ArticleCard';

// src/pages/articles/ArticleDetailPage.tsx から
import { CommentSection } from './components/CommentSection';
import { ReadingProgressBar } from './components/ReadingProgressBar';
```

### サブディレクトリ内のコンポーネントのインポート

```typescript
// src/pages/articles/ArticleDetailPage.tsx から
import { ArticleJsonLd } from './components/seo/ArticleJsonLd';
import { ArticleMetaTags } from './components/seo/ArticleMetaTags';

// src/pages/articles/components/ArticleDashboard.tsx から
import { AdaptiveLearningDashboard } from './learning/AdaptiveLearningDashboard';
```

---

## 📝 新規コンポーネント追加時のガイドライン

### 1. 配置場所の決定

新しいコンポーネントを作成する際は、以下の順序で判断します：

1. **複数のページで使用されるか？**
   - Yes → `src/components/` の適切なサブディレクトリに配置
   - No → 次のステップへ

2. **どのページで使用されるか？**
   - 単一ページ → そのページの`components/`ディレクトリに配置
   - 複数ページ → `src/components/` の適切なサブディレクトリに配置

3. **デザインシステムの一部か？**
   - Yes → `src/components/ui/` に配置
   - No → 次のステップへ

4. **マーケティング関連か？**
   - Yes → `src/components/marketing/` に配置
   - No → 次のステップへ

5. **MDX関連か？**
   - Yes → `src/components/mdx/` に配置
   - No → ページ固有コンポーネントとして配置

### 2. ファイル命名規則

- **コンポーネントファイル**: PascalCase（例: `ArticleCard.tsx`）
- **フックファイル**: camelCase with `use` prefix（例: `usePrevNext.ts`）
- **型定義ファイル**: camelCase（例: `types.ts`）
- **ユーティリティファイル**: camelCase（例: `articleIndex.ts`）

### 3. インポートパスの更新

新しいコンポーネントを追加したら、使用するすべてのファイルでインポートパスを更新します。

---

## 🔍 コンポーネント検索方法

### 共通コンポーネントを探す

```bash
# uiコンポーネント
ls src/components/ui/

# マーケティングコンポーネント
ls src/components/marketing/

# MDXコンポーネント
ls src/components/mdx/
```

### ページ固有コンポーネントを探す

```bash
# Articlesページのコンポーネント
ls src/pages/articles/components/

# Planningページのコンポーネント
ls src/pages/planning/components/
```

---

## ⚠️ 注意事項

### 共通コンポーネントの移動

共通コンポーネントをページ固有コンポーネントに移動する場合は、以下の点に注意してください：

1. **使用箇所の確認**: すべての使用箇所を確認し、インポートパスを更新
2. **型定義の確認**: 型定義が正しくインポートされているか確認
3. **テストの更新**: テストファイルのインポートパスも更新

### ページ固有コンポーネントの共通化

ページ固有コンポーネントを共通コンポーネントに移動する場合は、以下の点に注意してください：

1. **依存関係の確認**: ページ固有の依存関係がないか確認
2. **型定義の確認**: 型定義が適切にエクスポートされているか確認
3. **インポートパスの更新**: すべての使用箇所のインポートパスを更新

---

## 📚 関連ドキュメント

- [FOLDER_STRUCTURE.md](FOLDER_STRUCTURE.md) - リポジトリ構成
- [05_Content_Pipeline.md](05_Content_Pipeline.md) - 記事・配信パイプライン
- [Cursor_MCP_Setup.md](Cursor_MCP_Setup.md) - MCP と Supabase 運用

---

（メタ情報は冒頭の **最終更新** / **バージョン** を正とする。）

---

## 🗑️ 削除済みファイル（2025年1月）

以下のファイルは未使用のため削除されました：

- ✅ `src/components/ui/ErrorBoundary.tsx` - `EnhancedErrorBoundary.tsx`が使用されているため削除
- ✅ `src/components/layout/HeaderSkeleton.tsx` - 未使用のため削除
- ✅ `src/components/layout/CategoryDropdown.tsx` - 未使用のため削除
- ✅ `src/components/common/FilterTabs.tsx` - 未使用のため削除
- ✅ `src/components/common/SearchAndTags.tsx` - 未使用のため削除
- ✅ `src/components/layout/` フォルダ - 空フォルダのため削除

