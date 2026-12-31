/**
 * Shared schedule for drip publish (learning_contents) and weekly digest email.
 * Keep in sync with MDX meta.publishedAt.
 * One series per ISO week (訓練の当たり前 / Contact / FMT).
 * Default drip (W39 and earlier CP): 3/week Sun·Wed·Fri.
 * Cadence from **2026-W41**: **Sun mentality** (when scheduled) + **Wed·Fri CP/FN**.
 * Cadence from **2026-W47** (上様裁定 2026-10-30): **Sun 心構え** + **Wed 学科再掲** + **Fri 実技**.
 *   再掲・即公開案内は `syncPublish: false` + `announceDate`（メール曜日）。publish-sync の対象外。
 *   W45–W48 完成済み8本（上様承認 2026-11-01）は即公開（publishedAt＝2026-11-01・syncPublish:false・announceDate＝旧ドリップ日）。
 *   即公開の新記事は publishedAt＝マージ日 + syncPublish:false + announceDate（メール曜日）。L1-Q4-2=W49。
 *   未執筆（IF/NAV/NIGHT/IFF）・12/25・1/1 は未決のまま docs。
 * Weekly digest `hook` rewrite (60–90字・〈誰〉向け型): effective **2027-W02** onward (Sunday send **2027-01-10** JST). **2027-W01** hooks are frozen (2027-01-03 send).
 * Sunday mentality slots need Editorial approval; omit from schedule until approved.
 * Digest still anchors on Sunday.
 * Stock unpublished IDs until listed here; cron only flips IDs with syncPublish !== false.
 */

export interface ScheduledArticle {
  id: string;
  publishDate: string; // YYYY-MM-DD (JST); for drip sync when syncPublish !== false
  title: string;
  slug: string; // pretty path used in digest email, e.g. /articles/chores-are-the-job (resolved to MDX id in app)
  hook: string; // X-style one-liner
  /** Email weekday label. Defaults to publishDate. */
  announceDate?: string; // YYYY-MM-DD (JST)
  /**
   * When false, article-publish-sync ignores this row (already published / email-only).
   * Omit or true = legacy drip (due → publish, not due → unpublish).
   */
  syncPublish?: boolean;
}

export interface WeeklyArticleDigest {
  isoWeek: string;
  seriesTitle: string;
  intro: string;
  articles: ScheduledArticle[];
  checklistNote?: string;
  /** Optional product announcement (e.g. Planning feature). Rendered as its own email block. */
  productNoteTitle?: string;
  productNote?: string;
}

/** First ISO week whose digest hooks use the 60–90字「〈誰〉向け」型 (2027-01-10 JST Sunday send). */
export const WEEKLY_DIGEST_HOOK_REWRITE_FROM_ISO_WEEK = '2027-W02';

export const WEEKLY_ARTICLE_DIGESTS: Record<string, WeeklyArticleDigest> = {
  '2026-W32': {
    isoWeek: '2026-W32',
    seriesTitle: '訓練の当たり前',
    intro:
      '今週は、訓練の現場で「当たり前」に見える作法を、月〜金で一本ずつ置いていく。合格点ちょうどで満足して止まらないための、短い回顧録ばい。',
    checklistNote:
      '週末の自己点検は Public Wiki「訓練の当たり前チェック」もどうぞ（アプリ Articles が正本）。',
    articles: [
      {
        id: '4.1.1_ChoresAreTheJob',
        publishDate: '2026-08-03',
        title: '雑用こそ、仕事ばい',
        slug: '/articles/chores-are-the-job',
        hook: '座れただけじゃ「客の顔」。後始末までが仕事ばい。',
      },
      {
        id: '4.1.2_SpeakBeforeAsked',
        publishDate: '2026-08-04',
        title: '聞かるる前に、言え',
        slug: '/articles/speak-before-asked',
        hook: '聞かれてから動くのは後手。詰まる前に一言渡せ。',
      },
      {
        id: '4.1.3_AnswerFirstWord',
        publishDate: '2026-08-05',
        title: '答えは、最初の一言',
        slug: '/articles/answer-first-word',
        hook: '前置きで逃げんな。結論は最初の一言ばい。',
      },
      {
        id: '4.1.4_SayExpectations',
        publishDate: '2026-08-06',
        title: '期待は、言葉にせよ',
        slug: '/articles/say-expectations',
        hook: '「察せ」はギャンブル。役割と期待は一文で渡せ。',
      },
      {
        id: '4.1.5_JustEnoughIsNotEnough',
        publishDate: '2026-08-07',
        title: 'ちょうど、では足りん',
        slug: '/articles/just-enough-is-not-enough',
        hook: '合格点ちょうどでノートば閉じるな。自衛の半歩ば置け。',
      },
    ],
  },
  '2026-W33': {
    isoWeek: '2026-W33',
    seriesTitle: '訓練の当たり前',
    intro:
      '「学び編」。指摘・失敗・素直さを、翌回に見える行動と三行デブリーフに落とす5本ばい。',
    checklistNote:
      '週末の自己点検は Public Wiki「訓練の当たり前チェック」もどうぞ（アプリ Articles が正本）。',
    articles: [
      {
        id: '4.2.1_TurnFeedbackIntoAction',
        publishDate: '2026-08-10',
        title: '指摘は、行動に落とせ',
        slug: '/articles/turn-feedback-into-action',
        hook: '「気をつけます」は目に見えん。次に見える一文に落とせ。',
      },
      {
        id: '4.2.2_PutAFrameOnFailure',
        publishDate: '2026-08-11',
        title: '失敗に、型を置け',
        slug: '/articles/put-a-frame-on-failure',
        hook: '怒られたあとに固まるな。何が／なぜ／次の三行（失敗のレシート）ば残せ。',
      },
      {
        id: '4.2.3_TakeTheGainFromFeedback',
        publishDate: '2026-08-12',
        title: '指摘のゲインを取れ',
        slug: '/articles/take-the-gain-from-feedback',
        hook: 'ダメージの秤ばかり見るな。右側に次の一点ば乗せろ。',
      },
      {
        id: '4.2.4_YesHasAShortShelfLife',
        publishDate: '2026-08-13',
        title: '「はい」は、賞味期限が短い',
        slug: '/articles/yes-has-a-short-shelf-life',
        hook: '受付スタンプの素直さは腐る。翌週の行動差分だけが証拠ばい。',
      },
      {
        id: '4.2.5_ThinkingStamina',
        publishDate: '2026-08-14',
        title: '地頭より、思考体力',
        slug: '/articles/thinking-stamina',
        hook: '一発の切れ味で閉じるな。赤入れ後の心肺でもう一周走れ。',
      },
    ],
  },
  '2026-W34': {
    isoWeek: '2026-W34',
    seriesTitle: 'CP（単機）',
    intro:
      '来週は単機の入口。月・水・金の3本。エリアにいる契約から、エネルギーの交換、操縦面とGまで。図形を描く前の学校たい。',
    articles: [
      {
        id: 'CP-1-1_AreaAndPurpose',
        publishDate: '2026-08-17',
        title: '第1話：形を描く前に、エリアにいろ ～CPの目的とエリア維持～',
        slug: '/articles/cp-1-1-area-and-purpose',
        hook: '曲技の前にエリアにいろ。地上物が primary。20 radials で方式が分かれる。',
      },
      {
        id: 'CP-1-2_Energy',
        publishDate: '2026-08-19',
        title: '第2話：足りんなら換えろ ～高度と速度の交換～',
        slug: '/articles/cp-1-2-energy',
        hook: '1,000 ft ≈ 50 kt。AB で買うな。作業空域の真ん中で 300 kt が目安たい。',
      },
      {
        id: 'CP-1-3_ControlsGPio',
        publishDate: '2026-08-21',
        title: '第3話：効く面と壊れ方 ～操縦面 / PIO / G～',
        slug: '/articles/cp-1-3-controls-g-pio',
        hook: 'ラダーは高 AOA、エルロンは低 AOA。PIO は freeze。G は warmup。',
      },
    ],
  },
  '2026-W35': {
    isoWeek: '2026-W35',
    seriesTitle: 'CP（単機）',
    intro:
      '来週は機体を感じる3本。月・水・金。ポストストール、加速失速、効く面。失速の先を身体で知る feel たい。',
    articles: [
      {
        id: 'CP-2-1_DeepStall',
        publishDate: '2026-08-24',
        title: '第4話：ポストストール ～Post-stall～',
        slug: '/articles/cp-2-1-deep-stall',
        hook: 'ハンズオフで戻す。回復操作は150kt（1.3Vs）から。',
      },
      {
        id: 'CP-2-2_AcceleratedStall',
        publishDate: '2026-08-26',
        title: '第5話：もっと引くな ～加速失速～',
        slug: '/articles/cp-2-2-accelerated-stall',
        hook: '低速域・高速域の2本。合図が来たら引きを緩める。オーバーGはするな。',
      },
      {
        id: 'CP-2-3_RollAuthority',
        publishDate: '2026-08-28',
        title: '第6話：効く面でロールしろ ～ラダーとエルロン～',
        slug: '/articles/cp-2-3-roll-authority',
        hook: '効きが悪いから足すな。出汁はレンゲ、麺は箸。',
      },
    ],
  },
  '2026-W36': {
    isoWeek: '2026-W36',
    seriesTitle: 'CP（単機）',
    intro:
      '来週は Season 2 の締め。月・水・金の3本。unload、トリム、向きを返す。図形の前の feel たい。',
    articles: [
      {
        id: 'CP-2-4_Unload',
        publishDate: '2026-08-30',
        title: '第7話：抜いて増やせ ～Unloadと加速～',
        slug: '/articles/cp-2-4-unload',
        hook: '加速したければ G を抜け。サイドブレーキは引くな。',
      },
      {
        id: 'CP-2-5_TrimFailure',
        publishDate: '2026-09-02',
        title: '第8話：手放すな、retrimしろ ～模擬トリム故障～',
        slug: '/articles/cp-2-5-trim-failure',
        hook: '手放すな。終わったら retrim。',
      },
      {
        id: 'CP-2-6_PitchbackSliceback',
        publishDate: '2026-09-04',
        title: '第9話：最短で向きを返せ ～PitchbackとSliceback～',
        slug: '/articles/cp-2-6-pitchback-sliceback',
        hook: '向きは坂で返せ。Immelmann じゃない。',
      },
    ],
  },
  '2026-W37': {
    isoWeek: '2026-W37',
    seriesTitle: 'CP（単機）',
    intro:
      '来週は Season 3 と回復の入口。1本目は今すぐ読める。configured、場周 ATS、nose-high。図形の前に、形態と戻しの feel たい。',
    articles: [
      {
        id: 'CP-3-1_ConfiguredHandling',
        publishDate: '2026-09-06',
        title: '第10話：脚を出したら遅らせろ ～Configured handling～',
        slug: '/articles/cp-3-1-configured-handling',
        hook: '脚を出したら昨日の感覚で踏むな。ラダーは遅れて来る。',
      },
      {
        id: 'CP-3-2_PatternATS',
        publishDate: '2026-09-09',
        title: '第11話：兆候を見たらリカバリー ～Traffic Stall～',
        slug: '/articles/cp-3-2-pattern-ats',
        hook: 'buffet が増えたら即リカバリー。形じゃなか。',
      },
      {
        id: 'CP-4-1_NoseHigh',
        publishDate: '2026-09-11',
        title: '第12話：Noseを上げすぎたら戻せ ～Nose-high recovery～',
        slug: '/articles/cp-4-1-nose-high',
        hook: 'Nose-high はひどさに合わせて戻せ。力任せに引くな。',
      },
    ],
  },
  '2026-W38': {
    isoWeek: '2026-W38',
    seriesTitle: 'CP（単機）',
    intro:
      '来週は Nose-low から曲技の入口。1本目は今すぐ読める。最短半径で起こす、Contract と Box、エルロンロールの終盤。図形の前に決まりを置く週たい。',
    articles: [
      {
        id: 'CP-4-2_NoseLow',
        publishDate: '2026-09-13',
        title: '第13話：突っ込んだNoseは最短で引き起こせ ～Nose-low recovery～',
        slug: '/articles/cp-4-2-nose-low',
        hook: '近い地平線へ回せ。最短半径で起こせ。',
      },
      {
        id: 'CP-5-1_AerobaticContract',
        publishDate: '2026-09-16',
        title: '第14話：図形の前に Contract を決めろ ～Aerobatic contract～',
        slug: '/articles/cp-5-1-aerobatic-contract',
        hook: '図形の前に Contract。進入と Box を先に決めろ。',
      },
      {
        id: 'CP-5-2_AileronRoll',
        publishDate: '2026-09-18',
        title: '第15話：Nose を一点に釘付けするな ～Aileron roll～',
        slug: '/articles/cp-5-2-aileron-roll',
        hook: 'Nose を釘付けするな。終盤は力を抜け。',
      },
    ],
  },
  '2026-W39': {
    isoWeek: '2026-W39',
    seriesTitle: 'CP（単機）',
    intro:
      '来週は Season 5 の図形3本。1本目は今すぐ読める。レイジーエイト、バレルロール、ループ。パラメータを止めず、円で回し、頂点は水平。',
    articles: [
      {
        id: 'CP-5-3_LazyEight',
        publishDate: '2026-09-20',
        title: '第16話：パラメータを止めるな ～Lazy Eight～',
        slug: '/articles/cp-5-3-lazy-eight',
        hook: 'パラメータを止めるな。左右対称につなげ。',
      },
      {
        id: 'CP-5-4_BarrelRoll',
        publishDate: '2026-09-23',
        title: '第17話：機首は円で回せ、Gは抜くな ～Barrel Roll～',
        slug: '/articles/cp-5-4-barrel-roll',
        hook: '機首は円で回せ。4点を通れ。Gは抜くな。',
      },
      {
        id: 'CP-5-5_Loop',
        publishDate: '2026-09-25',
        title: '第18話：頂点は水平、完了は進入に戻せ ～Loop～',
        slug: '/articles/cp-5-5-loop',
        hook: '頂点は水平。150を切るな。完了は進入に戻せ。',
      },
    ],
  },
  '2026-W40': {
    isoWeek: '2026-W40',
    seriesTitle: 'CP（単機）',
    intro:
      '来週は７つの習慣シリーズ再出発（その１）と CP 2本。Split-S / Immelmann、Cuban Eight。',
    articles: [
      {
        id: '1.1.1_UnconsciousSuccess',
        publishDate: '2026-09-27',
        announceDate: '2026-09-27',
        syncPublish: false,
        title: '【７つの習慣】その１、道真公と学ぶ「主体性」',
        slug: '/articles/unconscious-success',
        hook: '関心の輪と影響の輪を、太宰府の左遷で噛み砕く。',
      },
      {
        id: 'CP-5-6_SplitSImmelmann',
        publishDate: '2026-09-28',
        title: '第19話：一周を前半と後半に切れ ～Split-S / Immelmann～',
        slug: '/articles/cp-5-6-split-s-immelmann',
        hook: 'Loopを切れ。Split-Sは背面から、Immelmannは頂点でhalf roll。',
      },
      {
        id: 'CP-5-7_CubanEight',
        publishDate: '2026-10-01',
        title: '第20話：45°下げで裏返せ ～Cuban Eight～',
        slug: '/articles/cp-5-7-cuban-eight',
        hook: '45°下げで裏返せ。リードして引き起こせ。2回目は逆。',
      },
    ],
  },
  '2026-W41': {
    isoWeek: '2026-W41',
    seriesTitle: 'CP（単機）＋メンタリティ',
    intro:
      '来週は７つの習慣その２（日）と CP 最終2本（水・金）。終わりを思い描く、Cloverleaf、Chandelle。',
    productNoteTitle: 'Planning のお知らせ',
    productNote:
      'Planning に「3D ルートプレビュー」ば足した。出発〜到着の航路を立体で眺め、再生して経路を確認できる機能たい。標準表示は国土地理院（無料）。アプリの Planning を開いてカードを広げてみてくれ。',
    articles: [
      {
        id: '1.1.2_EndWithFuture',
        publishDate: '2026-10-04',
        announceDate: '2026-10-04',
        syncPublish: false,
        title: '【７つの習慣】その２、道真公と学ぶ「終わりを思い描く」',
        slug: '/articles/end-with-future',
        hook: '終わりの絵を先に持て。灯台の光を見失わぬこと。',
      },
      {
        id: 'CP-5-8_Cloverleaf',
        publishDate: '2026-10-07',
        title: '第21話：同じ向きに4枚の葉を描け ～Cloverleaf～',
        slug: '/articles/cp-5-8-cloverleaf',
        hook: '4つの葉で90°ずつ向きを変える。Pitch と Bank を同時に操る T-4 の曲技。',
      },
      {
        id: 'CP-5-9_Chandelle',
        publishDate: '2026-10-09',
        title: '第22話：最大高度の180°を描け ～Chandelle～',
        slug: '/articles/cp-5-9-chandelle',
        hook: '180°で最大高度。翼水平だが水平飛行ではない。',
      },
    ],
  },
  '2026-W42': {
    isoWeek: '2026-W42',
    seriesTitle: 'FN（編隊）＋メンタリティ',
    intro:
      '本日は７つの習慣その３、来週は編隊入口2本（水・金）。最優先事項、V.F.Rの鉄則、滑走路のシンクロ。',
    articles: [
      {
        id: '1.1.3_PrioritizingMostImportant',
        publishDate: '2026-10-11',
        announceDate: '2026-10-11',
        syncPublish: false,
        title: '【７つの習慣】その３、道真公と学ぶ「最優先事項を優先する」',
        slug: '/articles/prioritizing-most-important',
        hook: '重要と緊急を見極めろ。第2領域に操縦桿を置け。',
      },
      {
        id: 'FMT-1-1_WingmanVFR',
        publishDate: '2026-10-14',
        title: '第1話：ウイングマンの魂 ～V.F.Rの鉄則～',
        slug: '/articles/fmt-1-1-wingman-vfr',
        hook: 'V.F.Rの順番。衝突回避が先、編隊はその次。',
      },
      {
        id: 'FMT-1-2_RunwayLineupTakeoff',
        publishDate: '2026-10-16',
        title: '第2話：滑走路のシンクロ ～的からの脱出と周辺視野～',
        slug: '/articles/fmt-1-2-runway-lineup-takeoff',
        hook: '的から脱出。周辺視野でリーダーを捉えろ。',
      },
    ],
  },
  '2026-W43': {
    isoWeek: '2026-W43',
    seriesTitle: 'FN（編隊）＋メンタリティ',
    intro:
      '来週は７つの習慣その４（日）と編隊2本（水・金）。Win-Win、Fingertip / Route、Ops Check。',
    articles: [
      {
        id: '1.1.4_WinWinThinking',
        publishDate: '2026-10-18',
        announceDate: '2026-10-18',
        syncPublish: false,
        title: '【７つの習慣】その４、道真公と学ぶ「Win-Winを考える」',
        slug: '/articles/win-win-thinking',
        hook: '同期を蹴落とす目は捨てろ。編隊の公的成功へ。',
      },
      {
        id: 'FMT-1-3_FingertipRoute',
        publishDate: '2026-10-21',
        title: '第3話：空中の居場所 ～FingertipとRoute～',
        slug: '/articles/fmt-1-3-fingertip-route',
        hook: 'FingertipとRoute、二つの居場所。修正レートを支配してPIOを断ち、ワングランス・ワンチェックで点検せよ。',
      },
      {
        id: 'FMT-1-4_OpsCheckFence',
        publishDate: '2026-10-23',
        title: '第4話：下を向く順番 ～Ops Check～',
        slug: '/articles/fmt-1-4-ops-check-fence',
        hook: '居場所のあとで下を向く。編隊を見たうえで、計器は short glance で順に確かめろ。',
      },
    ],
  },
  '2026-W44': {
    isoWeek: '2026-W44',
    seriesTitle: 'FN（編隊）＋メンタリティ',
    intro:
      '来週は７つの習慣その５（日）と編隊2本（水・金）。まず理解に徹する、Lead change / Spread。',
    articles: [
      {
        id: '1.1.5_SeekFirstToUnderstand',
        publishDate: '2026-10-25',
        title: '【７つの習慣】その５、道真公と学ぶ「まず理解に徹し、そして理解される」',
        slug: '/articles/seek-first-to-understand',
        hook: '傾聴と確認から伝達へ。',
      },
      {
        id: 'FMT-1-5_LeadChange',
        publishDate: '2026-10-28',
        title: '第5話：リードは渡すもん ～Lead Change～',
        slug: '/articles/fmt-1-5-lead-change',
        hook: 'リードは奪わず渡す。ackは3/9到達後。',
      },
      {
        id: 'FMT-1-6_Spread',
        publishDate: '2026-10-30',
        title: '第6話：広いのは見るため ～Spread～',
        slug: '/articles/fmt-1-6-spread',
        hook: 'Spreadは1,000–3,000 ftの箱。見るため広げろ。',
      },
    ],
  },
  '2026-W45': {
    isoWeek: '2026-W45',
    seriesTitle: 'FN（編隊）＋メンタリティ',
    intro:
      '来週は７つの習慣その６（日）と編隊2本（水・金）。シナジー、Trail 族、Rejoin。',
    articles: [
      {
        id: '1.1.6_Synergize',
        publishDate: '2026-11-01',
        title: '【７つの習慣】その６、道真公と学ぶ「シナジーを創り出す」',
        slug: '/articles/synergize',
        hook: '違いを燃料にしろ。１＋１を２で終わらせるな。',
      },
      {
        id: 'FMT-1-7_TrailFamily',
        publishDate: '2026-11-01',
        announceDate: '2026-11-04',
        syncPublish: false,
        title: '第7話：後ろなら全部同じはブルシット ～Trail族～',
        slug: '/articles/fmt-1-7-trail-family',
        hook: 'Close TrailとETは別箱。Fluid≠FM。',
      },
      {
        id: 'FMT-1-8_Rejoin',
        publishDate: '2026-11-01',
        announceDate: '2026-11-06',
        syncPublish: false,
        title: '第8話：合流ば救うな ～Pitchout / Rejoin / Overshoot / Breakout～',
        slug: '/articles/fmt-1-8-rejoin',
        hook: '合流を救うな。Overshootは早く。Breakoutは4条件。',
      },
    ],
  },
  '2026-W46': {
    isoWeek: '2026-W46',
    seriesTitle: 'FN（編隊）＋メンタリティ',
    intro:
      '来週は７つの習慣その７（日）と編隊2本（水・金）。刃を研ぐ、LAB、Lost Wingman。',
    articles: [
      {
        id: '1.1.7_SharpenTheSaw',
        publishDate: '2026-11-01',
        announceDate: '2026-11-08',
        syncPublish: false,
        title: '【７つの習慣】その７、道真公と学ぶ「刃を研ぐ」',
        slug: '/articles/sharpen-the-saw',
        hook: '切れぬ刃で木を伐るな。四つの刃を毎日少しずつ研げ。',
      },
      {
        id: 'FMT-1-9_TacticalLAB',
        publishDate: '2026-11-01',
        announceDate: '2026-11-11',
        syncPublish: false,
        title: '第9話：見せ場じゃない ～LAB / Tactical Turns～',
        slug: '/articles/fmt-1-9-tactical-lab',
        hook: 'LABは4,000–6,000 ft。合図なしはdelayed 90。',
      },
      {
        id: 'FMT-1-10_LostWingman',
        publishDate: '2026-11-01',
        announceDate: '2026-11-13',
        syncPublish: false,
        title: '第10話：探すな、離れろ ～Lost Wingman / KIO～',
        slug: '/articles/fmt-1-10-lost-wingman',
        hook: '見失ったら探すな。wings-levelはinformと15°×15 s。',
      },
    ],
  },
  // W47+: 日=心構え（ドリップ）+ 水=学科再掲（syncPublish:false）+ 金=実技（未執筆は docs）。
  '2026-W47': {
    isoWeek: '2026-W47',
    seriesTitle: '螺旋L1＋学科再掲＋計器',
    intro:
      '来週は道真公のブリーフィング（日）。水は航空身体検査の基礎（再掲）。金は計器を信じろ（IF-1-1・即公開案内）。',
    checklistNote:
      'IF-1-1 は即公開（publishedAt＝マージ日）。メールは announceDate=2026-11-20。syncPublish:false。',
    articles: [
      {
        id: 'L1-Q4-1_MichizaneBriefing',
        publishDate: '2026-11-01',
        announceDate: '2026-11-15',
        syncPublish: false,
        title: '道真公のブリーフィング',
        slug: '/articles/l1-q4-1-michizane-briefing',
        hook: '4象限と螺旋。空を学ぶ前の最初のブリーフィング。',
      },
      {
        id: 'PPL-5-3-2_MedicalCertificateBasics',
        publishDate: '2026-05-12',
        announceDate: '2026-11-18',
        syncPublish: false,
        title: '【航空法規】航空身体検査の基礎：耳抜きの地獄と「空の健康診断」のハック術',
        slug: '/articles/ppl-5-3-2-medical-certificate-basics',
        hook: '免許と健康のセット。風邪薬で空の上が拷問になる前に読め。',
      },
      {
        id: 'IF-1-1_TrustInstruments',
        publishDate: '2026-10-30',
        announceDate: '2026-11-20',
        syncPublish: false,
        title: '【操縦】計器飛行第1話：計器を信じろ ～AIF / Cross-check～',
        slug: '/articles/if-1-1-trust-instruments',
        hook: '外が見えんときほど計器を信じろ。AIF と Cross-check の第一歩。',
      },
    ],
  },
  '2026-W48': {
    isoWeek: '2026-W48',
    seriesTitle: '螺旋L1＋学科再掲＋計器',
    intro:
      '来週はパイロットへの道（日）。水は V-n線図（G）の再掲。金は部分パネルと異常姿勢の入口（IF-1-2）。',
    checklistNote:
      'IF-1-2 は MDX 完成・learning_contents SQL 同梱（本番は承認後適用）。メール announceDate=2026-11-27。syncPublish:false。',
    articles: [
      {
        id: 'L1-Q3-1_PathToPilot',
        publishDate: '2026-11-01',
        announceDate: '2026-11-22',
        syncPublish: false,
        title: 'パイロットへの道',
        slug: '/articles/l1-q3-1-path-to-pilot',
        hook: 'ルートと技能証明。計器飛行証明までの航路図。',
      },
      {
        id: 'PPL-1-1-7_VnDiagram',
        publishDate: '2026-01-16',
        announceDate: '2026-11-25',
        syncPublish: false,
        title: '【航空工学】翼が折れる境界線：V-n線図と大分・団子汁のコシ',
        slug: '/articles/ppl-1-1-7-vn-diagram',
        hook: 'G のかけすぎは翼の根元から折れる。Va を守り切れ。',
      },
      {
        id: 'IF-1-2_PartialPanel',
        publishDate: '2026-11-01',
        announceDate: '2026-11-27',
        syncPublish: false,
        title:
          '【操縦】計器飛行第2話：欠けても型を守れ ～部分パネルと異常姿勢の入口～',
        slug: '/articles/if-1-2-partial-panel',
        hook: '主計器が欠けても走査の型を崩すな。崩れた姿勢は感覚を捨て、計器で立て直せ。',
      },
    ],
  },
  '2026-W49': {
    isoWeek: '2026-W49',
    seriesTitle: '螺旋L1＋学科再掲＋計器',
    intro:
      '来週はアビエーターの心構え（日・即公開案内）。水は METAR・TAF の再掲。金は雲中・IMC での scan 維持（IF-1-3）。',
    checklistNote:
      'IF-1-3 は MDX 完成・learning_contents SQL 同梱（本番は承認後適用）。メール announceDate=2026-12-04。syncPublish:false。',
    articles: [
      {
        id: 'L1-Q4-2_AviatorMindset',
        publishDate: '2026-10-30',
        announceDate: '2026-11-29',
        syncPublish: false,
        title: 'アビエーターの心構え',
        slug: '/articles/l1-q4-2-aviator-mindset',
        hook: '操縦の技だけに溺れず、準備・決断・振り返りを己の責務として引き受ける。',
      },
      {
        id: 'PPL-2-3-2_MetarTafAndWeatherReports',
        publishDate: '2026-07-06',
        announceDate: '2026-12-02',
        syncPublish: false,
        title: '【航空気象】METAR・TAF・気象通報の読み方：空港の「今」と「予報」のハック術',
        slug: '/articles/ppl-2-3-2-metar-taf-and-weather-reports',
        hook: 'METAR は現況、TAF は予報。暗号から空の景色を立体で読め。',
      },
      {
        id: 'IF-1-3_IMC_Scan',
        publishDate: '2026-11-08',
        announceDate: '2026-12-04',
        syncPublish: false,
        title: '【操縦】計器飛行第3話：雲中・IMC での scan 維持',
        slug: '/articles/if-1-3-imc-scan',
        hook: '外景が消えた雲中、頼れるのは走査のリズムだけ。視線が止まると錯覚が忍び寄る。',
      },
    ],
  },
  '2026-W50': {
    isoWeek: '2026-W50',
    seriesTitle: '心構え＋学科再掲＋計器実技',
    intro:
      '来週日は OODA で判断の輪を回す心構え。水はジャイロの基礎（PPL-1-2 ①）。金は計器実技（IF-1-4・IF-1-5）。',
    checklistNote:
      '1.3.7 は MDX 完成・learning_contents SQL 同梱（本番は承認後適用）。日曜ドリップ publishDate=2026-12-06。IF-1-4・IF-1-5 は即公開（publishedAt＝2026-11-11）。メール announceDate=2026-11-11。syncPublish:false。',
    articles: [
      {
        id: '1.3.7_OodaKeepTheLoopMoving',
        publishDate: '2026-12-06',
        title: '【思考法】判断を止めんな ～OODAを空と仕事で回す～',
        slug: '/articles/ooda-keep-the-loop-moving',
        hook: '見ることを止めるな。情勢を直し、決めて動け。ループを止めんな。',
      },
      {
        id: 'PPL-1-2-1_GyroBasics',
        publishDate: '2026-01-20',
        announceDate: '2026-12-09',
        syncPublish: false,
        title: '【航空工学】回転する神秘「ジャイロ」 ～博多独楽と宇宙の法則～',
        slug: '/articles/ppl-1-2-1-gyro-basics',
        hook: '剛性と歳差。雲の中で天地がわかる命綱ばい。',
      },
      {
        id: 'IF-1-4_Attitude_Turns',
        publishDate: '2026-11-11',
        announceDate: '2026-11-11',
        syncPublish: false,
        title: '【操縦】計器飛行第4話：姿勢指示とターンの型',
        slug: '/articles/if-1-4-attitude-turns',
        hook: '旋回でもピッチの型は変えない。ロール中の操縦桿の力の変化を AI で見逃すな。',
      },
      {
        id: 'IF-1-5_AirData_CrossCheck',
        publishDate: '2026-12-18',
        announceDate: '2026-11-11',
        syncPublish: false,
        title: '【操縦】計器飛行第5話：高度・速度・昇降のクロスチェック',
        slug: '/articles/if-1-5-air-data-cross-check',
        hook: '針を追うな、姿勢を直せ。ALT・A/S・VV が同じ物語を語っているかを見抜け。',
      },
    ],
  },
  '2026-W51': {
    isoWeek: '2026-W51',
    seriesTitle: '心構え＋学科再掲＋計器実技',
    intro:
      '今週は日曜にシングルシート・メンタリティの心構え（再掲）。水はピトー静圧・3つの計器の再掲。金は高度・速度・昇降のクロスチェック。',
    articles: [
      {
        id: '1.3.1_SingleSeatMentality',
        publishDate: '2026-12-13',
        announceDate: '2026-12-13',
        syncPublish: false,
        title: '【メンタリティー】戦闘機乗りの心構え～シングルシート・メンタリティ～',
        slug: '/articles/single-seat-mentality',
        hook: '後席に教官がおっても、操縦席の最終責任は自分一人にある。',
      },
      {
        id: 'PPL-1-2-2_PitotStatic',
        publishDate: '2026-12-16',
        announceDate: '2026-12-16',
        syncPublish: false,
        title: '【航空工学】空気の圧力を読む「3つの計器」 ～ピトー管ともつ鍋のストロー～',
        slug: '/articles/ppl-1-2-2-pitot-static',
        hook: 'ピトー管と静圧孔。速度計・高度計・昇降計に命を吹き込む入り口ばい。',
      },
      {
        id: 'IF-1-5_AirData_CrossCheck',
        publishDate: '2026-12-18',
        announceDate: '2026-12-18',
        syncPublish: false,
        title: '【操縦】計器飛行第5話：高度・速度・昇降のクロスチェック',
        slug: '/articles/if-1-5-air-data-cross-check',
        hook: '針を追うな、姿勢を直せ。ALT・A/S・VV が同じ物語を語っているかを見抜け。',
      },
    ],
  },
  '2026-W52': {
    isoWeek: '2026-W52',
    seriesTitle: '心構え＋学科再掲',
    intro:
      '今週は日曜にウィングマン・メンタリティの心構え（再掲）。水は磁気コンパスの再掲。',
    articles: [
      {
        id: '1.3.2_WingmanMentality',
        publishDate: '2026-12-20',
        announceDate: '2026-12-20',
        syncPublish: false,
        title: '【メンタリティー】戦闘機乗りの心構え２～Wingman Mentality～',
        slug: '/articles/wingman-mentality',
        hook: '一匹狼ではなく、一匹狼の群れ。互いを完璧に信頼し合う最強のチームを創れ。',
      },
      {
        id: 'PPL-1-2-3_MagneticCompass',
        publishDate: '2026-12-23',
        announceDate: '2026-12-23',
        syncPublish: false,
        title: '【航空工学】磁気コンパス ～伏角の癖と4つの誤差のメカニズム～',
        slug: '/articles/ppl-1-2-3-magnetic-compass',
        hook: '電気もジャイロも途絶えた空で、最後に頼れるのは磁気コンパス。伏角が生む自差・ANDS・UNOS・振動誤差の4つの仕組みを見抜け。',
      },
    ],
  },
  '2026-W53': {
    isoWeek: '2026-W53',
    seriesTitle: '心構え＋学科再掲＋航法実技',
    intro:
      '今週は日曜にデブリーフィング・メンタリティの心構え。水はレシプロエンジン（4サイクル）の再掲。金は航法実技第1話（地文航法・推測航法）の案内。',
    articles: [
      {
        id: '1.3.3_DebriefingMentality',
        publishDate: '2026-12-27',
        announceDate: '2026-12-27',
        syncPublish: false,
        title: '【メンタリティー】戦闘機乗りの心構え３～Debriefing Mentality～',
        slug: '/articles/debriefing-mentality',
        hook: 'デブリーフィングは裁きの場じゃない。失敗を次の成長の材料に変え、主演兼・監督の立ち位置で学習を速くする。',
      },
      {
        id: 'PPL-1-2-4_ReciprocatingEngine',
        publishDate: '2026-12-30',
        announceDate: '2026-12-30',
        syncPublish: false,
        title:
          '【航空工学】レシプロエンジンと4サイクル ～「吸・圧・燃・排」とバルブ・点火のメカニズム～',
        slug: '/articles/ppl-1-2-4-reciprocating-engine',
        hook: '吸って、潰して、燃やして、吐く。4サイクルが空を飛ぶパワーの芯ばい。',
      },
      {
        id: 'NAV-1-1_Pilotage_DeadReckoning',
        publishDate: '2027-01-01',
        announceDate: '2027-01-01',
        syncPublish: false,
        title: '【操縦】航法第1話：景色と地図を重ねろ ～Pilotage / Dead Reckoning～',
        slug: '/articles/nav-1-1-pilotage-dead-reckoning',
        hook: '膝の航空図と窓の外を重ねろ。地文航法と推測航法、1分以内の時刻管理まで航法入門の芯ばい。',
      },
    ],
  },
  '2027-W01': {
    isoWeek: '2027-W01',
    seriesTitle: '心構え＋学科再掲＋航法実技',
    intro:
      '新年あけましておめでとうございます。旧年中は FlightAcademy をご覧いただき、ありがとうございました。本年もよろしくお願いいたします。元日には航法実技の新シリーズが始まりました。今週は日曜に７つの習慣「主体性」の再掲、水曜にキャブレター・ミクスチャーの再掲、金曜に航法実技第2話（風力三角形）をお届けします。',
    articles: [
      {
        id: '1.1.1_UnconsciousSuccess',
        publishDate: '2026-09-27',
        announceDate: '2027-01-03',
        syncPublish: false,
        title: '【７つの習慣】その１、道真公と学ぶ「主体性」',
        slug: '/articles/unconscious-success',
        hook: '関心の輪と影響の輪を、太宰府の左遷で噛み砕く。',
      },
      {
        id: 'PPL-1-2-5_CarburetorMixture',
        publishDate: '2026-01-28',
        announceDate: '2027-01-06',
        syncPublish: false,
        title: '【航空工学】キャブレターと混合気 ～ベンチュリの霧化、高高度のリーニング、アイシング～',
        slug: '/articles/ppl-1-2-5-carburetor-mixture',
        hook: '空気と燃料の黄金比を外すとエンジンは止まる。リーン操作とキャブ・アイシングの恐怖を見抜け。',
      },
      {
        id: 'NAV-1-2_wind-triangle',
        publishDate: '2027-01-01',
        announceDate: '2027-01-08',
        syncPublish: false,
        title: '【操縦】航法第2話：風力三角形を空で実践せよ',
        slug: '/articles/nav-1-2-wind-triangle',
        hook: '機体・風・航跡の三本矢。横風には機首を風上へ向けてコースを保て。',
      },
    ],
  },
  '2027-W02': {
    isoWeek: '2027-W02',
    seriesTitle: '心構え＋学科再掲＋航法実技',
    intro:
      '今週は日曜にデブリーフィング・メンタリティの再掲。水はマグネトーと二重点火の再掲。金は航法実技第3話（飛行計画）の案内。',
    articles: [
      {
        id: '1.3.3_DebriefingMentality',
        publishDate: '2026-12-27',
        announceDate: '2027-01-10',
        syncPublish: false,
        title: '【メンタリティー】戦闘機乗りの心構え３～Debriefing Mentality～',
        slug: '/articles/debriefing-mentality',
        hook: 'パイロット志望の初心者向け。デブリーフィングを裁きの場にせず、失敗を次の成長の材料に変え、主演兼監督の立ち位置で学ぶ考え方がわかります。デブリーフィング。',
      },
      {
        id: 'PPL-1-2-6_IgnitionMagneto',
        publishDate: '2026-01-30',
        announceDate: '2027-01-13',
        syncPublish: false,
        title: '【航空工学】孤高の点火屋「マグネトー」 ～バッテリー不要の火花と二刀流～',
        slug: '/articles/ppl-1-2-6-ignition-magneto',
        hook: 'これから空を目指す人に。マグネトー（磁石発電機）による二重点火の仕組みと、マグ・チェックで点火系の利きを確認する方法がわかります。点火。',
      },
      {
        id: 'NAV-1-3_FlightPlanning',
        publishDate: '2027-01-01',
        announceDate: '2027-01-15',
        syncPublish: false,
        title: '【操縦】航法第3話：飛行計画を数字で閉じる',
        slug: '/articles/nav-1-3-flight-planning',
        hook: 'T-4前期課程の学生向け。消費燃料と予備燃料を分け、代替の選択や引き返す境界線まで含めて、飛ぶ前に飛行計画を数字で閉じる方法がわかります。航法。',
      },
    ],
  },
  '2027-W03': {
    isoWeek: '2027-W03',
    seriesTitle: '心構え＋学科再掲＋航法実技',
    intro:
      '今週は日曜に７つの習慣「終わりを思い描く」の再掲。水はオイルと冷却の再掲。金は航法実技第4話（地文と機位確認）の案内。',
    articles: [
      {
        id: '1.1.2_EndWithFuture',
        publishDate: '2026-10-04',
        announceDate: '2027-01-17',
        syncPublish: false,
        title: '【７つの習慣】その２、道真公と学ぶ「終わりを思い描く」',
        slug: '/articles/end-with-future',
        hook: '操縦士を志す初学者へ。道真公とともに、行き先の絵図を先に持ち、日々の訓練を終わりから逆算した一歩に変える考え方がわかります。逆算。',
      },
      {
        id: 'PPL-1-2-7_LubricationCooling',
        publishDate: '2026-02-01',
        announceDate: '2027-01-20',
        syncPublish: false,
        title: '【航空工学】エンジンの血液「オイルと冷却」 ～粘度・油圧計とショッククーリング～',
        slug: '/articles/ppl-1-2-7-lubrication-cooling',
        hook: '学科を始めたばかりの方向け。エンジンオイルの役割、粘度と油圧計・油温計の読み方、急降下時のショッククーリングの原理がわかります。潤滑。',
      },
      {
        id: 'NAV-1-4_Pilotage_PositionFix',
        publishDate: '2027-01-01',
        announceDate: '2027-01-22',
        syncPublish: false,
        title: '【操縦】航法第4話：地文と機位確認の実技',
        slug: '/articles/nav-1-4-pilotage-position-fix',
        hook: 'T-4で基本操縦を学ぶ人へ。地図から地上へ照合する鉄則、通過時刻の許容と修正・コース復帰まで、機位確認の実技がわかります。機位確認。',
      },
    ],
  },
  '2027-W04': {
    isoWeek: '2027-W04',
    seriesTitle: '心構え＋学科再掲＋航法実技',
    intro:
      '今週は日曜に７つの習慣「Win-Win」の再掲。水は燃料系とベーパー・ロックの再掲。金は航法実技第5話（無線航法）の案内。',
    articles: [
      {
        id: '1.1.4_WinWinThinking',
        publishDate: '2026-10-18',
        announceDate: '2027-01-24',
        syncPublish: false,
        title: '【７つの習慣】その４、道真公と学ぶ「Win-Winを考える」',
        slug: '/articles/win-win-thinking',
        hook: 'パイロットを目指す一歩目に。Win-Lose（ウィンルーズ）を越え、同期との絆から編隊の公的成功へ進むWin-Win（ウィンウィン）の考え方がわかります。Win-Win。',
      },
      {
        id: 'PPL-1-2-8_FuelSystemVaporLock',
        publishDate: '2026-04-12',
        announceDate: '2027-01-27',
        syncPublish: false,
        title: '【航空工学】燃料系とベーパー・ロック：夏のデッキでエンジンが黙る理由',
        slug: '/articles/ppl-1-2-8-fuel-system-vapor-lock',
        hook: 'パイロット志望の初心者向け。燃料が管路で蒸発するベーパー・ロック（蒸気閉塞）の発生条件と、対策の原理を整理できます。燃料系。',
      },
      {
        id: 'NAV-1-5_RadioNavigation',
        publishDate: '2027-01-01',
        announceDate: '2027-01-29',
        syncPublish: false,
        title: '【操縦】航法第5話：無線航法の線を引け',
        slug: '/articles/nav-1-5-radio-navigation',
        hook: 'T-4前期の課程中の方に。TACAN（タカン）とHSI（エイチエスアイ）で位置線を交差させ、予定の線に乗せて飛ぶ無線航法の実技がわかります。無線航法。',
      },
    ],
  },
  '2027-W05': {
    isoWeek: '2027-W05',
    seriesTitle: '心構え＋学科再掲＋航法実技',
    intro:
      '今週は日曜に７つの習慣「最優先事項」の再掲。水はTスキャンと計器監視の再掲。金は航法実技第6話（空域と VFR 航法）の締め。',
    articles: [
      {
        id: '1.1.3_PrioritizingMostImportant',
        publishDate: '2026-10-11',
        announceDate: '2027-01-31',
        syncPublish: false,
        title: '【７つの習慣】その３、道真公と学ぶ「最優先事項を優先する」',
        slug: '/articles/prioritizing-most-important',
        hook: 'これから空を目指す人に。緊急ではないが重要な第Ⅱ領域へ朝いちばんに時間を投資する並べ方が、道真公の解説でわかります。優先順位。',
      },
      {
        id: 'PPL-1-2-9_TScanInstrumentScan',
        publishDate: '2026-04-12',
        announceDate: '2027-02-03',
        syncPublish: false,
        title: '【航空工学】T スキャンと計器監視：パイロットの「視線の型」を作る',
        slug: '/articles/ppl-1-2-9-t-scan-instrument-scan',
        hook: '操縦士を志す初学者へ。姿勢・針路・高度・対気速度を周期的に拾うTスキャン（ティースキャン）の視線移動の型がわかります。計器監視。',
      },
      {
        id: 'NAV-1-6_Airspace_VFRNavigation',
        publishDate: '2027-01-01',
        announceDate: '2027-02-05',
        syncPublish: false,
        title: '【操縦】航法第6話：空域と VFR 航法の締め',
        slug: '/articles/nav-1-6-airspace-vfr-navigation',
        hook: 'T-4前期課程の学生向け。制限空域を避ける経路設計とVFR（ヴィーエフアール）の見張り責任を押さえ、航法シリーズを一本に繋げられます。航法。',
      },
    ],
  },
  '2027-W06': {
    isoWeek: '2027-W06',
    seriesTitle: '心構え＋学科再掲＋応用計器実技',
    intro:
      '今週は日曜に７つの習慣「まず理解に徹し、そして理解される」の心構え（再掲）。水は地球・座標・時間の再掲。金は計器進入の全体地図。',
    articles: [
      {
        id: '1.1.5_SeekFirstToUnderstand',
        publishDate: '2026-10-25',
        announceDate: '2027-02-07',
        title: '【７つの習慣】その５、道真公と学ぶ「まず理解に徹し、そして理解される」',
        slug: '/articles/seek-first-to-understand',
        hook: '学科を始めたばかりの方向け。傾聴と確認から伝達へ進む、まず理解に徹してから理解される第５の習慣の考え方がわかります。傾聴。',
      },
      {
        id: 'PPL-3-1-1_EarthCoordinatesAndTime',
        publishDate: '2026-07-07',
        announceDate: '2027-02-10',
        syncPublish: false,
        title: '【空中航法】地球・座標・時間：プロッターを捨てる「緯度1分＝1海里」のハック術',
        slug: '/articles/ppl-3-1-1-earth-coordinates-and-time',
        hook: 'パイロットを目指す一歩目に。地図端から読む緯度1分＝1海里、NM（エヌエム）の単位と、UTC（ユーティーシー）の扱いがわかります。座標。',
      },
      {
        id: 'IF-2-1_ApproachOverview_Chart',
        publishDate: '2027-01-01',
        announceDate: '2027-02-12',
        syncPublish: false,
        title: '【操縦】応用計器第1話：計器進入の全体地図とチャート読解',
        slug: '/articles/if-2-1-approach-overview-chart',
        hook: 'T-4で基本操縦を学ぶ人へ。TACAN（タカン）・PAR（パー）を主軸にRNP（アールエヌピー）進入との違いと、計器進入のチャートの読み方を整理できます。計器進入。',
      },
    ],
  },
  '2027-W07': {
    isoWeek: '2027-W07',
    seriesTitle: '心構え＋学科再掲＋応用計器実技',
    intro:
      '今週は日曜に７つの習慣「シナジーを創り出す」の心構え（再掲）。水は航法要素と高度の再掲。金はホールディング。',
    articles: [
      {
        id: '1.1.6_Synergize',
        publishDate: '2026-11-01',
        announceDate: '2027-02-14',
        title: '【７つの習慣】その６、道真公と学ぶ「シナジーを創り出す」',
        slug: '/articles/synergize',
        hook: 'パイロット志望の初心者向け。違いを恐れて一人で抱え込まず、同じゴールへ噛み合わせてシナジーを創る考え方がわかります。シナジー。',
      },
      {
        id: 'PPL-3-1-2_NavigationElementsAndAltitude',
        publishDate: '2026-07-07',
        announceDate: '2027-02-17',
        syncPublish: false,
        title: '【空中航法】航法要素と高度：向き・速度・高さの「三兄弟」と暗算の極意',
        slug: '/articles/ppl-3-1-2-navigation-elements-and-altitude',
        hook: 'これから空を目指す人に。針路と航跡、三種類の速度、四つの高度の定義と、TAS（ティーエーエス）を60で割って使う法則が整理できます。航法要素。',
      },
      {
        id: 'IF-2-2_Holding',
        publishDate: '2027-01-01',
        announceDate: '2027-02-19',
        syncPublish: false,
        title: '【操縦】応用計器第2話：ホールディング（Holding）の型',
        slug: '/articles/if-2-2-holding',
        hook: 'T-4前期の課程中の方に。Holding（ホールディング）の入り方と風の補正、RNP（アールエヌピー）の待機との違いがわかります。待機。',
      },
    ],
  },
  '2027-W08': {
    isoWeek: '2027-W08',
    seriesTitle: '心構え＋学科再掲＋応用計器実技',
    intro:
      '今週は日曜に「Wingman Mentality」の心構え（再掲）。水は航空図の基礎の再掲。金は初期〜中間進入の整列。',
    articles: [
      {
        id: '1.3.2_WingmanMentality',
        publishDate: '2026-12-20',
        announceDate: '2027-02-21',
        syncPublish: false,
        title: '【メンタリティー】戦闘機乗りの心構え２～Wingman Mentality～',
        slug: '/articles/wingman-mentality',
        hook: '操縦士を志す初学者へ。ウィングマン三箇条と、ただ従うだけではない本物の信頼の築き方が、道真の解説でわかります。ウィングマン。',
      },
      {
        id: 'PPL-3-1-3_AeronauticalChartsBasics',
        publishDate: '2026-07-07',
        announceDate: '2027-02-24',
        syncPublish: false,
        title: '【空中航法】航空図の基礎：地図の「暗号」と、Google Mapを使った3D地形ハック術',
        slug: '/articles/ppl-3-1-3-aeronautical-charts-basics',
        hook: '学科を始めたばかりの方向け。丸い地球を紙に広げるランベルト正角円錐図法と、鉄塔や滑走路長を読む航空図の記号がわかります。航空図。',
      },
      {
        id: 'IF-2-3_InitialIntermediate_Alignment',
        publishDate: '2027-01-01',
        announceDate: '2027-02-26',
        syncPublish: false,
        title: '【操縦】応用計器第3話：初期〜中間進入の整列',
        slug: '/articles/if-2-3-initial-intermediate-alignment',
        hook: 'T-4前期課程の学生向け。最終進入前に向き・高度・速度を揃えるDME Arc（ディーエムイー・アーク）と先行旋回の型、進入方式による整列の違いがわかります。整列。',
      },
    ],
  },
  '2027-W09': {
    isoWeek: '2027-W09',
    seriesTitle: '心構え＋学科再掲＋応用計器実技',
    intro:
      '今週は日曜に７つの習慣「刃を研ぐ」の心構え（再掲）。水は風力三角形と航法計算の再掲。金は非精密進入とMDA。',
    articles: [
      {
        id: '1.1.7_SharpenTheSaw',
        publishDate: '2026-11-01',
        announceDate: '2027-02-28',
        syncPublish: false,
        title: '【７つの習慣】その７、道真公と学ぶ「刃を研ぐ」',
        slug: '/articles/sharpen-the-saw',
        hook: 'パイロットを目指す一歩目に。身体・知性・情緒・精神の四つの刃を研ぎ、長く飛び続ける操縦士の土台の考え方がわかります。刃を研ぐ。',
      },
      {
        id: 'PPL-3-1-4_WindTriangleAndFlightComputer',
        publishDate: '2026-07-07',
        announceDate: '2027-03-03',
        syncPublish: false,
        title: '【空中航法】風力三角形と航法計算：風を第三の矢印として足す暗算ハック',
        slug: '/articles/ppl-3-1-4-wind-triangle-and-flight-computer',
        hook: 'パイロット志望の初心者向け。飛行中に使える暗算術「時計の文字盤の法則」で、風力三角形を扱う考え方がわかります。風三角形。',
      },
      {
        id: 'IF-2-4_Nonprecision_MDA',
        publishDate: '2027-01-01',
        announceDate: '2027-03-05',
        syncPublish: false,
        title: '【操縦】応用計器第4話：非精密進入とMDAの鉄則',
        slug: '/articles/if-2-4-nonprecision-mda',
        hook: 'T-4で基本操縦を学ぶ人へ。非精密進入でMDA（エムディーエー）を硬い床として守る鉄則と、段階降下・連続降下の違いが整理できます。非精密進入。',
      },
    ],
  },
  '2027-W10': {
    isoWeek: '2027-W10',
    seriesTitle: '心構え＋学科再掲＋応用計器実技',
    intro:
      '今週は日曜に「誰ば飛行機に乗せるか」の心構え。水は飛行計画の基礎の再掲。金は精密進入とDA。',
    articles: [
      {
        id: '1.2.5_RightPeopleOnBoard',
        publishDate: '2027-01-01',
        announceDate: '2027-03-07',
        syncPublish: false,
        title: '【ビジョナリー・カンパニー】道真公と学ぶ「誰ば飛行機に乗せるか」',
        slug: '/articles/right-people-on-board',
        hook: 'これから空を目指す人に。どこへ行くかより先に誰と行くかを問い、選ぶ側の眼力と選ばれる側の心得を四つの宿題で学べます。チーム。',
      },
      {
        id: 'PPL-3-1-5_FlightPlanningBasics',
        publishDate: '2026-07-07',
        announceDate: '2027-03-10',
        syncPublish: false,
        title: '【空中航法】飛行計画の基礎：数字で「着けるか」を確認する、高解像度のフライトマネジメント',
        slug: '/articles/ppl-3-1-5-flight-planning-basics',
        hook: '操縦士を志す初学者へ。時間・燃料・代替空港を一本のストーリーにまとめ、飛行前に計画を数字で閉じる考え方がわかります。飛行計画。',
      },
      {
        id: 'IF-2-5_Precision_DA',
        publishDate: '2027-01-01',
        announceDate: '2027-03-12',
        syncPublish: false,
        title: '【操縦】応用計器第5話：精密進入とDAの決断',
        slug: '/articles/if-2-5-precision-da',
        hook: 'T-4前期の課程中の方に。精密進入でDA（ディーエー）に着いた瞬間、見えるなら降り、見えなければ即復行する決断がわかります。精密進入。',
      },
    ],
  },
  '2027-W11': {
    isoWeek: '2027-W11',
    seriesTitle: '心構え＋学科再掲＋応用計器実技',
    intro:
      '今週は日曜に「自己犠牲の罠」の心構え。水は地文航法と機位確認の再掲。金は進入復行と総まとめ。',
    articles: [
      {
        id: '1.2.6_GiveAndTake',
        publishDate: '2027-01-01',
        announceDate: '2027-03-14',
        syncPublish: false,
        title: '【GIVE&TAKE】その１、道真公と学ぶ「自己犠牲の罠」',
        slug: '/articles/give-and-take',
        hook: '学科を始めたばかりの方向け。自己犠牲のギバーと他者志向のギバーの違い、そして燃え尽きを防ぐ三つの策がわかります。ギバー。',
      },
      {
        id: 'PPL-3-2-1_PilotageAndPositionFix',
        publishDate: '2026-07-07',
        announceDate: '2027-03-17',
        syncPublish: false,
        title: '【空中航法】地文航法と機位確認：景色と地図を重ねる「センサーフュージョン」の極意',
        slug: '/articles/ppl-3-2-1-pilotage-and-position-fix',
        hook: 'パイロットを目指す一歩目に。地文航法（パイロッタージュ）の罠と、計器と脳内計算を組み合わせるセンサーフュージョン（結合）がわかります。地文航法。',
      },
      {
        id: 'IF-2-6_MissedApproach_Review',
        publishDate: '2027-01-01',
        announceDate: '2027-03-19',
        syncPublish: false,
        title: '【操縦】応用計器第6話：進入復行（Missed Approach）と計器飛行の総まとめ',
        slug: '/articles/if-2-6-missed-approach-review',
        hook: 'T-4前期課程の学生向け。Missed Approach（ミスト・アプローチ）は正規手順で、「上昇はすぐ、旋回はMAP（エムエーピー）まで」の型が整理できます。進入復行。',
      },
    ],
  },
  '2027-W12': {
    isoWeek: '2027-W12',
    seriesTitle: '心構え＋学科再掲＋夜間飛行実技',
    intro:
      '今週は日曜に「テイカー撃退の法」の心構え。水は無線航法の概要の再掲。金は夜の目を作れ。',
    articles: [
      {
        id: '1.2.7_GiveAndTake2',
        publishDate: '2027-01-01',
        announceDate: '2027-03-21',
        syncPublish: false,
        title: '【GIVE&TAKE】その２、道真公と学ぶ「テイカー撃退の法」',
        slug: '/articles/give-and-take-2',
        hook: 'パイロット志望の初心者向け。テイカーから自分とチームの信頼を守る三つの対処法と、無自覚のテイカーを省みる視点がわかります。テイカー。',
      },
      {
        id: 'PPL-3-2-2_RadioNavigationOverview',
        publishDate: '2026-07-07',
        announceDate: '2027-03-24',
        syncPublish: false,
        title: '【空中航法】無線航法の概要：電波で「線」を引く、見えない糸と「救いの灯り」',
        slug: '/articles/ppl-3-2-2-radio-navigation-overview',
        hook: 'これから空を目指す人に。方位や距離、滑走路への進入に使う四つの無線標識の役割を、それぞれ実際の飛行場面と結びつけて整理できます。無線航法。',
      },
      {
        id: 'NIGHT-1-1_NightVision',
        publishDate: '2027-01-01',
        announceDate: '2027-03-26',
        syncPublish: false,
        title: '【操縦】夜間飛行第1話：夜の目を作れ ～Night Adaptation / Airport Lights～',
        slug: '/articles/night-1-1-night-vision',
        hook: 'T-4で基本操縦を学ぶ人へ。暗順応、コックピット灯火の抑え方、外が見えにくいときに計器を信じる夜間飛行の基本がわかります。夜間飛行。',
      },
    ],
  },
  '2027-W13': {
    isoWeek: '2027-W13',
    seriesTitle: '心構え＋学科再掲＋夜間飛行実技',
    intro:
      '今週は日曜に「悩みと考える」の心構え。水はVFR 運航と空域の再掲。金は飛行場灯火と地上経路。',
    articles: [
      {
        id: '2.1.1_Thinking',
        publishDate: '2027-01-01',
        announceDate: '2027-03-28',
        syncPublish: false,
        title: '【悩みと考える】道真公と学ぶ「悩みと考える」',
        slug: '/articles/thinking-vs-worrying-master',
        hook: '操縦士を志す初学者へ。道真とともに、消耗する「悩む」と未来の一手を創る「考える」の違い、針路を定める五つのヒントがわかります。思考。',
      },
      {
        id: 'PPL-3-3-1_VfrOperationsAndAirspace',
        publishDate: '2026-07-07',
        announceDate: '2027-03-31',
        syncPublish: false,
        title: '【空中航法】VFR 運航と空域：見えない地雷を避ける「目視と交信」のサバイバル術',
        slug: '/articles/ppl-3-3-1-vfr-operations-and-airspace',
        hook: '学科を始めたばかりの方向け。VFR（ヴィーエフアール）の自己責任と、有視界飛行に必要な最低気象条件、空域の境界線の意味がわかります。空域。',
      },
      {
        id: 'NIGHT-1-2_AirportLights_Taxi',
        publishDate: '2027-01-01',
        announceDate: '2027-04-02',
        syncPublish: false,
        title: '【操縦】夜間飛行第2話：飛行場灯火と地上経路',
        slug: '/articles/night-1-2-airport-lights-taxi',
        hook: 'T-4前期の課程中の方に。滑走路灯・誘導路灯・進入灯の役割と、暗順応を崩さず滑走路誤進入を防ぐ夜間地上運用がわかります。灯火。',
      },
    ],
  },
  '2027-W14': {
    isoWeek: '2027-W14',
    seriesTitle: '心構え＋学科再掲＋夜間飛行実技',
    intro:
      '今週は日曜に「具体と抽象」の心構え。水は空間識失調の基礎の再掲。金は夜間離着陸。',
    articles: [
      {
        id: '2.1.2_ConcreteAbstract',
        publishDate: '2027-01-01',
        announceDate: '2027-04-04',
        syncPublish: false,
        title: '【具体と抽象】道真公と学ぶ「具体と抽象」',
        slug: '/articles/concrete-abstract',
        hook: 'パイロットを目指す一歩目に。細かい指摘に溺れず本質を掴み、再び具体的な練習へ落とし込む具体と抽象の往復がわかります。抽象。',
      },
      {
        id: 'PPL-3-3-2_SpatialDisorientationBasics',
        publishDate: '2026-07-07',
        announceDate: '2027-04-07',
        syncPublish: false,
        title: '【空中航法】空間識失調の基礎：足元に死神が潜む「気づけないウソ」の恐怖',
        slug: '/articles/ppl-3-3-2-spatial-disorientation-basics',
        hook: 'パイロット志望の初心者向け。夜間や雲中のIMC（アイエムシー）で起きる空間識失調（バーティゴ）の罠と、計器を信じ抜く考え方がわかります。空間識失調。',
      },
      {
        id: 'NIGHT-1-3_NightTakeoff_Landing',
        publishDate: '2027-01-01',
        announceDate: '2027-04-09',
        syncPublish: false,
        title: '【操縦】夜間飛行第3話：夜間離着陸',
        slug: '/articles/night-1-3-night-takeoff-landing',
        hook: 'T-4前期課程の学生向け。離陸直後の計器クロスチェックと、滑走路全体の見え方で降りる夜間着陸の要領がわかります。夜間離着陸。',
      },
    ],
  },
  '2027-W15': {
    isoWeek: '2027-W15',
    seriesTitle: '心構え＋学科再掲＋夜間飛行実技',
    intro:
      '今週は日曜に「シングルシート・メンタリティ」の心構え（再掲）。水は温度と華氏の再掲。金は夜間の緊急・迷走。',
    articles: [
      {
        id: '1.3.1_SingleSeatMentality',
        publishDate: '2026-12-13',
        announceDate: '2027-04-11',
        syncPublish: false,
        title: '【メンタリティー】戦闘機乗りの心構え～シングルシート・メンタリティ～',
        slug: '/articles/single-seat-mentality',
        hook: 'これから空を目指す人に。後席に教官がいても操縦席の最終責任を負うシングルシート・メンタリティの考え方がわかります。責任。',
      },
      {
        id: 'PPL-1-1-1_TemperatureBasics',
        publishDate: '2026-01-02',
        announceDate: '2027-04-14',
        syncPublish: false,
        title: '【航空工学】なぜ空の温度は「華氏（℉）」なのか？ パイロットの暗算術',
        slug: '/articles/ppl-1-1-1-temperature-basics',
        hook: '操縦士を志す初学者へ。道真とともに、航空で華氏（℉）を使う理由と、コックピットで使える摂氏（℃）との換算の考え方がわかります。華氏。',
      },
      {
        id: 'NIGHT-1-4_NightEmergency_Lost',
        publishDate: '2027-01-01',
        announceDate: '2027-04-16',
        syncPublish: false,
        title: '【操縦】夜間飛行第4話：夜間の緊急・迷走',
        slug: '/articles/night-1-4-night-emergency-lost',
        hook: 'T-4で基本操縦を学ぶ人へ。夜の緊急や迷走で機体を安定させ計器を信じ、位置喪失時の3Cs（スリー・シーズ）による立て直しがわかります。夜間緊急。',
      },
    ],
  },
  '2027-W16': {
    isoWeek: '2027-W16',
    seriesTitle: '心構え＋学科再掲＋IFF実技',
    intro:
      '今週は日曜に「天気図を読むな、語れ」の心構え。水はIAS と TASの再掲。金は距離と角を読め。',
    articles: [
      {
        id: '2.2.1_LogicalPresentation1',
        publishDate: '2027-01-01',
        announceDate: '2027-04-18',
        syncPublish: false,
        title: '【ロジカル思考術】その１、天気図を「読む」な！「語れ」！！',
        slug: '/articles/logical-presentation-1',
        hook: '学科を始めたばかりの方向け。天気図を読み、So what?（ソーワット）とWhy so?（ホワイソー）で自分の言葉として語る力がわかります。ブリーフィング。',
      },
      {
        id: 'PPL-1-1-2_AirspeedBasics',
        publishDate: '2025-01-15',
        announceDate: '2027-04-21',
        syncPublish: false,
        title: '【航空工学】速度計は「嘘」をつく？ IAS（指示）とTAS（真）の決定的な違い',
        slug: '/articles/ppl-1-1-2-airspeed-basics',
        hook: 'パイロットを目指す一歩目に。IAS（アイエーエス）とTAS（ティーエーエス）、指示対気速度と真対気速度の違いがなぜ生まれるのかがわかります。空速。',
      },
      {
        id: 'IFF-1_Range_HCA_AA',
        publishDate: '2027-01-01',
        announceDate: '2027-04-23',
        syncPublish: false,
        title: '【操縦】IFF第1話：距離と角を読め ～Range / HCA / AA～',
        slug: '/articles/iff-1-range-hca-aa',
        hook: 'T-4を修了した学生向け。BFM（ビーエフエム）の入口として、距離と角度で相手機との位置関係を読む見方を整理できます。位置関係。',
      },
    ],
  },
  '2027-W17': {
    isoWeek: '2027-W17',
    seriesTitle: '心構え＋学科再掲＋IFF実技',
    intro:
      '今週は日曜に「だから何？でブリーフィングを制す」の心構え。水はベルヌーイの定理の再掲。金はPursuit / LOSR。',
    articles: [
      {
        id: '2.2.2_LogicalPresentation2',
        publishDate: '2027-01-01',
        announceDate: '2027-04-25',
        syncPublish: false,
        title: '【ロジカル思考術】その２、「だから何？」でブリーフィングを制す！',
        slug: '/articles/logical-presentation-2',
        hook: 'パイロット志望の初心者向け。So what?（ソーワット）で結論へ、Why so?（ホワイソー）で根拠へ下りる縦の論理の技術がわかります。縦の論理。',
      },
      {
        id: 'PPL-1-1-3_BernoulliPrinciple',
        publishDate: '2026-01-08',
        announceDate: '2027-04-28',
        syncPublish: false,
        title: '【航空工学】鉄の塊が浮く理由 ～ベルヌーイの定理と明太子の形～',
        slug: '/articles/ppl-1-1-3-bernoulli-principle',
        hook: 'これから空を目指す人に。道真とともに、ベルヌーイの定理から、風が速い場所で気圧が下がり翼に揚力が生まれる仕組みがわかります。揚力。',
      },
      {
        id: 'IFF-2_Pursuit_LOSR',
        publishDate: '2027-01-01',
        announceDate: '2027-04-30',
        syncPublish: false,
        title: '【操縦】IFF第2話：Pursuit / LOSR',
        slug: '/articles/iff-2-pursuit-losr',
        hook: 'T-4修了後に戦闘機動へ進む人へ。見越し追従・純追従・遅れ追従の三つの追従曲線と、LOSR（エル・オー・エス・アール）で見通し線の動きを読む方法が整理できます。追従。',
      },
    ],
  },
  '2027-W18': {
    isoWeek: '2027-W18',
    seriesTitle: '心構え＋学科再掲＋IFF実技',
    intro:
      '今週は日曜に「横の論理」の心構え。水は抗力の再掲。金はTurn circle / Energy。',
    articles: [
      {
        id: '2.2.3_LogicalPresentation3',
        publishDate: '2027-01-01',
        announceDate: '2027-05-02',
        syncPublish: false,
        title: '【ロジカル思考術】その３、道真公と学ぶ「横の論理」',
        slug: '/articles/logical-presentation-3',
        hook: '操縦士を志す初学者へ。項目のモレとダブりをなくす横の論理とMECE（ミーシー）で、網羅的な全体像の組み立てがわかります。横の論理。',
      },
      {
        id: 'PPL-1-1-4_DragBasics',
        publishDate: '2026-01-10',
        announceDate: '2027-05-05',
        syncPublish: false,
        title: '【航空工学】飛ぶための代償「抗力」 ～ごぼ天うどんと翼端渦～',
        slug: '/articles/ppl-1-1-4-drag-basics',
        hook: '学科を始めたばかりの方向け。有害抗力と誘導抗力の違いと、揚力を生む代わりに生じる抗力のバランスの仕組みがわかります。抗力。',
      },
      {
        id: 'IFF-3_TurnCircle_Energy',
        publishDate: '2027-01-01',
        announceDate: '2027-05-07',
        syncPublish: false,
        title: '【操縦】IFF第3話：Turn circle / Energy',
        slug: '/articles/iff-3-turn-circle-energy',
        hook: 'T-4を修了した学生向け。二つのTurn Circle（ターン・サークル）の位置関係と、エネルギーを保つか機首を向けるかの判断が整理できます。エネルギー。',
      },
    ],
  },
  '2027-W19': {
    isoWeek: '2027-W19',
    seriesTitle: '心構え＋学科再掲＋IFF実技',
    intro:
      '今週は日曜に心構え第4話「修羅場Mentality」。水は三軸の動きの再掲。金はControl Zone / Assessment Window。',
    articles: [
      {
        id: '1.3.4_ShurabaMentality',
        publishDate: '2027-05-09',
        announceDate: '2027-05-09',
        syncPublish: false,
        title: '【メンタリティー】戦闘機乗りの心構え４～修羅場Mentality～',
        slug: '/articles/shuraba-mentality',
        hook: 'パイロットを目指す一歩目に。パニックという魔物を飼いならし、修羅場でも判断を続けるメンタリティの構築の考え方がわかります。修羅場。',
      },
      {
        id: 'PPL-1-1-5_AxesStability',
        publishDate: '2026-01-12',
        announceDate: '2027-05-12',
        syncPublish: false,
        title: '【航空工学】飛行機の「三本の矢」 ～博多とりかわと三軸の動き～',
        slug: '/articles/ppl-1-1-5-axes-stability',
        hook: 'パイロット志望の初心者向け。ピッチ・ロール・ヨーの三軸を動かすエルロン・エレベータ・ラダーと、安定性の仕組みがわかります。三軸。',
      },
      {
        id: 'IFF-4_ControlZone_AssessmentWindow',
        publishDate: '2027-05-14',
        announceDate: '2027-05-14',
        syncPublish: false,
        title: '【操縦】IFF第4話：Control Zone / Assessment Window',
        slug: '/articles/iff-4-control-zone-assessment-window',
        hook: 'T-4修了後に戦闘機動へ進む人へ。Control Zone（コントロールゾーン）とAssessment Window（アセスメントウィンドウ）の読み方を言葉で整理できます。足場。',
      },
    ],
  },
  '2027-W20': {
    isoWeek: '2027-W20',
    seriesTitle: '心構え＋学科再掲＋IFF実技',
    intro:
      '今週は日曜に心構え第5話「結果がすべて」。水は失速の再掲。金はOffensive BFM。',
    articles: [
      {
        id: '1.3.5_ResultsAreEverything',
        publishDate: '2027-05-16',
        announceDate: '2027-05-16',
        syncPublish: false,
        title: '【メンタリティー】戦闘機乗りの心構え５～結果がすべて～',
        slug: '/articles/results-are-everything',
        hook: 'これから空を目指す人に。決戦前夜、道真公が語る勝者の資格と、結果が全ての世界で行動を積み重ねる考え方がわかります。勝者。',
      },
      {
        id: 'PPL-1-1-6_StallSpin',
        publishDate: '2026-01-14',
        announceDate: '2027-05-19',
        syncPublish: false,
        title: '【航空工学】死の領域「失速（Stall）」 ～ビールの泡と臨界迎角～',
        slug: '/articles/ppl-1-1-6-stall-spin',
        hook: '操縦士を志す初学者へ。Stall（ストール）はエンジンの停止ではなく、翼の臨界迎角で空気の流れを掴めなくなる現象だとわかります。失速。',
      },
      {
        id: 'IFF-5_OffensiveBFM',
        publishDate: '2027-05-21',
        announceDate: '2027-05-21',
        syncPublish: false,
        title: '【操縦】IFF第5話：Offensive BFM',
        slug: '/articles/iff-5-offensive-bfm',
        hook: 'T-4を修了した学生向け。攻撃側の位置関係の読み方、旋回円進入とアセスメントウィンドウでの判断、オーバーシュート回避が整理できます。攻撃。',
      },
    ],
  },
  '2027-W21': {
    isoWeek: '2027-W21',
    seriesTitle: '心構え＋学科再掲＋IFF実技',
    intro:
      '今週は日曜に心構え第6話「祝福と諫言」。水はプロペラの再掲。金はDefensive BFM。',
    articles: [
      {
        id: '1.3.6_BlessingAndAdmonition',
        publishDate: '2027-05-23',
        announceDate: '2027-05-23',
        syncPublish: false,
        title: '【メンタリティー】戦闘機乗りの心構え６～祝福と諫言～',
        slug: '/articles/blessing-and-admonition',
        hook: '学科を始めたばかりの方向け。ジェット機課程修了を祝福しつつ「慣れ」と戦い、背負う翼の重みを忘れない覚悟がわかります。初心。',
      },
      {
        id: 'PPL-1-1-8_PropellerBasics',
        publishDate: '2026-01-18',
        announceDate: '2027-05-26',
        syncPublish: false,
        title: '【航空工学】プロペラは「扇風機」にあらず ～糸島サイクリングと可変ピッチ～',
        slug: '/articles/ppl-1-1-8-propeller-basics',
        hook: 'パイロットを目指す一歩目に。プロペラがねじれている理由と、固定ピッチ・可変ピッチの違いを自転車のギアに例えて理解できます。プロペラ。',
      },
      {
        id: 'IFF-6_DefensiveBFM',
        publishDate: '2027-05-28',
        announceDate: '2027-05-28',
        syncPublish: false,
        title: '【操縦】IFF第6話：Defensive BFM',
        slug: '/articles/iff-6-defensive-bfm',
        hook: 'T-4修了後に戦闘機動へ進む人へ。守り側の位置関係の読み方、生き残り優先のブレイクターンと離脱・近接防御の考え方を整理できます。防御。',
      },
    ],
  },
  '2027-W22': {
    isoWeek: '2027-W22',
    seriesTitle: '心構え＋学科再掲＋IFF実技',
    intro:
      '今週は日曜に「ストーリー」を創るロジカル第4話。水は上昇と旋回のパフォーマンスの再掲。金はFingertip と Routeの再掲。',
    articles: [
      {
        id: '2.2.4_LogicalPresentation4',
        publishDate: '2027-05-30',
        announceDate: '2027-05-30',
        syncPublish: false,
        title: '【ロジカル思考術】その４、道真公と学ぶ「ストーリー」を創る',
        slug: '/articles/logical-presentation-4',
        hook: 'パイロット志望の初心者向け。縦と横の論理を聞き手に届く一つのストーリーへ組み立てる四つのステップがわかります。ストーリー。',
      },
      {
        id: 'PPL-1-1-9_FlightPerformance',
        publishDate: '2026-03-01',
        announceDate: '2027-06-02',
        syncPublish: false,
        title: '【航空工学】余剰馬力の美学：上昇と旋回のパフォーマンスを支配せよ',
        slug: '/articles/ppl-1-1-9-flight-performance',
        hook: 'これから空を目指す人に。上昇と旋回について、エンジンの余力とVx（ブイエックス）・Vy（ブイワイ）、旋回時の失速速度の計算がわかります。上昇・旋回。',
      },
      {
        id: 'FMT-1-3_FingertipRoute',
        publishDate: '2026-10-21',
        announceDate: '2027-06-04',
        title: '【操縦】第3話：空中の居場所 ～FingertipとRoute～',
        slug: '/articles/fmt-1-3-fingertip-route',
        hook: 'T-4前期の課程中の方に。Fingertip（フィンガーチップ）とRoute（ルート）の本質と、パイロット誘導振動を防ぐ相対位置がわかります。編隊。',
      },
    ],
  },
};

export function getDigestForIsoWeek(isoWeek: string): WeeklyArticleDigest | null {
  return WEEKLY_ARTICLE_DIGESTS[isoWeek] ?? null;
}

/** Label date for weekly digest email (announceDate wins). */
export function getArticleAnnounceDate(article: ScheduledArticle): string {
  return article.announceDate ?? article.publishDate;
}

export function listScheduledArticles(): ScheduledArticle[] {
  return Object.values(WEEKLY_ARTICLE_DIGESTS).flatMap((d) => d.articles);
}

/** Rows that article-publish-sync may flip is_published for. */
export function listArticlesForPublishSync(): ScheduledArticle[] {
  return listScheduledArticles().filter((a) => a.syncPublish !== false);
}

export function articlesDueOnOrBefore(jstDate: string): ScheduledArticle[] {
  return listArticlesForPublishSync().filter((a) => a.publishDate <= jstDate);
}
