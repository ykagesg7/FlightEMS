/** Apply 目付番 19 hook fixes to schedule + JSON (PR #266). */
import fs from 'node:fs';

const fixes = {
  'PPL-3-1-1_EarthCoordinatesAndTime':
    'パイロットを目指す一歩目に。地図端から読む緯度1分＝1海里、NM（エヌエム）の単位と、UTC（ユーティーシー）の扱いがわかります。座標。',
  'IF-2-1_ApproachOverview_Chart':
    'T-4で基本操縦を学ぶ人へ。TACAN（タカン）・PAR（パー）を主軸にRNP（アールエヌピー）進入との違いと、計器進入のチャートの読み方を整理できます。計器進入。',
  'PPL-3-1-2_NavigationElementsAndAltitude':
    'これから空を目指す人に。針路と航跡、三種類の速度、四つの高度の定義と、TAS（ティーエーエス）を60で割って使う法則が整理できます。航法要素。',
  'IF-2-2_Holding':
    'T-4前期の課程中の方に。Holding（ホールディング）の入り方と風の補正、RNP（アールエヌピー）の待機との違いがわかります。待機。',
  'IF-2-3_InitialIntermediate_Alignment':
    'T-4前期課程の学生向け。最終進入前に向き・高度・速度を揃えるDME Arc（ディーエムイー・アーク）と先行旋回の型、進入方式による整列の違いがわかります。整列。',
  'IF-2-6_MissedApproach_Review':
    'T-4前期課程の学生向け。Missed Approach（ミスト・アプローチ）は正規手順で、「上昇はすぐ、旋回はMAP（エムエーピー）まで」の型が整理できます。進入復行。',
  'PPL-3-2-2_RadioNavigationOverview':
    'これから空を目指す人に。方位や距離、滑走路への進入に使う四つの無線標識の役割を、それぞれ実際の飛行場面と結びつけて整理できます。無線航法。',
  'PPL-3-3-1_VfrOperationsAndAirspace':
    '学科を始めたばかりの方向け。VFR（ヴィーエフアール）の自己責任と、有視界飛行に必要な最低気象条件、空域の境界線の意味がわかります。空域。',
  'PPL-3-3-2_SpatialDisorientationBasics':
    'パイロット志望の初心者向け。夜間や雲中のIMC（アイエムシー）で起きる空間識失調（バーティゴ）の罠と、計器を信じ抜く考え方がわかります。空間識失調。',
  'NIGHT-1-4_NightEmergency_Lost':
    'T-4で基本操縦を学ぶ人へ。夜の緊急や迷走で機体を安定させ計器を信じ、位置喪失時の3Cs（スリー・シーズ）による立て直しがわかります。夜間緊急。',
  '2.2.1_LogicalPresentation1':
    '学科を始めたばかりの方向け。天気図を読み、So what?（ソーワット）とWhy so?（ホワイソー）で自分の言葉として語る力がわかります。ブリーフィング。',
  'PPL-1-1-2_AirspeedBasics':
    'パイロットを目指す一歩目に。IAS（アイエーエス）とTAS（ティーエーエス）、指示対気速度と真対気速度の違いがなぜ生まれるのかがわかります。空速。',
  '2.2.2_LogicalPresentation2':
    'パイロット志望の初心者向け。So what?（ソーワット）で結論へ、Why so?（ホワイソー）で根拠へ下りる縦の論理の技術がわかります。縦の論理。',
  'IFF-2_Pursuit_LOSR':
    'T-4修了後に戦闘機動へ進む人へ。見越し追従・純追従・遅れ追従の三つの追従曲線と、LOSR（エル・オー・エス・アール）で見通し線の動きを読む方法が整理できます。追従。',
  'IFF-3_TurnCircle_Energy':
    'T-4を修了した学生向け。二つのTurn Circle（ターン・サークル）の位置関係と、エネルギーを保つか機首を向けるかの判断が整理できます。エネルギー。',
  'IFF-4_ControlZone_AssessmentWindow':
    'T-4修了後に戦闘機動へ進む人へ。Control Zone（コントロールゾーン）とAssessment Window（アセスメントウィンドウ）の読み方を言葉で整理できます。足場。',
  'PPL-1-1-6_StallSpin':
    '操縦士を志す初学者へ。Stall（ストール）はエンジンの停止ではなく、翼の臨界迎角で空気の流れを掴めなくなる現象だとわかります。失速。',
  'PPL-1-1-9_FlightPerformance':
    'これから空を目指す人に。上昇と旋回について、エンジンの余力とVx（ブイエックス）・Vy（ブイワイ）、旋回時の失速速度の計算がわかります。上昇・旋回。',
};

const fmtDigestHook =
  'T-4前期の課程中の方に。Fingertip（フィンガーチップ）とRoute（ルート）の本質と、パイロット誘導振動を防ぐ相対位置がわかります。編隊。';

const { WEEKLY_ARTICLE_DIGESTS } = await import('../api/_lib/articlePublishSchedule.ts');

const oldHooks = new Map();
for (const week of Object.keys(WEEKLY_ARTICLE_DIGESTS).filter(
  (w) => w >= '2027-W02' && w <= '2027-W22',
)) {
  for (const article of WEEKLY_ARTICLE_DIGESTS[week].articles) {
    if (fixes[article.id]) oldHooks.set(article.hook, fixes[article.id]);
  }
  const fmt = WEEKLY_ARTICLE_DIGESTS[week].articles.find(
    (a) => a.id === 'FMT-1-3_FingertipRoute',
  );
  if (fmt) oldHooks.set(fmt.hook, fmtDigestHook);
}

const schedulePath = 'api/_lib/articlePublishSchedule.ts';
let ts = fs.readFileSync(schedulePath, 'utf8');
for (const [oldHook, newHook] of oldHooks) {
  if (oldHook === newHook) continue;
  if (!ts.includes(oldHook)) {
    console.error('missing old hook:', oldHook.slice(0, 40));
    process.exit(1);
  }
  const occurrences = ts.split(oldHook).length - 1;
  if (occurrences !== 1) {
    console.error('expected 1 occurrence, got', occurrences, oldHook.slice(0, 40));
    process.exit(1);
  }
  ts = ts.replace(oldHook, newHook);
}
fs.writeFileSync(schedulePath, ts);

const jsonPath = 'scripts/data/weekly-hook-rewrites-2027-w03-w22.json';
const data = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
let jsonCount = 0;
for (const [key, value] of Object.entries(data)) {
  const id = key.split('|')[1];
  if (id === 'FMT-1-3_FingertipRoute') {
    data[key] = fmtDigestHook;
    jsonCount++;
  } else if (fixes[id]) {
    data[key] = fixes[id];
    jsonCount++;
  }
}
fs.writeFileSync(jsonPath, `${JSON.stringify(data, null, 2)}\n`);
console.log('hooks replaced:', oldHooks.size, 'json keys:', jsonCount);