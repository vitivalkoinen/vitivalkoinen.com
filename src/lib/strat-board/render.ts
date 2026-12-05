// デコード済みストラテジーボード（StratBoard）を SVG 文字列に描画する。Phase 2-b。
//
// このファイルは描画の司令塔: 背景・描画順・種別 → 描画カテゴリ → 描画関数の対応（表 CATEGORY_BY_TYPE / DRAW_BY_CATEGORY）と
// renderBoardSvg() 本体だけを持つ。
// 種別ごとの描画は render/ 以下のファイルに、複数の種別で共有する定数は render/constants.ts に置く（ADR-004）。
//
// 基本は SVG の図形とテキストラベルで描く。ジョブ・クラス・ロール系だけは、公式ファンキット
// 「FFXIVIcons JobIcons」の画像（public/icons/jobs/、© SQUARE ENIX、無改変）を <image> で参照する。
// 画像の表示サイズは <image> の width/height 属性で指定し、画像ファイル自体は加工しない。
// 座標系はゲームと同じ 512×384・左上原点で、viewBox="0 0 512 384" をそのまま使う。
//
// 実例で確認済みの事実:
//   - 線（種別 12）: パラメータ A/B は終点座標の ×10 値（デコーダは生値のまま返すので、ここで 10 で割る）。
//     パラメータ C は太さ（実例は 6）。角度は始点→終点の向きと一致し、0° = 右、時計回りが正（SVG の rotate と同じ）。
//   - 扇形（種別 10）・円形アリーナ・背景色・頭割り・ターゲットマーカー等のグリフ: 2026-12-05 にゲーム内スクショ
//     （テストベクタ 3・4）で実測して合わせた。根拠は docs/specs/01-strategy-board.md と各定数・draw 関数のコメント。
//   - 範囲系の大きさ（円形・ドーナツ・扇形の半径、直線範囲（種別 11）の幅・高さ、範囲系アイコンの大きさ）: 2026-12-05 に
//     範囲系をサイズ 50 で並べた見本（テストベクタ 5）のスクショで実測して合わせ、半径は第 2 弾の見本（テストベクタ 6）で
//     クロスチェックして外縁基準に改めた。
//   - 記号（○×△□・上矢印・回転・強調記号・回転方向）: 2026-12-05 にテストベクタ 6 のスクショで実測して合わせた。
//   - ギミック予兆アイコン（視線・連続頭割り・距離減衰・距離減衰（プレイヤー）・タンクバスター・放射状 / 直線ノックバック・塔・
//     対象・移動円）: 2026-12-05 にテストベクタ 5 のスクショをデコード座標ごとに切り出し、形・色・向きを実物に合わせた。
//   - 全種別の総点検（2026-12-05、テストベクタ 3〜6）: 描画を PNG 化して実物と並べ、頭割り・1〜4 人用範囲・強調記号・
//     回転方向・上矢印・回転の矢じり・図形記号・強化/弱体の人型・ロックオン（青・紫・緑）・範囲のグラデーションを直し、
//     描画順をゲームと同じ「index 0 が最前面」に改めた。結果表は docs/specs/01-strategy-board.md「全種別の総点検」。
//   - 敵（60 / 62 / 64）の絵柄: 2026-12-05 にテストベクタ 4 の見本をデコード座標ごとに切り出し、魔物の頭の輪郭と顔をなぞった
//     （render/enemy.ts の ENEMY_HEADS。根拠は docs/specs/01-strategy-board.md「敵の絵柄」）。
//   - フィールド（4 / 8 / 124 / 125）: 2026-12-05 に市松をテストベクタ 7、灰色をテストベクタ 8 のスクショで実測した（render/field.ts）。
//   - 背景（全面の市松・四角の市松・全面の灰色・円形の灰色・四角の灰色）: 2026-12-05 にオーナー提供のスクショ 5 枚（共有コードなし）で
//     実測した。円形アリーナのリングはテストベクタ 3 でも測り直した。背景 ID 2・4〜7 との対応は背景名から読んだもので未確定。
//   - 直線範囲（種別 11）と直線頭割り（種別 15）: 2026-12-05 にテストベクタ 9 のスクショで実測した（A = 幅・B = 高さ・中心 = 格納座標、
//     直線頭割りのグリフ）。ゲームのエディタで「直線範囲」として置くのは種別 11（オーナー確認）。
// 未校正（実例がない）: 種別 1（参考資料では Line AOE。正体未確定のためフォールバック表示）、ドーナツの 360° 未満の弧、
//   扇形の 30°・90° 以外の弧と片方だけの反転、直線範囲（11）のサイズ%・角度の効き方、直線頭割り（15）のサイズ%・角度の効き方と
//   パラメータ A/B（実例は 1 / 1）の意味、背景 ID 2・4〜7 と見た目の対応、アイコン類の
//   「角度 0° = 上向き」、記号の色フィールドの効き方、テキストの中央揃え、扇形・ドーナツ以外の反転（flags のビット 1・2。
//   2026-12-06 から全種別で「回転前の形を格納座標を軸に反転」として描くが、実物と比べたのは扇形だけ）。

import { isObjectVisible, type StratBoard, type StratBoardObject } from './decode.ts';
import { backgroundName, jobIconHref } from './object-types.ts';
import { drawFallback, drawLine, drawText } from './render/basic.ts';
import { BOARD } from './render/constants.ts';
import { drawEnemy, ENEMY_TYPES } from './render/enemy.ts';
import { drawFieldMarker, fieldMarkerStyles, isFieldMarker } from './render/field-marker.ts';
import { drawField, FIELD_TYPES } from './render/field.ts';
import { drawRangeMarker, RANGE_MARKER_LABELS } from './render/gimmicks/index.ts';
import { drawStack } from './render/gimmicks/stack.ts';
import { esc, mirror, n, transparencyToOpacity, type DrawContext, type TokenStyle } from './render/helpers.ts';
import { drawJobIcon, drawToken, jobTokenStyles } from './render/job-icon.ts';
import { drawCircleAoe } from './render/ranges/circle.ts';
import { drawDonutAoe } from './render/ranges/donut.ts';
import { drawFanAoe } from './render/ranges/fan.ts';
import { drawLineAoe } from './render/ranges/line.ts';
import { drawSymbol, SYMBOL_TYPES } from './render/symbols.ts';
import { drawTargetMarker, TARGET_MARKER_TYPES } from './render/target-markers.ts';

export { transparencyToOpacity };

export const BOARD_WIDTH = BOARD.WIDTH;
export const BOARD_HEIGHT = BOARD.HEIGHT;

// ---------------------------------------------------------------------------
// 種別 → 描画カテゴリ

type Category =
	| 'circle-aoe'
	| 'fan-aoe'
	| 'line-aoe'
	| 'donut-aoe'
	| 'range-marker'
	| 'stack'
	| 'glyph'
	| 'field'
	| 'line'
	| 'symbol'
	| 'enemy'
	| 'token'
	| 'text'
	| 'fallback';

/** トークンの見た目を持つ種別（ジョブ・クラス・ロール、フィールドマーカー） */
const TOKENS: ReadonlyMap<number, TokenStyle> = new Map([...jobTokenStyles(), ...fieldMarkerStyles()]);

/** 種別 ID の並び → [ID, カテゴリ] の組（同じカテゴリを指す ID をまとめて表に入れる） */
function group(ids: Iterable<number>, category: Category): Array<[number, Category]> {
	return [...ids].map((id): [number, Category] => [id, category]);
}

/**
 * 種別 ID → 描画カテゴリ。表にない種別は 'fallback'。
 * 複数の種別をまとめるカテゴリは、担当モジュールが export する種別の一覧（TOKENS のキー・RANGE_MARKER_LABELS のキー・
 * TARGET_MARKER_TYPES・SYMBOL_TYPES・ENEMY_TYPES・FIELD_TYPES）から作る。
 * 優先順位: 後に並べた組が先の組を上書きする（Map は同じキーの後の値を採る）。頭割り（14）は RANGE_MARKER_LABELS にもあるが、
 * 下の個別指定で 'stack' になる。それ以外の一覧どうしに重なりはない。
 */
const CATEGORY_BY_TYPE: ReadonlyMap<number, Category> = new Map<number, Category>([
	...group(TOKENS.keys(), 'token'),
	...group(Object.keys(RANGE_MARKER_LABELS).map(Number), 'range-marker'),
	...group(TARGET_MARKER_TYPES, 'glyph'),
	...group(SYMBOL_TYPES, 'symbol'),
	...group(ENEMY_TYPES, 'enemy'),
	...group(FIELD_TYPES, 'field'),
	[9, 'circle-aoe'],
	[10, 'fan-aoe'],
	// ゲームのエディタの「直線範囲」（オーナー確認 2026-12-05）。参考資料の名前は General Marker。
	// 参考資料で Line AOE とされる種別 1 は実例がなく正体が未確定なので、表に入れずフォールバックで描く。
	[11, 'line-aoe'],
	[17, 'donut-aoe'],
	[12, 'line'],
	[14, 'stack'],
	[100, 'text'],
]);

function categoryOf(typeId: number): Category {
	return CATEGORY_BY_TYPE.get(typeId) ?? 'fallback';
}

/** トークン: ジョブ・クラス・ロール系でアイコンの対応があれば画像、なければ従来のトークン（フィールドマーカーは専用の見た目） */
function drawTokenObject(o: StratBoardObject): string {
	const href = jobIconHref(o.typeId);
	if (href !== undefined) return drawJobIcon(o, href);
	const style = TOKENS.get(o.typeId)!;
	return isFieldMarker(o.typeId) ? drawFieldMarker(o, style) : drawToken(o, style);
}

type DrawFn = (o: StratBoardObject, ctx: DrawContext) => string;

/** 描画カテゴリ → 描画関数。Record<Category, …> なので、カテゴリを足して描画関数を登録し忘れるとコンパイルエラーになる */
const DRAW_BY_CATEGORY: Readonly<Record<Category, DrawFn>> = {
	'circle-aoe': drawCircleAoe,
	'fan-aoe': drawFanAoe,
	'line-aoe': drawLineAoe,
	'donut-aoe': drawDonutAoe,
	'range-marker': drawRangeMarker,
	stack: drawStack,
	glyph: drawTargetMarker,
	field: drawField,
	line: drawLine,
	symbol: drawSymbol,
	enemy: drawEnemy,
	token: drawTokenObject,
	text: drawText,
	fallback: drawFallback,
};

// ---------------------------------------------------------------------------
// 反転（flags のビット 1 = 左右反転、ビット 2 = 上下反転）
//
// オーナー指示（2026-12-06）で、反転は全種別で評価する。公式エディタは見た目が変わらない軸の反転（水平軸に線対称な
// オブジェクトの上下反転など）を禁じているようだが（オーナー談）、それは入力の制限なので描画では区別しない。

/**
 * 反転を描画関数自身が扱うカテゴリ。扇形・ドーナツの欠けた輪は fanTransform()（ピボットを軸に rotate → scale(±1 ±1)。
 * テストベクタ 3・12 で実測済み）で反転するので、汎用の mirror() をかけない。弧 360°（円・全周のドーナツ）は中心 = 格納座標の
 * 円なので、反転しても形は変わらない（描画も反転しない）。
 */
const SELF_FLIPPING: ReadonlySet<Category> = new Set<Category>(['fan-aoe', 'donut-aoe']);

/**
 * 描画で角度（o.angle）を使わないカテゴリ。鏡像の軸は回転させない（0°）。円形範囲は中心 = 格納座標の円、フォールバックは
 * 角度を無視した簡易表示。トークンのうち画像のないもの（フィールドマーカー・アイコン未対応のトークン）も角度を使わない（flipAxisAngle）。
 * 線（12）は角度を描画に使わないが、端点が角度（始点 → 終点の向き）を表しているので、回転するものとして扱う。
 */
const UNROTATED: ReadonlySet<Category> = new Set<Category>(['circle-aoe', 'fallback']);

/** 鏡像の軸の向き: 描画関数が格納座標まわりにかける回転の角度（回転前のローカル座標で反転するため。helpers.ts の mirror()） */
function flipAxisAngle(o: StratBoardObject, category: Category): number {
	if (UNROTATED.has(category)) return 0;
	if (category === 'token' && jobIconHref(o.typeId) === undefined) return 0;
	return o.angle;
}

/** カテゴリの描画関数で描き、反転をかける（SELF_FLIPPING のカテゴリは描画関数が反転済み） */
function drawObject(o: StratBoardObject, category: Category, ctx: DrawContext): string {
	const body = DRAW_BY_CATEGORY[category](o, ctx);
	return SELF_FLIPPING.has(category) ? body : mirror(o, flipAxisAngle(o, category), body);
}

// ---------------------------------------------------------------------------
// 背景
//
// オブジェクトのフィールド（render/field.ts）とは別物なので、定数は共有しない。
// 根拠の詳細は docs/specs/01-strategy-board.md「背景 5 種の校正」。

type ArenaShape = 'circle' | 'square' | 'full';
type ArenaFill = 'checker' | 'grey';

interface ArenaStyle {
	shape: ArenaShape;
	fill: ArenaFill;
}

/**
 * 背景 ID → アリーナの形と中身。未知の ID は undefined。
 * 実例（デコードしたボード）で見た目まで確かめた対応は 1 = None（暗い灰色の地）と 3 = Checkered Circle（市松の円形アリーナ）だけ。
 * 2・4〜7 は背景名の表（object-types.ts の BACKGROUND_NAMES）から形と中身を読んだ対応で、背景 5 種のスクショ（共有コードなし）と
 * ID の対応はデータでは確かめていない（未確定）。スクショで測った見た目は「形」と「中身」ごとに当てている。
 */
const ARENA_STYLES: Readonly<Record<number, ArenaStyle | null>> = {
	1: null,
	2: { shape: 'full', fill: 'checker' },
	3: { shape: 'circle', fill: 'checker' },
	4: { shape: 'square', fill: 'checker' },
	5: { shape: 'full', fill: 'grey' },
	6: { shape: 'circle', fill: 'grey' },
	7: { shape: 'square', fill: 'grey' },
};

/**
 * 背景 5 種のスクショ（2026-12-05、bg-*.jpg）の明るさ → この描画の基準（ベクタ 3・4 のスクショ）の明るさ。
 * 2 組のスクショは露出が違い、同じ地の色がベクタ 3・4 では 76.6、背景 5 種では 93.9 だった。円形アリーナの銀のリングを
 * 角度ごとに比べると、明るい部分はほぼ変わらず（248 → 246、234 → 229）中間調だけ暗い（215 → 207、190 → 169）ので、
 * 一律の倍率ではなく階調曲線 255 × (v / 255)^1.204（地の色の比から求めた指数）で写す。誤差の目安は ±10。
 * 背景 5 種の実測値はコード中に元の値で書き、色にするときにこの関数を通す。
 */
const BG_SHOTS_GAMMA = 1.204; // 地の色 93.9 → 76.6 から算出（ベクタ 3 と bg-circle のリングの明るさで裏付け、2026-12-05）
function fromBgShots(v: number): number {
	return 255 * (v / 255) ** BG_SHOTS_GAMMA;
}
/** 背景 5 種の実測の明るさ（無彩色）→ 色 */
function shotGrey(v: number): string {
	const h = Math.round(Math.min(255, Math.max(0, fromBgShots(v))))
		.toString(16)
		.padStart(2, '0');
	return `#${h}${h}${h}`;
}

/**
 * 円形アリーナ（3 / 6）の銀のリング。bg-circle（グリッド線で 1 ボード px = 2.205 画像 px と対応づけ）で実測（2026-12-05）:
 * 線の明るさの中心を 272 方向で求めて円を当てはめ、中心 (255.0, 190.3)・半径 175.5（軸方向 ≈ 174.6、斜め 45° ≈ 176.3 で
 * わずかに角張る。描画は円）、明るさの半値幅 ≈ 3.0。テストベクタ 3（Checkered Circle）のスクショも同じ手順で半径 175.6・
 * 中心 y 190.5 で、同じリングだった。従来の半径 173（ベクタ 3 の初回計測）と中心 (256, 192) は小さく・ずれていた。
 */
const CIRCLE_ARENA = {
	CX: 255.0, // bg-circle 実測（2026-12-05）
	CY: 190.3, // bg-circle 実測（ベクタ 3 で 190.5、2026-12-05）
	R: 175.5, // bg-circle 175.47 / ベクタ 3 175.6 実測（2026-12-05。従来 173）
	LINE_WIDTH: 3.0, // bg-circle 実測の半値幅 2.8〜3.1（2026-12-05）
	SHADOW_DX: 3.4, // bg-circle 実測（影の芯の位置から、2026-12-05）
	SHADOW_DY: 3.4, // 同上
	/** 影の芯の不透明度。柔らかい広がり（不透明度 0.25）と重ねて、合計で暗くする割合 ≈ 0.65 になる値 */
	SHADOW_OPACITY: 0.53, // bg-circle 実測（影の芯 ≈ 44 / 地 ≈ 98 を階調曲線で写すと 0.35 倍、2026-12-05）
} as const;

/**
 * リングの明るさ（背景 5 種のスクショの値）: 角度 5°, 15°, …, 355°（0° = 右、時計回り）。bg-circle で 10° ごとに線の明るさの
 * 最大値の中央値を取った（2026-12-05）。刻みに重なる 45°・135°・225°・315° は両隣の平均。60°・240° 付近が明るく、
 * 150°・330° 付近が暗い（線の向きで明るさが変わる金属の光沢。横向きの辺が明るく、縦向きの辺が暗い）。
 */
const RING_SHEEN: readonly number[] = [ // bg-circle 実測（2026-12-05）
	180, 198, 215, 229, 239, 248, 247, 242, 234, 215, 207, 190, 158, 140, 122, 124, 141, 154,
	182, 196, 216, 229, 238, 247, 250, 242, 233, 217, 208, 187, 167, 146, 124, 123, 143, 149,
];

/**
 * 四角いアリーナ（4 / 7）の銀の枠。bg-square・bg-square-checker で実測（2026-12-05。2 枚で 0.03 以内の一致）:
 * 線の明るさの中心が上 19.97・下 360.94・左 84.00・右 424.92 → 中心 (254.46, 190.46)・半辺 170.47（縦横とも）。
 * ボードの端からの余白は左 84.0・右 87.1・上 20.0・下 23.1。明るさの半値幅 ≈ 2.7。角は留め継ぎ。
 * 従来は円と同じ半辺 173・中心 (256, 192) の仮置きだった。
 */
const SQUARE_ARENA = {
	CX: 254.46, // bg-square / bg-square-checker 実測（2026-12-05）
	CY: 190.46, // 同上
	HALF: 170.47, // 同上
	LINE_WIDTH: 2.7, // 同上（半値幅 2.6〜2.8）
	SHADOW_DX: 3.2, // 同上（影の芯の位置: 左右の辺の右側 +2.8 / +3.7 の平均）
	SHADOW_DY: 2.7, // 同上（上下の辺の下側 +2.5 / +2.9 の平均）
	/** 影の芯の不透明度。柔らかい広がり（不透明度 0.25）と重ねて、合計で暗くする割合 ≈ 0.76 になる値 */
	SHADOW_OPACITY: 0.68, // 同上（影の芯 ≈ 29 / 地 93.9 を階調曲線で写すと 0.24 倍）
	/** 辺ごとの明るさ（背景 5 種のスクショの値）: 上・右・下・左 */
	SIDE_SHEEN: [228, 169, 225, 178], // 同上（線の明るさの最大値の中央値）
} as const;

/**
 * 中身の明るさ（背景 5 種のスクショの値）: [アリーナの中心からの距離, 明るさ] の折れ線。8 ボード px ごとの升の中ほどを
 * 半径 16 ごとに中央値で集計した。中央の円形範囲（サイズ 50）に覆われた半径 120 までは、円形範囲の橙との合成を
 * 「下地は無彩色」として R・G・B から逆算した（合成の不透明度は全画像で 0.24 と出た）。半径 ≈ 95〜130 は範囲の明るい縁に
 * 重なって読めないため、前後を直線でつないでいる。いずれも無彩色（R − B < 0.5）。
 */
type LumProfile = readonly (readonly [r: number, lum: number])[];
/** 全面の灰色（5、bg-gray）。中心はボードの中心。ボードの角まで暗くなり続ける */
const GREY_FULL_PROFILE: LumProfile = [ // bg-gray 実測（2026-12-05）
	[0, 186], [90, 186], [136, 168], [152, 162], [168, 155], [184, 146], [200, 138], [216, 127],
	[232, 116], [248, 105], [264, 99], [280, 94], [296, 89], [312, 85],
];
/** 四角いアリーナの中身（7、bg-square。4 の市松の明るい升も同じ値だった） */
const GREY_SQUARE_PROFILE: LumProfile = [ // bg-square / bg-square-checker 実測（2026-12-05）
	[0, 185], [88, 182], [136, 141], [152, 131], [168, 115], [184, 103], [200, 94], [216, 84], [232, 74],
];
/** 円形アリーナの中身（6、bg-circle）。四角より縁の手前で早く暗くなる */
const GREY_CIRCLE_PROFILE: LumProfile = [ // bg-circle 実測（2026-12-05）
	[0, 185], [56, 184], [72, 178], [88, 174], [136, 125], [152, 112], [168, 94],
];

/**
 * 全面の市松（2、bg-checker）: 升目 32（境目はボードの 32 の倍数。ボードの中心の右下の升が明るい）、明るい升 ≈ 129.5・
 * 暗い升 ≈ 95.5 でほぼ一様（照明の落ち込みがない）。中心から半径 ≈ 90 までだけ ≈ 10 明るい（140 / 105.7）。
 * 中心の明るさは白の重ね塗り（不透明度 0.067 = 階調曲線で写した明るい升・暗い升の増え方の平均）で表す。
 */
const CHECKER_FULL_LIGHT = 129.5; // bg-checker 実測（半径 136〜312 の中央値、2026-12-05）
const CHECKER_FULL_DARK = 95.5; // 同上
const CHECKER_FULL_GLOW = 0.067; // bg-checker 実測（半径 90 以内 140 / 105.7 から算出、2026-12-05）
/**
 * 四角いアリーナの市松（4、bg-square-checker）: 明るい升は灰色の四角（7）と同じ明るさ、暗い升はその ≈ 0.87 倍（半径によらず
 * ほぼ一定）。灰色の四角の上に、暗い升だけ黒を重ねる（0.87 を階調曲線で写すと 0.846 → 不透明度 0.15）。境目は全面の市松と同じ。
 */
const CHECKER_SQUARE_DARKEN = 0.15; // bg-square-checker 実測（暗い升 / 明るい升 ≈ 0.87、2026-12-05）
/**
 * 石目（まだら）: 背景 5 種の中身はどれも雲状の石目で、8 px の升の間の明るさのばらつきが標準偏差 ≈ 9〜12、升の中の細かい
 * ばらつきが ≈ 4〜6（明るさの ≈ 8%）。feTurbulence（fractalNoise）で中身の色に 1 ± 0.75 ×（ノイズ − 0.5）を掛けて近似する
 * （ノイズの標準偏差 ≈ 0.11 → 明るさの ≈ 8%）。模様の大きさ（基本周波数）は見た目で合わせた値で、自己相関までは合わせていない。
 * 白っぽい筋は描かない。テストベクタ 3（Checkered Circle）のスクショにも同じ石目が見えるため、3 にも掛ける。
 */
const STONE_FREQ = 0.035; // 見た目で合わせた値（未校正、2026-12-05）
const STONE_GAIN = 0.75; // 背景 5 種の実測のばらつき（≈ 8%）から算出（2026-12-05）

/**
 * 背景の配色（テストベクタ 3 = Checkered Circle・テストベクタ 4 = None のスクショで実測、2026-12-05）。
 *   - アリーナ外（および背景 None の全面）: 実測 RGB 72〜80 の暗いグレー（細かいノイズ入り）→ #4b4b4b。背景 5 種のスクショの
 *     地（93.9、標準偏差 ≈ 1）も、階調曲線で写すと 76.6 で同じ範囲に入る。
 *   - 3 の市松: 範囲の重なりがない升目で暗い升 60〜75・明るい升 80〜120。中心ほど明るく縁ほど暗い照明がかかっている。
 *     実測はほぼ無彩色だが、オーナーの指定に合わせてわずかに暖色へ寄せた（背景 5 種の市松は無彩色のまま描く）。
 */
const BG_OUTSIDE = '#4b4b4b'; // ベクタ 3・4 実測（2026-12-05）
const CHECKER_DARK = '#6e6b67'; // ベクタ 3 実測 + オーナー指定の暖色寄せ（2026-12-05）
const CHECKER_LIGHT = '#817d78'; // ベクタ 3 実測 + オーナー指定の暖色寄せ（2026-12-05）
/** 銀の刻み（円形アリーナの 45° ごと）: 線の中心から内向きに長さ 7.5・根元の幅 2.2 の細い棘 + 線と同じ向きの影 */
const TICK_LENGTH = 7.5; // bg-circle 実測（明るい棘が線の中心から 6〜8 内側まで、2026-12-05）
const TICK_WIDTH = 2.2; // bg-circle 実測（明るい部分の幅 ≈ 2、2026-12-05）
const TICK_SHEEN = 215; // bg-circle 実測（棘の明るさ 200〜230、2026-12-05）
const TICK_SHADOW_OPACITY = 0.85; // bg-circle 実測（棘の影 ≈ 3〜20 / まわり ≈ 100、2026-12-05）

/** 明るさの折れ線 → 放射グラデーションの stop（中心からの距離を最後の点で割った位置） */
function profileStops(p: LumProfile): string {
	const last = p[p.length - 1][0];
	return p.map(([r, v]) => `<stop offset="${n(r / last)}" stop-color="${shotGrey(v)}"/>`).join('');
}

function drawBackground(backgroundId: number, id: (s: string) => string): string {
	const { WIDTH, HEIGHT, CX, CY } = BOARD;
	const base = `<rect width="${WIDTH}" height="${HEIGHT}" fill="${BG_OUTSIDE}"/>`;
	const known = backgroundId in ARENA_STYLES;
	const style = ARENA_STYLES[backgroundId];
	if (!known) {
		// 未知の背景 ID: 矩形 + グリッドの汎用ボード
		return (
			`<defs><pattern id="${id('grid')}" width="32" height="32" patternUnits="userSpaceOnUse" x="${CX}" y="${CY}">` +
			`<path d="M32 0 L0 0 0 32" fill="none" stroke="#ffffff" stroke-opacity="0.12" stroke-width="1"/>` +
			`</pattern></defs>` +
			base +
			`<rect x="8" y="8" width="${WIDTH - 16}" height="${HEIGHT - 16}" fill="#5a5a5a" stroke="#8a8a8a" stroke-width="2"/>` +
			`<rect x="8" y="8" width="${WIDTH - 16}" height="${HEIGHT - 16}" fill="url(#${id('grid')})"/>`
		);
	}
	if (style === null) return base;

	const circle = CIRCLE_ARENA;
	const square = SQUARE_ARENA;
	// アリーナの中心（中身の照明の中心）。全面の背景はボードの中心
	const [ax, ay] = style.shape === 'circle' ? [circle.CX, circle.CY] : style.shape === 'square' ? [square.CX, square.CY] : [CX, CY];
	const profile = style.shape === 'circle' ? GREY_CIRCLE_PROFILE : style.shape === 'square' ? GREY_SQUARE_PROFILE : GREY_FULL_PROFILE;
	const legacyChecker = backgroundId === 3; // ベクタ 3 で校正済みの市松（暖色寄せ・従来の照明）をそのまま使う

	let defs =
		`<defs>` +
		// 石目: 中身の色にノイズを掛ける（k1 × 中身 × ノイズ + k2 × 中身）
		`<filter id="${id('stone')}" color-interpolation-filters="sRGB">` +
		`<feTurbulence type="fractalNoise" baseFrequency="${STONE_FREQ}" numOctaves="4" seed="11" result="noise"/>` +
		`<feColorMatrix in="noise" type="matrix" values="1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 0 0 0 0 1" result="grey"/>` +
		`<feComposite in="SourceGraphic" in2="grey" operator="arithmetic" k1="${STONE_GAIN}" k2="${n(1 - STONE_GAIN / 2)}" k3="0" k4="0"/>` +
		`</filter>`;
	let fill: string;
	let overlay = '';
	if (legacyChecker) {
		defs +=
			`<pattern id="${id('checker')}" width="64" height="64" patternUnits="userSpaceOnUse" x="${CX}" y="${CY}">` +
			`<rect width="64" height="64" fill="${CHECKER_DARK}"/><rect width="32" height="32" fill="${CHECKER_LIGHT}"/><rect x="32" y="32" width="32" height="32" fill="${CHECKER_LIGHT}"/>` +
			`</pattern>` +
			// アリーナの照明: 中心を明るく、縁を暗く（ベクタ 3 で合わせた従来の照明）
			`<radialGradient id="${id('light')}" gradientUnits="userSpaceOnUse" cx="${ax}" cy="${ay}" r="${n(circle.R * 1.05)}">` +
			`<stop offset="0" stop-color="#fff" stop-opacity="0.28"/><stop offset="0.55" stop-color="#fff" stop-opacity="0.06"/><stop offset="1" stop-color="#000" stop-opacity="0.28"/>` +
			`</radialGradient>`;
		fill = `url(#${id('checker')})`;
		overlay = `url(#${id('light')})`;
	} else if (style.shape === 'full' && style.fill === 'checker') {
		defs +=
			`<pattern id="${id('checker')}" width="64" height="64" patternUnits="userSpaceOnUse" x="${CX}" y="${CY}">` +
			`<rect width="64" height="64" fill="${shotGrey(CHECKER_FULL_DARK)}"/><rect width="32" height="32" fill="${shotGrey(CHECKER_FULL_LIGHT)}"/><rect x="32" y="32" width="32" height="32" fill="${shotGrey(CHECKER_FULL_LIGHT)}"/>` +
			`</pattern>` +
			`<radialGradient id="${id('light')}" gradientUnits="userSpaceOnUse" cx="${CX}" cy="${CY}" r="136">` +
			`<stop offset="0" stop-color="#fff" stop-opacity="${CHECKER_FULL_GLOW}"/><stop offset="0.66" stop-color="#fff" stop-opacity="${CHECKER_FULL_GLOW}"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>` +
			`</radialGradient>`;
		fill = `url(#${id('checker')})`;
		overlay = `url(#${id('light')})`;
	} else {
		// 灰色の照明（中心が明るく縁が暗い）。四角の市松は、その上の暗い升に黒を重ねる
		const last = profile[profile.length - 1][0];
		defs += `<radialGradient id="${id('light')}" gradientUnits="userSpaceOnUse" cx="${ax}" cy="${ay}" r="${last}">${profileStops(profile)}</radialGradient>`;
		fill = `url(#${id('light')})`;
		if (style.fill === 'checker') {
			defs +=
				`<pattern id="${id('checker')}" width="64" height="64" patternUnits="userSpaceOnUse" x="${CX}" y="${CY}">` +
				`<rect x="32" width="32" height="32"/><rect y="32" width="32" height="32"/>` +
				`</pattern>`;
		}
	}

	// 中身（照明・市松・石目）を形 shape(attrs) で描く
	const body = (shape: (attrs: string) => string) =>
		`<g filter="url(#${id('stone')})">` +
		shape(`fill="${fill}"`) +
		(!legacyChecker && style.fill === 'checker' && style.shape !== 'full' ? shape(`fill="url(#${id('checker')})" fill-opacity="${CHECKER_SQUARE_DARKEN}"`) : '') +
		`</g>` +
		(overlay ? shape(`fill="${overlay}"`) : '');

	switch (style.shape) {
		case 'circle': {
			const { CX: cx, CY: cy, R, LINE_WIDTH: w } = circle;
			const ring = (dx: number, dy: number, attrs: string) =>
				`<circle cx="${n(cx + dx)}" cy="${n(cy + dy)}" r="${R}" fill="none" ${attrs}/>`;
			// 銀の線: 10° ごとの弧を、角度ごとの明るさで描く（継ぎ目が見えないよう 0.5° ずつ重ねる）
			const arcs = RING_SHEEN.map((v, i) => {
				const a0 = ((i * 10 - 0.5) * Math.PI) / 180;
				const a1 = ((i * 10 + 10.5) * Math.PI) / 180;
				return (
					`<path d="M${n(cx + R * Math.cos(a0))} ${n(cy + R * Math.sin(a0))}A${R} ${R} 0 0 1 ${n(cx + R * Math.cos(a1))} ${n(cy + R * Math.sin(a1))}" ` +
					`stroke="${shotGrey(v)}"/>`
				);
			}).join('');
			// 刻み: 0° = 右から 45° ごとの内向きの棘（影は線と同じ向きにずらす）
			const tick = `${n(R + 0.5)},${n(-TICK_WIDTH / 2)} ${n(R + 0.5)},${n(TICK_WIDTH / 2)} ${n(R - TICK_LENGTH)},0`;
			const ticks = (dx: number, dy: number) =>
				[0, 45, 90, 135, 180, 225, 270, 315]
					.map((a) => `<polygon points="${tick}" transform="translate(${n(cx + dx)} ${n(cy + dy)}) rotate(${a})"/>`)
					.join('');
			return (
				`${defs}</defs>` +
				base +
				body((attrs) => `<circle cx="${cx}" cy="${cy}" r="${R}" ${attrs}/>`) +
				// 線の両側の細い暗い縁 → 右下へずれた影（柔らかい広がり + 芯）→ 銀の線 → 刻み
				ring(0, 0, `stroke="#000" stroke-opacity="0.4" stroke-width="${n(w + 2.4)}"`) +
				ring(circle.SHADOW_DX, circle.SHADOW_DY, `stroke="#000" stroke-opacity="0.25" stroke-width="7"`) +
				ring(circle.SHADOW_DX, circle.SHADOW_DY, `stroke="#000" stroke-opacity="${circle.SHADOW_OPACITY}" stroke-width="${w}"`) +
				`<g fill="none" stroke-width="${w}">${arcs}</g>` +
				`<g fill="#000" fill-opacity="${TICK_SHADOW_OPACITY}">${ticks(circle.SHADOW_DX, circle.SHADOW_DY)}</g>` +
				`<g fill="${shotGrey(TICK_SHEEN)}">${ticks(0, 0)}</g>`
			);
		}
		case 'square': {
			const { CX: cx, CY: cy, HALF: h, LINE_WIDTH: w } = square;
			const rect = (dx: number, dy: number, attrs: string) =>
				`<rect x="${n(cx - h + dx)}" y="${n(cy - h + dy)}" width="${n(2 * h)}" height="${n(2 * h)}" ${attrs}/>`;
			// 銀の線: 辺ごとの台形（角は留め継ぎ）。上・右・下・左の順
			const o = h + w / 2;
			const i = h - w / 2;
			const sides = [
				[[-o, -o], [o, -o], [i, -i], [-i, -i]],
				[[o, -o], [o, o], [i, i], [i, -i]],
				[[o, o], [-o, o], [-i, i], [i, i]],
				[[-o, o], [-o, -o], [-i, -i], [-i, i]],
			]
				.map(
					(pts, k) =>
						`<polygon points="${pts.map(([x, y]) => `${n(cx + x)},${n(cy + y)}`).join(' ')}" fill="${shotGrey(square.SIDE_SHEEN[k])}"/>`,
				)
				.join('');
			return (
				`${defs}</defs>` +
				base +
				body((attrs) => rect(0, 0, attrs)) +
				rect(0, 0, `fill="none" stroke="#000" stroke-opacity="0.4" stroke-width="${n(w + 2.4)}"`) +
				rect(square.SHADOW_DX, square.SHADOW_DY, `fill="none" stroke="#000" stroke-opacity="0.25" stroke-width="7"`) +
				rect(square.SHADOW_DX, square.SHADOW_DY, `fill="none" stroke="#000" stroke-opacity="${square.SHADOW_OPACITY}" stroke-width="${w}"`) +
				sides
			);
		}
		case 'full':
			return `${defs}</defs>` + base + body((attrs) => `<rect width="${WIDTH}" height="${HEIGHT}" ${attrs}/>`);
	}
}

// ---------------------------------------------------------------------------
// 公開 API

export interface RenderOptions {
	/** SVG 内の id（pattern など）の接頭辞。同じページに複数の図を置くときに変える */
	idPrefix?: string;
}

export interface BoardCaption {
	title: string;
	backgroundName: string;
}

/** 図の見出し用: ボードのタイトルと背景名 */
export function boardCaption(board: StratBoard): BoardCaption {
	return { title: board.title, backgroundName: backgroundName(board.backgroundId) };
}

/**
 * デコード済みボードを SVG 文字列にする。
 * 表示オブジェクト（flags のビット 0 が 1）は <g data-index data-type data-category> 1 個に対応する（未対応の種別も
 * フォールバックで必ず描く）。非表示のオブジェクトは描かない（オーナー調査 2026-12-05: flags 0 / 8 = 非表示）。
 * 描画順はゲームと同じく「デコード順の先頭（index 0）が最前面」: 末尾のオブジェクトから順に描き、先頭を最後に描く。
 * 根拠（2026-12-05、テストベクタ 3・5 のスクショ）: ベクタ 5 では円形範囲（#18）・ドーナツ（#12）の上に、それより前の
 * アイコン（#0〜#11）が範囲の橙に染まらずに見える。ベクタ 3 では同じ大型の敵（64）のうち、より前の扇形（#16）に覆われる
 * #25 だけが橙に染まり（実測 (152, 101, 98)）、後ろの扇形（#29）に覆われる #20 や覆われない #30 は紫のまま（(28, 4, 62) 前後）。
 * 以前は種別のカテゴリで「範囲 → 敵 → トークン → テキスト」の順に固定していた（読みやすさ優先の仮置き）。
 */
export function renderBoardSvg(board: StratBoard, options: RenderOptions = {}): string {
	const prefix = options.idPrefix ?? 'sb';
	const id = (s: string) => `${prefix}-${s}`;
	const caption = boardCaption(board);
	const ariaLabel = caption.title === '' ? caption.backgroundName : `${caption.title}（${caption.backgroundName}）`;

	// 非表示（flags のビット 0 が 0）のオブジェクトはゲーム内で見えないので描かない。data-index はデコード順の番号のまま。
	// ロック（ビット 3）は描画に影響しない。反転（ビット 1・2）は全種別で drawObject() がかける。
	const items = board.objects
		.map((o, index) => ({ o, index, category: categoryOf(o.typeId) }))
		.filter(({ o }) => isObjectVisible(o));
	items.reverse();

	const body = items
		.map(({ o, index, category }) => {
			const opacity = transparencyToOpacity(o.color.transparency);
			const op = opacity < 1 ? ` opacity="${n(opacity)}"` : '';
			return `<g data-index="${index}" data-type="${o.typeId}" data-category="${category}"${op}>${drawObject(o, category, { uid: id(`o${index}`) })}</g>`;
		})
		.join('');

	return (
		`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${BOARD_WIDTH} ${BOARD_HEIGHT}" role="img" aria-labelledby="${id('title')}" ` +
		`font-family="system-ui, -apple-system, 'Segoe UI', 'Hiragino Sans', 'Noto Sans JP', sans-serif" style="display:block;width:100%;height:auto">` +
		`<title id="${id('title')}">${esc(ariaLabel)}</title>` +
		drawBackground(board.backgroundId, id) +
		`<g class="objects">${body}</g>` +
		`</svg>`
	);
}
