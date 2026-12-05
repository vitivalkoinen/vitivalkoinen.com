// デコード済みストラテジーボード（StratBoard）を SVG 文字列に描画する。Phase 2-b。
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
//   - 範囲系の大きさ（円形・ドーナツ・扇形の半径、General Marker の幅・高さ、範囲系アイコンの大きさ）: 2026-12-05 に
//     範囲系をサイズ 50 で並べた見本（テストベクタ 5）のスクショで実測して合わせ、半径は第 2 弾の見本（テストベクタ 6）で
//     クロスチェックして外縁基準に改めた。
//   - 記号（○×△□・上矢印・回転・強調記号・回転方向）: 2026-12-05 にテストベクタ 6 のスクショで実測して合わせた。
//   - ギミック予兆アイコン（視線・連続頭割り・距離減衰・距離減衰（プレイヤー）・タンクバスター・放射状 / 直線ノックバック・塔・
//     対象・移動円）: 2026-12-05 にテストベクタ 5 のスクショをデコード座標ごとに切り出し、形・色・向きを実物に合わせた。
//   - 全種別の総点検（2026-12-05、テストベクタ 3〜6）: 描画を PNG 化して実物と並べ、頭割り・1〜4 人用範囲・強調記号・
//     回転方向・上矢印・回転の矢じり・図形記号・強化/弱体の人型・ロックオン（青・紫・緑）・範囲のグラデーションを直し、
//     描画順をゲームと同じ「index 0 が最前面」に改めた。結果表は docs/specs/01-strategy-board.md「全種別の総点検」。
//   - 敵（60 / 62 / 64）の絵柄: 2026-12-05 にテストベクタ 4 の見本をデコード座標ごとに切り出し、魔物の頭の輪郭と顔をなぞった
//     （ENEMY_HEADS。根拠は docs/specs/01-strategy-board.md「敵の絵柄」）。
//   - フィールド（4 / 8 / 124 / 125）: 2026-12-05 に市松をテストベクタ 7、灰色をテストベクタ 8 のスクショで実測した（drawField()）。
// 未校正（実例がない）: 直線範囲（種別 1）の大きさとパラメータの意味、ドーナツの 360° 未満の弧、扇形の 30°・90° 以外の弧と
//   片方だけの反転、General Marker の A/B と幅・高さの対応・サイズ%・角度、四角形・灰色の背景、アイコン類の
//   「角度 0° = 上向き」、回転記号（103）の flags による左右反転（反転した実物）、記号の色フィールドの効き方、テキストの中央揃え。

import type { StratBoard, StratBoardColor, StratBoardObject } from './decode.ts';
import { backgroundName, JOB_ICON_IMAGE_PX, jobIconContentBox, jobIconHref, objectTypeName } from './object-types.ts';

export const BOARD_WIDTH = 512;
export const BOARD_HEIGHT = 384;

const CX = BOARD_WIDTH / 2;
const CY = BOARD_HEIGHT / 2;

/**
 * 円形アリーナの半径（縁のリングの中心線）。2026-12-05 にゲーム内スクショ（テストベクタ 3）で実測:
 * リングの明るい帯の中心が上下で半径 173.9、左右で 172.8（ボード px）。
 */
const ARENA_RADIUS = 173;
/**
 * 範囲（円形範囲 9・ドーナツ 17 の外円・扇形 10）の半径: サイズ 100% あたりの px。
 * テストベクタ 5・6（どちらもサイズ 50 の見本）のスクショで、外縁（明るい縁の外側）の半値の位置を実測（2026-12-05）:
 * 円形範囲 123.84（ベクタ 5）/ 123.85（ベクタ 6）、ドーナツの外円 123.58、扇形 123.8〜124.0、距離減衰 61.94 × 2、
 * 移動円 30.98 × 4（ボード px）→ サイズ 100% で 247.5。
 * 当初（テストベクタ 5 のみ）の 246 は「橙の最後の画素」までの距離（明るい縁の内側、≈ 123.2〜123.4）で、外縁より約 0.6 小さかった。
 */
const AOE_RADIUS_PER_100 = 247.5;
/** 扇形範囲の半径: 円形範囲と同じ（テストベクタ 5 で同じ大きさを確認） */
const FAN_RADIUS_PER_100 = AOE_RADIUS_PER_100;
/**
 * 扇形範囲の格納座標（ピボット）の位置の補正。未回転の扇（要 = 原点、0° = 上から時計回りに弧の角度ぶん）で、
 * 要から見たピボットの位置は外接矩形の中心付近で、そこからのずれ（半径 R 単位）を弧の角度ごとに実測した:
 *   - 弧 30°（テストベクタ 3）: x +0.06、y 0
 *   - 弧 90°（テストベクタ 5）: x +0.017、y −0.018（要 (384.03, 128.09) と格納座標 (448, 64)、R = 123.75）。
 *     要は 2 本の直線の縁の半値の位置から求めた（当初は縁の内側を測っており要 (384.9, 127.5)・補正 (+0.013, −0.017) だった）。
 * 間の角度は線形補間、範囲外は端の値を使う（30°・90° 以外は未校正）。
 */
const FAN_PIVOT_CORRECTIONS: ReadonlyArray<readonly [span: number, dx: number, dy: number]> = [
	[30, 0.06, 0],
	[90, 0.017, -0.018],
];
/** 範囲系の基本色（ゲーム内の橙）。オブジェクトの色（既定は白）を乗算した色で描く */
const AOE_BASE_COLOR = { r: 247, g: 147, b: 30 } as const;
/** トークン（ロール・ジョブ・マーカー）の半径: サイズ 100% あたりの px */
const TOKEN_RADIUS_PER_100 = 11;
/**
 * ジョブ・ロールアイコンの一辺 = トークンの直径 × この倍率。2026-12-05 にオーナー決定で 1.2 → 1.43（実測に合わせる）。
 * 根拠: テストベクタ 3 のサイズ 50 のロールアイコンで実物の枠の幅 ≈ 12.8。1.2 のときの描画の枠の幅は
 * ロールの実コンテンツ幅 62 px（76 px 中）より 2 × 11 × 0.5 × 1.2 × 62/76 ≈ 10.77 で、1.2 × 12.8 / 10.77 ≈ 1.426。
 * 1.43 で枠の幅 ≈ 12.83（1.42 なら 12.74）と最も近い。トークンの円・敵・マーカーには影響しない。
 * → 同日、オーナー決定で 1.43 → 1.56 に再調整（厳密に合わせる）。12.8 は枠の内側の暗い線までの幅だったため、
 * ファンキット PNG の絵柄そのものをベクタ 3 のロール 8 件に当てはめ直した（倍率・位置・ぼかしを同時に推定）。
 * 枠の部分だけで合わせた値は 1.545〜1.625（背景の一様な 4 件は 1.545〜1.585、平均 1.56）。1.56 で実物の枠の幅 ≈ 14.0（サイズ 50）。
 * 詳細は docs/specs/01-strategy-board.md「アイコンの表示倍率の再調整」。
 */
const JOB_ICON_SCALE = 1.56;
/** 範囲系アイコンのうち実例がない種別（直線頭割り 15）の半径: サイズ 100% あたりの px（未校正の仮置き） */
const MARKER_RADIUS_PER_100 = 20;
/**
 * 範囲系アイコンの描画範囲の半径（半幅）: サイズ 100% あたりの px。テストベクタ 5 のスクショで、サイズ 50 の各アイコンが
 * 背景と区別できる範囲（発光を含む外接矩形）の幅を測った値（サイズ 50 の幅 = サイズ 100% の半径）。
 * 範囲を塗りで示す 2 種別は半径を範囲の基準（AOE_RADIUS_PER_100 = 247.5）の比で表す:
 *   距離減衰 16 = 1/2（外縁の半値で実測 61.94 @ サイズ 50）、移動円 126 = 1/4（同 30.98 @ サイズ 50）。
 * 実物どおりのグリフで描く種別（13 / 106〜112 / 127〜130）は、グリフの座標そのものを実測値で組むのでこの表を使わない（GIMMICK_GLYPHS）。
 */
const RANGE_MARKER_RADIUS_PER_100: Readonly<Record<number, number>> = {
	16: AOE_RADIUS_PER_100 / 2, // 距離減衰
	126: AOE_RADIUS_PER_100 / 4, // 移動円
};
/** テキストの文字サイズ: サイズ 100% あたりの px */
const TEXT_SIZE_PER_100 = 14;
const ENEMY_RADIUS_PER_100: Readonly<Record<number, number>> = { 60: 14, 62: 22, 64: 32 };
/**
 * 敵の色はサイズ区分で固定する（オーナー指定: 大 = 紫、中 = 青、小 = 赤）。
 * デコードされたオブジェクトの色フィールドは使わない（透明度だけは従来どおり適用する）。
 */
const ENEMY_COLORS: Readonly<Record<number, string>> = { 60: '#e0474c', 62: '#3f8fe0', 64: '#9b59d0' };
/** 敵の頭の塗り（区分の色 × 0.3 の暗色。実物も内側が暗く、縁と顔が明るい） */
const ENEMY_DARK_COLORS: Readonly<Record<number, string>> = { 60: '#431517', 62: '#132b43', 64: '#2e1b3e' };
/** 敵の顔（目・口）の色（区分の色を白へ 35% 寄せた明色） */
const ENEMY_FACE_COLORS: Readonly<Record<number, string>> = { 60: '#eb878b', 62: '#82b6eb', 64: '#be93e0' };

/**
 * 敵の頭の輪郭（実物の魔物の頭）。テストベクタ 4 の見本（サイズ 100）をデコード座標ごとに切り出し、
 * 座標を原点とするボード px で輪郭をなぞった（2026-12-05）。y は下向きで、角度 0° のとき顎（下に尖った先端）が下。
 *   - h: 輪郭の外接矩形の半分の高さ。描画では h が敵の半径（ENEMY_RADIUS_PER_100 × サイズ%）になるよう縮尺する
 *   - dy: 外接矩形の中心を座標に合わせるための縦のずらし（実物も外接矩形の中心が座標から 1 px 以内）
 *   - face: 顔（ENEMY_EYE / ENEMY_MOUTH、大型の顔で測った座標）の倍率と縦のずらし（中型・小型の顔は大型より小さく、小型は上寄り）
 */
const ENEMY_HEADS: Readonly<Record<number, { h: number; dy: number; face: readonly [scale: number, dy: number]; d: string }>> = {
	// 大（64）: 上へ伸びる湾曲した 2 本の角。角の間は U 字にくぼみ、頭頂は小さく波打つ。頬に小さな棘
	64: {
		h: 26,
		dy: 1,
		face: [1, 0],
		d: 'M0 -14L2 -15.5L4.5 -13.5Q11 -16 10.7 -27C13 -25 22 -21 24 -15L21 -6.5L22.5 -3L0 25L-22.5 -3L-21 -6.5L-24 -15C-22 -21 -13 -25 -10.7 -27Q-11 -16 -4.5 -13.5L-2 -15.5Z',
	},
	// 中（62）: 斜め外へ尖った 2 つの耳（狼の頭のような形）。頬に小さな棘
	62: {
		h: 22.75,
		dy: 0.75,
		face: [0.9, -0.5],
		d: 'M0 -13.5L2.5 -15L5 -13.5L20 -23.5L19 -9L21.5 -6L0 22L-21.5 -6L-19 -9L-20 -23.5L-5 -13.5L-2.5 -15Z',
	},
	// 小（60）: 上の両角が少し立ち、上辺が波打つ盾形
	60: {
		h: 17.8,
		dy: 1,
		face: [0.85, -5],
		d: 'M0 -15.3L5 -17L10.5 -15.8Q15 -16.5 17.9 -18.8L17.2 0.5Q15 9 0 16.8Q-15 9 -17.2 0.5L-17.9 -18.8Q-15 -16.5 -10.5 -15.8L-5 -17Z',
	},
};
/** 敵の左目（右目は左右反転）: 内側の端が下がった吊り目。大型の見本で実測した座標 */
const ENEMY_EYE: ReadonlyArray<readonly [number, number]> = [[-10.3, -7.4], [-3.4, -3.9], [-4.1, -1.6], [-8.9, -2.0]];
/** 敵の口: 上辺に 2 本の牙が下向きに、下辺に 2 本の牙が上向きに食い込む（大型の見本で実測した座標） */
const ENEMY_MOUTH: ReadonlyArray<readonly [number, number]> = [
	[-8.2, 1.2], [-4.6, 1.6], [-3.1, 4.7], [-1.6, 2.2], [1.6, 2.2], [3.1, 4.7], [4.6, 1.6], [8.2, 1.2],
	[7.8, 11.4], [6.6, 11.4], [5.4, 7.9], [3.9, 10.6], [-3.9, 10.6], [-5.4, 7.9], [-6.6, 11.4], [-7.8, 11.4],
];

// ---------------------------------------------------------------------------
// 種別 → 描画カテゴリ

type Category =
	| 'circle-aoe'
	| 'fan-aoe'
	| 'line-aoe'
	| 'donut-aoe'
	| 'general-marker'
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

const ROLE_COLORS = { tank: '#3d6fd1', healer: '#3a9a50', dps: '#c8443a', other: '#6b7686' } as const;
type RoleKind = keyof typeof ROLE_COLORS;

interface TokenStyle {
	label: string;
	fill: string;
	shape: 'circle' | 'square';
}

const JOBS: ReadonlyArray<readonly [number, string, RoleKind]> = [
	[18, 'GLA', 'tank'], [19, 'PGL', 'dps'], [20, 'MRD', 'tank'], [21, 'LNC', 'dps'], [22, 'ARC', 'dps'],
	[23, 'CNJ', 'healer'], [24, 'THM', 'dps'], [25, 'ACN', 'dps'], [26, 'ROG', 'dps'],
	[27, 'PLD', 'tank'], [28, 'MNK', 'dps'], [29, 'WAR', 'tank'], [30, 'DRG', 'dps'], [31, 'BRD', 'dps'],
	[32, 'WHM', 'healer'], [33, 'BLM', 'dps'], [34, 'SMN', 'dps'], [35, 'SCH', 'healer'], [36, 'NIN', 'dps'],
	[37, 'MCH', 'dps'], [38, 'DRK', 'tank'], [39, 'AST', 'healer'], [40, 'SAM', 'dps'], [41, 'RDM', 'dps'],
	[42, 'BLU', 'dps'], [43, 'GNB', 'tank'], [44, 'DNC', 'dps'], [45, 'RPR', 'dps'], [46, 'SGE', 'healer'],
	[101, 'VPR', 'dps'], [102, 'PCT', 'dps'],
	[47, 'T', 'tank'], [48, 'T1', 'tank'], [49, 'T2', 'tank'],
	[50, 'H', 'healer'], [51, 'H1', 'healer'], [52, 'H2', 'healer'], [122, 'PH', 'healer'], [123, 'BH', 'healer'],
	[53, 'D', 'dps'], [54, 'D1', 'dps'], [55, 'D2', 'dps'], [56, 'D3', 'dps'], [57, 'D4', 'dps'],
	[118, 'M', 'dps'], [119, 'R', 'dps'], [120, 'PR', 'dps'], [121, 'MR', 'dps'],
];

const WAYMARK_COLORS = ['#e0474c', '#e8c43a', '#3f8fe0', '#a45de0'];

const TOKENS: ReadonlyMap<number, TokenStyle> = (() => {
	const m = new Map<number, TokenStyle>();
	for (const [id, label, role] of JOBS) m.set(id, { label, fill: ROLE_COLORS[role], shape: 'circle' });
	// フィールドマーカー: A〜D は円、1〜4 は四角（色は A/1 赤、B/2 黄、C/3 青、D/4 紫）
	['A', 'B', 'C', 'D'].forEach((l, i) => m.set(79 + i, { label: l, fill: WAYMARK_COLORS[i], shape: 'circle' }));
	['1', '2', '3', '4'].forEach((l, i) => m.set(83 + i, { label: l, fill: WAYMARK_COLORS[i], shape: 'square' }));
	// ターゲットマーカー（65〜78）・強化/弱体（113/114）・ロックオン（131〜134）はグリフで描く（GLYPH_TYPES）
	return m;
})();

/** 攻撃 1〜8（金の六角形 + 番号） */
const ATTACK_NUMBERS: Readonly<Record<number, number>> = { 65: 1, 66: 2, 67: 3, 68: 4, 69: 5, 115: 6, 116: 7, 117: 8 };
/** グリフで描く種別（legend.jpg = テストベクタ 4 の公式アイコン見本に合わせた簡易 SVG） */
const GLYPH_TYPES: ReadonlySet<number> = new Set([
	...Object.keys(ATTACK_NUMBERS).map(Number),
	70, 71, 72, 73, 74, 75, 76, 77, 78, 113, 114, 131, 132, 133, 134,
]);

/**
 * 汎用ロールアイコンで描く種別のうち、区別のための小さなバッジを付けるもの（番号・細分類）。
 * ファンキットには Tank 1 や Melee DPS などの専用画像がないため、アイコン（透明な余白を除いた実コンテンツ）の右下隅に文字を重ねて区別する（drawJobIcon）。
 */
const ROLE_ICON_BADGES: Readonly<Record<number, string>> = {
	48: '1', 49: '2', 51: '1', 52: '2', 54: '1', 55: '2', 56: '3', 57: '4',
	118: 'M', 119: 'R', 120: 'PR', 121: 'MR', 122: 'PH', 123: 'BH',
};

/** 範囲系アイコン（位置と大きさのみ意味を持つもの）の短いラベル */
const RANGE_MARKER_LABELS: Readonly<Record<number, string>> = {
	13: '視線', 14: '頭割', 15: '直線頭割', 16: '距離減衰', 106: '連続頭割', 107: '距離減衰',
	108: 'TB', 109: 'KB', 110: '直線KB', 111: '塔', 112: '対象', 126: '移動円',
	127: '1', 128: '2', 129: '3', 130: '4',
};

function categoryOf(typeId: number): Category {
	switch (typeId) {
		case 9:
			return 'circle-aoe';
		case 10:
			return 'fan-aoe';
		case 1:
			return 'line-aoe';
		case 17:
			return 'donut-aoe';
		case 11:
			return 'general-marker';
		case 12:
			return 'line';
		case 100:
			return 'text';
		case 60:
		case 62:
		case 64:
			return 'enemy';
		case 4:
		case 8:
		case 124:
		case 125:
			return 'field';
		case 87: case 88: case 89: case 90: case 94: case 103: case 139: case 140:
		case 135: case 136: case 137: case 138:
			return 'symbol';
		case 14:
			return 'stack';
	}
	if (GLYPH_TYPES.has(typeId)) return 'glyph';
	if (typeId in RANGE_MARKER_LABELS) return 'range-marker';
	if (TOKENS.has(typeId)) return 'token';
	return 'fallback';
}

// ---------------------------------------------------------------------------
// 文字列ユーティリティ

const XML_ESCAPES: Readonly<Record<string, string>> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

function esc(s: string): string {
	return s.replace(/[&<>"']/g, (c) => XML_ESCAPES[c] ?? c);
}

/** 小数 2 桁に丸めた数値文字列 */
function n(v: number): string {
	const r = Math.round(v * 100) / 100;
	return Object.is(r, -0) ? '0' : String(r);
}

function rgb(c: StratBoardColor): string {
	return `rgb(${c.r},${c.g},${c.b})`;
}

/** 透明度 0〜100（0 = 不透明）→ SVG の opacity 0〜1 */
export function transparencyToOpacity(transparency: number): number {
	return Math.min(1, Math.max(0, 1 - transparency / 100));
}

function scale(o: StratBoardObject): number {
	return Math.max(o.size, 1) / 100;
}

/** 図形の下に置く短いラベル（縁取り付きで背景に埋もれないようにする） */
function label(x: number, y: number, text: string, size: number, fill = '#fff', fontFamily?: string): string {
	const font = fontFamily === undefined ? '' : ` font-family="${esc(fontFamily)}"`;
	return `<text x="${n(x)}" y="${n(y)}" font-size="${n(size)}"${font} fill="${fill}" text-anchor="middle" dominant-baseline="central" stroke="#000" stroke-width="${n(size / 5)}" stroke-opacity="0.6" paint-order="stroke">${esc(text)}</text>`;
}

// ---------------------------------------------------------------------------
// 種別カテゴリごとの描画（戻り値は <g> の中身）

/** 描画関数に渡す文脈: このオブジェクト専用の id 接頭辞（グラデーションなどの定義に使う） */
interface DrawContext {
	uid: string;
}

const deg2rad = (d: number) => (d * Math.PI) / 180;

/**
 * 範囲系の色: ゲーム内の橙（AOE_BASE_COLOR）にオブジェクトの色を乗算する。
 * 実例（テストベクタ 3）の扇は色フィールドが白 (255, 255, 255) で、ゲーム内では橙に見えるため、
 * 色フィールドは「基本色に掛ける色味」と解釈した（白以外の実例はなく、乗算かどうかは未校正）。
 */
function aoeColor(c: StratBoardColor): { r: number; g: number; b: number } {
	return {
		r: Math.round((AOE_BASE_COLOR.r * c.r) / 255),
		g: Math.round((AOE_BASE_COLOR.g * c.g) / 255),
		b: Math.round((AOE_BASE_COLOR.b * c.b) / 255),
	};
}

/**
 * 放射グラデーションの節点: [半径に対する位置, 白へ寄せる割合（0 = 基本色）, 不透明度]。
 * 円形範囲・扇形（AOE_GRADIENT_STOPS）: テストベクタ 6 の円形範囲（#12）とテストベクタ 5 の扇形（#17）を、中心（要）から
 * 外へ 1 ボード px 刻みで全方向平均した色（背景 (75, 75, 75) との合成から不透明度を逆算）で決めた（2026-12-05）。2 つは同じ形だった:
 *   中心〜0.57R は一様で不透明度 ≈ 0.23（実測 (115, 91, 62)）、0.65R 0.33、0.73R 0.43、0.81R 0.58、0.89R 0.79、0.94R 0.92、
 *   0.97R で黄みの明るい縁が始まり（(249, 177, 62)）、0.985R (250, 210, 92)、外縁 (247, 217, 177)（白へ 0.65 寄せた色）。
 * 変更前（中心 0.3 → 0.6R 0.5 → 0.9R 0.75 → 外縁だけ白へ 0.45）は内側が濃すぎ、明るい縁が細く暗かった。
 */
type GradientStop = readonly [offset: number, lighten: number, opacity: number];
const AOE_GRADIENT_STOPS: ReadonlyArray<GradientStop> = [
	[0, 0, 0.23],
	[0.57, 0, 0.23],
	[0.65, 0, 0.33],
	[0.73, 0, 0.43],
	[0.81, 0, 0.58],
	[0.89, 0, 0.79],
	[0.94, 0, 0.92],
	[0.955, 0, 1],
	[0.97, 0.15, 1],
	[0.985, 0.3, 0.97],
	[1, 0.65, 0.95],
];
/**
 * 距離減衰（16）の範囲: 同じ方法（テストベクタ 5 の #13、半径 61.94）で測ると、内側はほぼ完全に透けていて（0.4〜0.73R で背景のまま）、
 * 0.81R 0.07、0.89R 0.37、0.94R 0.66 と縁の手前で急に濃くなり、0.97R〜外縁が明るい縁（(252, 215, 112)）だった。
 */
const PROXIMITY_GRADIENT_STOPS: ReadonlyArray<GradientStop> = [
	[0, 0, 0],
	[0.73, 0, 0],
	[0.81, 0, 0.07],
	[0.89, 0, 0.37],
	[0.94, 0, 0.66],
	[0.965, 0.15, 0.95],
	[0.985, 0.45, 1],
	[1, 0.65, 0.9],
];

/**
 * 範囲系の塗り（放射グラデーション）の定義。中心（扇なら要）で薄く、外縁に向かって濃くなり、外縁は明るい縁取りになる。
 * 座標は参照する要素のユーザー座標系。ドーナツはスクショでグラデーションがなかったため使わない（drawDonutAoe）。
 */
function aoeGradient(id: string, color: StratBoardColor, cx: number, cy: number, r: number, stops = AOE_GRADIENT_STOPS): string {
	const c = aoeColor(color);
	const mix = (v: number, k: number) => Math.round(v + (255 - v) * k);
	return (
		`<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${n(cx)}" cy="${n(cy)}" r="${n(r)}">` +
		stops.map(([at, k, op]) => `<stop offset="${at}" stop-color="rgb(${mix(c.r, k)},${mix(c.g, k)},${mix(c.b, k)})" stop-opacity="${op}"/>`).join('') +
		`</radialGradient>`
	);
}

/**
 * 円形範囲（種別 9）: 中心 (x, y)、半径 = サイズ% × 2.475 px（サイズ 100% で半径 247.5 px）。
 * テストベクタ 5・6 で実測（サイズ 50 で外縁の半径 123.84 / 123.85、中心 = 格納座標）。パラメータ A/B/C は実例ですべて 0。
 * 見た目（中心が薄く外縁が濃い橙の放射グラデーション + 明るい縁）はスクショと同じ傾向。
 */
function drawCircleAoe(o: StratBoardObject, ctx: DrawContext): string {
	const r = AOE_RADIUS_PER_100 * scale(o);
	const g = `${ctx.uid}-fill`;
	return `<defs>${aoeGradient(g, o.color, o.x, o.y, r)}</defs><circle cx="${n(o.x)}" cy="${n(o.y)}" r="${n(r)}" fill="url(#${g})"/>`;
}

/** 扇形のピボットの補正（R 単位）。FAN_PIVOT_CORRECTIONS の実測値を弧の角度で線形補間する（範囲外は端の値） */
function fanPivotCorrection(span: number): [number, number] {
	const t = FAN_PIVOT_CORRECTIONS;
	const first = t[0];
	const last = t[t.length - 1];
	if (span <= first[0]) return [first[1], first[2]];
	if (span >= last[0]) return [last[1], last[2]];
	for (let i = 1; i < t.length; i++) {
		const [s1, x1, y1] = t[i];
		if (span <= s1) {
			const [s0, x0, y0] = t[i - 1];
			const f = (span - s0) / (s1 - s0);
			return [x0 + (x1 - x0) * f, y0 + (y1 - y0) * f];
		}
	}
	return [last[1], last[2]];
}

/**
 * 扇形の格納座標（ピボット）の、要から見た位置（未回転・R = 1 の単位）。
 * 未回転の扇（0° = 上から時計回りに span 度）の外接矩形の中心に、実測の補正（fanPivotCorrection）を加える。
 */
function fanPivot(span: number): [number, number] {
	const xs = [0];
	const ys = [0];
	const add = (deg: number) => {
		xs.push(Math.sin(deg2rad(deg)));
		ys.push(-Math.cos(deg2rad(deg)));
	};
	add(0);
	add(span);
	for (const q of [90, 180, 270]) if (q < span) add(q);
	const [dx, dy] = fanPivotCorrection(span);
	return [(Math.min(...xs) + Math.max(...xs)) / 2 + dx, (Math.min(...ys) + Math.max(...ys)) / 2 + dy];
}

/**
 * 扇形範囲（種別 10）。テストベクタ 3・5 のゲーム内スクショで実測した解釈（docs/specs/01-strategy-board.md）:
 *   - 半径 R = サイズ% × 2.475 px。弧の角度 = パラメータ A（度。0 以下なら 90° とみなす）。テストベクタ 5 で A = 90 の扇が
 *     角度 0 で上から右へ 90° 開くことを確認した。
 *   - 扇は角度 θ の方向（0° = 上、時計回り）から時計回りに弧の角度ぶん開く（θ は扇の中心線ではなく片側の辺）。
 *   - 格納座標 (x, y) は要（広がり始める点）ではなく、未回転の扇の外接矩形の中心付近（fanPivot）。
 *     回転・反転はこの点を軸にかかる。
 *   - flags の 2 / 4 のビットを左右 / 上下の反転とみなす（実例は 7 = 両方 = 180° 回転のみで、片方だけの場合は未校正）。
 */
function drawFanAoe(o: StratBoardObject, ctx: DrawContext): string {
	const R = FAN_RADIUS_PER_100 * scale(o);
	const span = o.paramA > 0 ? Math.min(o.paramA, 360) : 90;
	const g = `${ctx.uid}-fill`;
	if (span >= 360) {
		return `<defs>${aoeGradient(g, o.color, o.x, o.y, R)}</defs><circle cx="${n(o.x)}" cy="${n(o.y)}" r="${n(R)}" fill="url(#${g})"/>`;
	}
	// 未回転の扇: 要 = 原点、0° = 上 (0, -R) から時計回りに span 度
	const p1 = [R * Math.sin(deg2rad(span)), -R * Math.cos(deg2rad(span))];
	const large = span > 180 ? 1 : 0;
	const d = `M0 0 L0 ${n(-R)} A${n(R)} ${n(R)} 0 ${large} 1 ${n(p1[0])} ${n(p1[1])} Z`;
	return `<defs>${aoeGradient(g, o.color, 0, 0, R)}</defs><path d="${d}" transform="${fanTransform(o, span, R)}" fill="url(#${g})"/>`;
}

/**
 * 扇形（未回転・要 = 原点）を格納座標へ置く transform。ピボット（fanPivot）を (x, y) に合わせ、
 * そこを軸に角度・反転（flags の 2 / 4）をかける。
 */
function fanTransform(o: StratBoardObject, span: number, R: number): string {
	const [px, py] = fanPivot(span);
	const fx = (o.flags & 2) !== 0 ? -1 : 1;
	const fy = (o.flags & 4) !== 0 ? -1 : 1;
	return `translate(${n(o.x)} ${n(o.y)}) rotate(${n(o.angle)}) scale(${fx} ${fy}) translate(${n(-px * R)} ${n(-py * R)})`;
}

/**
 * 直線範囲（種別 1）: (x, y) を中心とした矩形を角度方向（0° = 上、時計回り。未校正）に向ける。
 * 長さ = パラメータ A（px、0 以下なら 200）、幅 = パラメータ B（px、0 以下なら 40）、どちらもサイズ% を掛ける。未校正（実例がない）。
 */
function drawLineAoe(o: StratBoardObject): string {
	const s = scale(o);
	const len = (o.paramA > 0 ? o.paramA : 200) * s;
	const w = (o.paramB > 0 ? o.paramB : 40) * s;
	const c = aoeColor(o.color);
	const fill = `rgb(${c.r},${c.g},${c.b})`;
	return `<rect x="${n(o.x - w / 2)}" y="${n(o.y - len / 2)}" width="${n(w)}" height="${n(len)}" transform="rotate(${n(o.angle)} ${n(o.x)} ${n(o.y)})" fill="${fill}" fill-opacity="0.5" stroke="${fill}" stroke-opacity="0.9" stroke-width="1.5"/>`;
}

/**
 * ドーナツ範囲（種別 17）。テストベクタ 5（サイズ 50、A = 360、B = 50、透明度 30）のスクショで実測:
 *   - 外円の半径 = 円形範囲と同じ（サイズ% × 2.475 px。外縁の半値で実測 123.58 @ サイズ 50）。中心 = 格納座標。
 *   - 内円の半径 = パラメータ B × サイズ%（実測 24.5〜24.8、内縁の半値で 24.75 @ B = 50・サイズ 50）。サイズ 50 の例しかないため、
 *     「B × サイズ%」と「B ÷ 2（サイズに依らない）」の区別は未確定。B が 0 以下なら外円の 50%（仮置き）。
 *   - パラメータ A = 弧の角度（度）とみなす（実例は 360 = 全周のみ）。360 未満は扇形と同じ配置（片側の辺 = 角度、
 *     格納座標 = 外接矩形の中心付近）の欠けた輪で描くが、未校正。
 *   - 塗りはグラデーションのない一様な橙（スクショで内側から外縁まで同じ色。透明度 30 を除くと ≈ (254, 144, 32)）。
 */
function drawDonutAoe(o: StratBoardObject): string {
	const s = scale(o);
	const R = AOE_RADIUS_PER_100 * s;
	const r = Math.min(o.paramB > 0 ? o.paramB * s : R * 0.5, R * 0.99);
	const span = o.paramA > 0 ? Math.min(o.paramA, 360) : 360;
	const c = aoeColor(o.color);
	const fill = `fill="rgb(${c.r},${c.g},${c.b})"`;
	if (span >= 360) {
		const ring = (rad: number) => `M${n(o.x + rad)} ${n(o.y)} A${n(rad)} ${n(rad)} 0 1 0 ${n(o.x - rad)} ${n(o.y)} A${n(rad)} ${n(rad)} 0 1 0 ${n(o.x + rad)} ${n(o.y)} Z`;
		return `<path d="${ring(R)} ${ring(r)}" fill-rule="evenodd" ${fill}/>`;
	}
	// 欠けた輪（未回転: 0° = 上から時計回りに span 度）
	const pt = (rad: number, deg: number) => `${n(rad * Math.sin(deg2rad(deg)))} ${n(-rad * Math.cos(deg2rad(deg)))}`;
	const large = span > 180 ? 1 : 0;
	const d = `M${pt(R, 0)} A${n(R)} ${n(R)} 0 ${large} 1 ${pt(R, span)} L${pt(r, span)} A${n(r)} ${n(r)} 0 ${large} 0 ${pt(r, 0)} Z`;
	return `<path d="${d}" transform="${fanTransform(o, span, R)}" ${fill}/>`;
}

/**
 * General Marker（種別 11）: 幅・高さ・透明度・色・角度を変えられる長方形の範囲（オーナー情報）。
 * テストベクタ 5 で実測: A = B = 50・サイズ 100 の正方形が 50.0 × 50.0、中心 = 格納座標、色フィールド (255, 128, 0) が
 * そのままの色の一様な塗り（縁取りなし）で見えた（範囲系の橙を掛けない）。
 * 幅 = A px、高さ = B px（A = B の例しかなく、対応は未確定）× サイズ%（サイズ 100 の例しかなく、効き方は未確定）。
 * 角度は中心を軸に回す（0° = 未回転、時計回りが正。実例は 0° のみで未確認）。
 */
function drawGeneralMarker(o: StratBoardObject): string {
	const s = scale(o);
	const w = Math.max(o.paramA, 0) * s;
	const h = Math.max(o.paramB, 0) * s;
	const rot = o.angle === 0 ? '' : ` transform="rotate(${n(o.angle)} ${n(o.x)} ${n(o.y)})"`;
	return `<rect x="${n(o.x - w / 2)}" y="${n(o.y - h / 2)}" width="${n(w)}" height="${n(h)}"${rot} fill="${rgb(o.color)}"/>`;
}

// ---------------------------------------------------------------------------
// グリフ（legend.jpg = テストベクタ 4 の公式アイコン見本を簡略化した SVG）
//
// 各グリフはサイズ 100%・(0, 0) 中心のローカル座標（単位 = ボード px）で組み、
// translate(x y) rotate(角度) scale(サイズ%) で配置する。寸法は見本のスクショ（ボード 1 px = 画面 1.798 px）から測った。
// 色はゲーム内の固定色。オブジェクトの色フィールド（実例はすべて白）は使わない。

function place(o: StratBoardObject, body: string): string {
	const rot = o.angle === 0 ? '' : ` rotate(${n(o.angle)})`;
	return `<g transform="translate(${n(o.x)} ${n(o.y)})${rot} scale(${n(scale(o))})">${body}</g>`;
}

/** 発光風の線: 太く薄い下地（glow）の上に本体の線を重ねる */
function neon(shape: string, color: string, glow: string, width: number, glowWidth = width * 3): string {
	return (
		`<g fill="none" stroke-linecap="round" stroke-linejoin="round">` +
		`<g stroke="${glow}" stroke-opacity="0.45" stroke-width="${n(glowWidth)}">${shape}</g>` +
		`<g stroke="${color}" stroke-width="${n(width)}">${shape}</g>` +
		`</g>`
	);
}

/** グリフ用の小さな番号 */
function glyphNumber(x: number, y: number, text: string, size: number, fill: string, edge: string): string {
	return `<text x="${n(x)}" y="${n(y)}" font-size="${n(size)}" font-family="Arial, Helvetica, sans-serif" font-weight="bold" fill="${fill}" text-anchor="middle" dominant-baseline="central" stroke="${edge}" stroke-width="${n(size * 0.16)}" paint-order="stroke">${esc(text)}</text>`;
}

/** 攻撃 1〜8: 金の六角形（左右が頂点）+ 番号 + 左下の小さな札。見本で幅 24・高さ 25 px（サイズ 100%） */
function glyphAttack(num: number): string {
	const cx = 1;
	const cy = -2;
	const r = 10.5;
	const hex = [0, 60, 120, 180, 240, 300].map((a) => `${n(cx + r * Math.cos(deg2rad(a)))},${n(cy + r * Math.sin(deg2rad(a)))}`).join(' ');
	return (
		`<polygon points="${hex}" fill="#000" fill-opacity="0.25"/>` +
		`<path d="M-4.2 7.1 L-6.6 9.4" stroke="#ffe2a0" stroke-width="2.5"/>` +
		`<rect x="-9.6" y="6.4" width="6" height="6" rx="1.6" fill="#fdebc0" stroke="#ff9a1a" stroke-opacity="0.6" stroke-width="1"/>` +
		neon(`<polygon points="${hex}"/>`, '#ffe2a0', '#ff8c1a', 1.6) +
		glyphNumber(cx, cy, String(num), 10, '#fff6e0', '#b0700f')
	);
}

/** 足止め 1〜3: 紫の鎖（細長い輪 2 つ + つなぎ）+ 右上の番号。見本で幅 21・高さ 29 px */
function glyphBind(num: number): string {
	const link = (cx: number, cy: number, len: number, w: number, angle: number) =>
		`<rect x="${n(cx - len / 2)}" y="${n(cy - w / 2)}" width="${n(len)}" height="${n(w)}" rx="${n(w / 2)}" transform="rotate(${angle} ${n(cx)} ${n(cy)})"/>`;
	const shape = link(-3.5, -7.5, 14, 6.5, 55) + link(1, 8.5, 16, 6.5, 25) + link(0, 0.5, 9, 4, -35);
	return neon(shape, '#f0d4ff', '#a44fe0', 1.4) + glyphNumber(8, -9, String(num), 9, '#f8ecff', '#6a2a9a');
}

/** 禁止 1〜2: 桃色の禁止マーク（円 + 斜線）+ 左上の番号。見本で円の半径 8.5 px */
function glyphIgnore(num: number): string {
	const shape = `<circle cx="0.7" cy="3.2" r="8.5"/><path d="M-5.3 9.2 L6.7 -2.8"/>`;
	return neon(shape, '#ff9aac', '#ff2a50', 1.9) + glyphNumber(-7.5, -7, String(num), 9, '#ffe0e5', '#9a1a30');
}

/**
 * 図形記号 □ ○ ＋ △（種別 75〜78）: 水色のネオン管風の多重線。テストベクタ 4（サイズ 100）を 1 ボード px あたり 21.6 画面 px に
 * 拡大して線の中心を読み取った（2026-12-05 再測）:
 *   - □: 角丸の正方形 3 重。半辺 10.6（角の丸み 3）/ 7.0 / 3.9。
 *   - ○: 円 3 重。半径 11.0 / 8.5 / 5.4。外側と中間の輪は真上と真下が小さく途切れる。
 *   - ＋: 外枠の十字（縦の腕の半幅 3.4・横の腕の半幅 4.3・先端 ±11.8）+ 内枠の十字（1.4 / 1.9・先端 ±9.0）+ 中央の十字線（±8.6）。
 *   - △: 頂点が上の正三角形 3 重（外接矩形の中心付近 = 格納座標）。外: 頂点 y −10.9・底辺 y 11.2、中: −8.7 / 7.9、内: −1.5 / 4.3。
 *     外側の三角は底辺の中央が小さく途切れる。
 * 変更前（□ 9.5 / 7 / 3.8、○ 9.5 / 7 / 3.8、＋ 先端 10 の 1 重 + 十字線、△ 高さ 17.25）は外側の線が 1〜2 px 小さく、
 * ＋ の内枠と △ の大きさが実物と違っていた。
 */
function glyphShape(typeId: number): string {
	let shape: string;
	switch (typeId) {
		case 75:
			shape = `<rect x="-10.6" y="-10.6" width="21.2" height="21.2" rx="3"/><rect x="-7" y="-7" width="14" height="14" rx="1.5"/><rect x="-3.9" y="-3.9" width="7.8" height="7.8" rx="0.8"/>`;
			break;
		case 76:
			// 上下の切れ目（幅 ≈ 1.2）: 右端（0°）から時計回りに、真下と真上の手前で線を切る
			shape = [11, 8.5]
				.map((r) => {
					const q = (Math.PI * r) / 2;
					return `<circle r="${r}" stroke-dasharray="${n(2 * q - 1.2)} 1.2" stroke-dashoffset="${n(q - 0.6)}"/>`;
				})
				.join('') + `<circle r="5.4"/>`;
			break;
		case 77: {
			const plus = (a: number, b: number, e: number) =>
				[[-a, -e], [a, -e], [a, -b], [e, -b], [e, b], [a, b], [a, e], [-a, e], [-a, b], [-e, b], [-e, -b], [-a, -b]].map((p) => p.join(',')).join(' ');
			shape = `<polygon points="${plus(3.4, 4.3, 11.8)}"/><polygon points="${plus(1.4, 1.9, 9)}"/><path d="M0 -8.6 L0 8.6 M-8.6 0 L8.6 0"/>`;
			break;
		}
		default: {
			// 頂点 y と底辺 y から正三角形の頂点を求める（高さ h、半幅 h / √3）
			const tri = (top: number, base: number) => {
				const hw = (base - top) / Math.sqrt(3);
				return `0,${n(top)} ${n(hw)},${n(base)} ${n(-hw)},${n(base)}`;
			};
			// 外側は底辺の中央（頂点 → 右下 → 底辺の順に辺 1 本 + 半辺の位置）に幅 1.2 の切れ目
			const hw = (11.2 + 10.9) / Math.sqrt(3);
			const side = 2 * hw;
			shape =
				`<polygon points="${tri(-10.9, 11.2)}" stroke-dasharray="${n(3 * side - 1.2)} 1.2" stroke-dashoffset="${n(2 * side - hw - 0.6)}"/>` +
				`<polygon points="${tri(-8.7, 7.9)}"/><polygon points="${tri(-1.5, 4.3)}"/>`;
		}
	}
	return neon(shape, '#d4f7ff', '#2aa8ff', 1.1, 3.8);
}

/**
 * 強化（113）/ 弱体（114）: 青 / 赤の角を落とした四角 + 人型。見本で約 21 px 四方。
 * 人型は白ではなく暗い影絵（強化 = 濃紺、弱体 = 暗い赤）に明るい縁取り（2026-12-05 再確認。強化は両腕を上げて力こぶを作る姿、
 * 弱体は頭を抱えてうずくまる姿）。姿勢の細部は単純な図形で近似している。
 */
function glyphEffect(typeId: number, gradId: string): string {
	const buff = typeId === 113;
	const pts = buff ? '-10,-6 -6,-10 6,-10 10,-6 10,10 -10,10' : '-10,-10 10,-10 10,6 6,10 -6,10 -10,6';
	const [c0, c1] = buff ? ['#5ab8ec', '#1d5f94'] : ['#e8503c', '#8a1a14'];
	const [dark, rim] = buff ? ['#0e2236', '#8ae6ff'] : ['#2a0806', '#ff7060'];
	const paint = `fill="${dark}" stroke="${rim}" stroke-width="0.6" stroke-linejoin="round"`;
	const figure = buff
		? `<path d="M-6.5 -7.5 Q-7.5 -0.5 -2.5 -0.2 L2.5 -0.2 Q7.5 -0.5 6.5 -7.5 L4.6 -7.2 Q5 -2.8 2.4 -2.6 L-2.4 -2.6 Q-5 -2.8 -4.6 -7.2 Z" ${paint}/>` +
			`<path d="M-3 -1 L3 -1 L4.5 10 L-4.5 10 Z" ${paint}/><circle cx="0" cy="-4" r="2.3" ${paint}/>`
		: `<path d="M-6 9.5 L-4 3 Q-3.5 -1 0 -1.5 L3.5 -2 Q6 1 4 4 L6 9.5 L3.5 9.5 L2 5.5 L-1.5 5.5 L-3.5 9.5 Z" ${paint}/>` +
			`<circle cx="-1" cy="-4.5" r="2.4" ${paint}/><path d="M-3.5 -1 Q-5.5 -4 -3 -6.5" fill="none" stroke="${rim}" stroke-width="1.2" stroke-linecap="round"/>`;
	return (
		`<defs><linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c0}"/><stop offset="1" stop-color="${c1}"/></linearGradient></defs>` +
		`<polygon points="${pts}" fill="url(#${gradId})" stroke="#111" stroke-width="1.3" stroke-linejoin="round"/>` +
		figure
	);
}

/** 台座（色付きの楕円）。見本で中心は格納座標の 16 px 下、横半径 17.5・縦半径 6 px */
function pedestal(color: string): string {
	return `<ellipse cx="0" cy="16" rx="17.5" ry="6" fill="${color}" fill-opacity="0.75"/><ellipse cx="0" cy="16" rx="11" ry="3.6" fill="#fff" fill-opacity="0.18"/>`;
}

/** ロックオン系の機構アイコン（種別 131〜134）。見本: 赤 = 炎状、青 = 棘玉、紫 = 短剣、緑 = 結晶 */
function glyphMechanic(typeId: number): string {
	switch (typeId) {
		case 131: {
			const pts = '0,-21 4,-12 2.5,-9 9,-11.5 8,-3 3,-1 1.5,6 0,15 -1.5,6 -3,-1 -8,-3 -9,-11.5 -2.5,-9 -4,-12';
			return pedestal('#e8607e') + `<polygon points="${pts}" fill="#8a1e10" stroke="#ff8a3a" stroke-width="1.3" stroke-linejoin="round"/><path d="M0 -15 L0 9" stroke="#ffb070" stroke-width="1" stroke-opacity="0.8"/>`;
		}
		case 132: {
			// 2026-12-05 再測（中心からの全方向平均の色）: 白い芯（半径 ≈ 1.5、3 まで光る）、濃い青緑の円盤の中に明るい水色の輪（半径 ≈ 6）、
			// 円盤の縁の水色の輪（半径 ≈ 11.8）、外側の半径 ≈ 14〜20 に 8 本の棘。変更前は円盤の半径 9・芯の半径 4.2 で小さく、内側の輪がなかった。
			const spikes = [0, 1, 2, 3, 4, 5, 6, 7]
				.map((i) => {
					const a = deg2rad(i * 45 + 22.5);
					const p = (r: number, da: number) => `${n(r * Math.cos(a + da))},${n(r * Math.sin(a + da))}`;
					return `<polyline points="${p(14, 0)} ${p(17, 0.12)} ${p(17.5, -0.1)} ${p(20.5, 0.05)}"/>`;
				})
				.join('');
			return (
				neon(spikes, '#4fc8ff', '#1a8cff', 1.4, 3.2) +
				`<circle r="12.3" fill="#0a2836" stroke="#2fb4d0" stroke-width="1.4"/>` +
				`<circle r="6" fill="none" stroke="#3cc8e8" stroke-opacity="0.4" stroke-width="2.6"/>` +
				`<circle r="6" fill="none" stroke="#5fe0ff" stroke-width="1"/>` +
				`<circle r="3" fill="#c8f4ff" fill-opacity="0.5"/><circle r="1.6" fill="#ffffff"/>`
			);
		}
		case 133:
			// 刃は短剣形（2026-12-05 再測: 首 ±2.2 @ y −6 から広がり、y −0.5 で ±4.8、先端 y 15）。目は塗りではなく輪郭だけ
			return (
				pedestal('#7b35c8') +
				`<path d="M-10 -8.5 Q-11 -20 0 -20 Q11 -20 10 -8.5 Q5.5 -7.5 2.2 -6 L3.5 -3 L4.8 -0.5 L3.5 4 L1.2 9 L0 15 L-1.2 9 L-3.5 4 L-4.8 -0.5 L-3.5 -3 L-2.2 -6 Q-5.5 -7.5 -10 -8.5 Z" fill="#2a0e52" stroke="#c08af5" stroke-width="1.2" stroke-linejoin="round"/>` +
				`<ellipse cx="-4.3" cy="-13.5" rx="2.6" ry="3.2" fill="none" stroke="#c08af5" stroke-width="1"/><ellipse cx="4.3" cy="-13.5" rx="2.6" ry="3.2" fill="none" stroke="#c08af5" stroke-width="1"/>`
			);
		default:
			// 結晶は暗い緑（上が黒に近く下ほど明るい）に黄緑の縁（2026-12-05 再確認。変更前は明るすぎた）
			return (
				pedestal('#33b85a') +
				`<polygon points="-2,-16 6,-13 10.5,-1 7,10 -3,11.5 -9,0 -8,-10" fill="#0f4a1a" stroke="#c4ffbc" stroke-width="1.1" stroke-linejoin="round"/>` +
				`<polygon points="-3,0 7,-1 7,10 -3,11.5 -9,0" fill="#2a8a3a" fill-opacity="0.45"/>`
			);
	}
}

function drawGlyph(o: StratBoardObject, ctx: DrawContext): string {
	const t = o.typeId;
	const num = ATTACK_NUMBERS[t];
	if (num !== undefined) return place(o, glyphAttack(num));
	if (t >= 70 && t <= 72) return place(o, glyphBind(t - 69));
	if (t === 73 || t === 74) return place(o, glyphIgnore(t - 72));
	if (t >= 75 && t <= 78) return place(o, glyphShape(t));
	if (t === 113 || t === 114) return place(o, glyphEffect(t, `${ctx.uid}-fx`));
	return place(o, glyphMechanic(t));
}

/** 頭割り（種別 14）: glyphStack() を他のギミック予兆アイコンと同じく「サイズ 50 のボード px」の座標で組んで配置する */
function drawStack(o: StratBoardObject): string {
	return gimmick(o, glyphStack());
}

// ---------------------------------------------------------------------------
// ギミック予兆アイコン（視線・連続頭割り・距離減衰・タンクバスター・ノックバック・塔・対象・移動円）
//
// テストベクタ 5（すべてサイズ 50・角度 0）のスクショから、デコード座標に対応する領域を切り出して形・色・向きを実測した
// （1 ボード px = 3.2 画像 px）。各グリフは「サイズ 50 のときのボード px」の座標（格納座標 = 原点、角度 0 の向き）で組み、
// gimmick() でサイズ 100% の 2 倍に直してから place() で配置する（角度・サイズ% は他のアイコンと同じくかける）。
// 色はゲーム内の固定色で、オブジェクトの色フィールド（実例はすべて白）は使わない。発光はぼかしの代わりに、太く薄い下地の線で近似する。
// 根拠の詳細は docs/specs/01-strategy-board.md「ギミック予兆アイコンの照合」。

/** グリフの座標を実測したときのサイズ%（座標はこのサイズでのボード px） */
const GIMMICK_MEASURED_SIZE = 50;

function gimmick(o: StratBoardObject, body: string): string {
	return place(o, `<g transform="scale(${n(100 / GIMMICK_MEASURED_SIZE)})">${body}</g>`);
}

/**
 * 端を縦に切った V 字（下向き）の多角形の頂点列: 上の縁が (−h, yt) → (0, yt + d) → (h, yt)、縦の厚み t。
 * d を負にすると上向きの V（山形）になる。
 */
function veePoints(h: number, yt: number, d: number, t: number): string {
	const pts: ReadonlyArray<readonly [number, number]> = [[-h, yt], [0, yt + d], [h, yt], [h, yt + t], [0, yt + d + t], [-h, yt + t]];
	return pts.map(([x, y]) => `${n(x)},${n(y)}`).join(' ');
}

/** 画面の角度（0° = 右、時計回り）で a0 → a1 へ時計回りに進む半径 r の円弧の path */
function arcPath(r: number, a0: number, a1: number): string {
	const [x0, y0] = polar(r, a0);
	const [x1, y1] = polar(r, a1);
	return `M${n(x0)} ${n(y0)} A${n(r)} ${n(r)} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${n(x1)} ${n(y1)}`;
}

/**
 * 視線（13）: 赤い縁の切れ長の目（黒っぽい瞳孔部 + 白く光る瞳）と、周りに放射状に伸びる桃色の細い棘。
 * 実測: 目の端 x ±20.5、上下の縁 −8.2 / +9.0、瞳の半径 ≈ 3.3（赤い発光付き）、棘は半径 8 前後から 18〜24、
 * 左右の 2 本だけ長く ≈ 30 まで（外接矩形 60 × 46 と一致）。
 */
function glyphGaze(): string {
	const long = [0, 180];
	const others = [-160, -140, -120, -100, -80, -60, -40, -20, 20, 40, 60, 80, 100, 120, 140, 160];
	const spike = (a: number, len: number, w: number) => {
		const [tx, ty] = polar(len, a);
		const [lx, ly] = polar(8, a - w);
		const [rx, ry] = polar(8, a + w);
		return `<polygon points="${n(lx)},${n(ly)} ${n(tx)},${n(ty)} ${n(rx)},${n(ry)}"/>`;
	};
	const spikes = [...long.map((a) => spike(a, 30, 4)), ...others.map((a, i) => spike(a, i % 2 === 0 ? 23 : 18.5, 6))].join('');
	const eye = 'M-20.5 0.3 Q0 -15.5 20.5 0.3 Q0 16.5 -20.5 0.3 Z';
	return (
		`<circle r="17" fill="#e0307a" fill-opacity="0.16"/>` +
		`<g fill="#e8389a" fill-opacity="0.85">${spikes}</g>` +
		`<path d="${eye}" fill="#2a0810" stroke="#e8204a" stroke-width="1.8" stroke-linejoin="round"/>` +
		`<circle r="6.2" fill="#ff2a20" fill-opacity="0.45"/><circle r="4.6" fill="#ff4a30" fill-opacity="0.6"/>` +
		`<circle r="3.3" fill="#fffaf5"/>`
	);
}

/**
 * 頭割り（14）: 中心へ向かう 4 方向の 2 連シェブロン（外側が黄、内側が白。端は縦に切れ、赤橙の縁取りと発光）+
 * 中央の下向きの 2 連の「矢じり」（腕が先へ向かって細くなる黄色のくさび形。縦に 2 つ重なる）。同心円はない。
 * テストベクタ 5 の #14（サイズ 50）を列ごとに黄・白の画素の範囲で実測（2026-12-05）:
 *   黄: 半幅 8.1、端の上縁 −26.9、中央の上縁 −21.6（深さ 5.3）、縦の厚み 3.0。白: 半幅 7.2、端の上縁 −21.0、深さ 5.3、厚み 2.9。
 *   中央の矢じり: 上 = 先端 (±5.2, −4.9)・中央の上縁 −2.3・下端 0.2、下 = 先端 (±5.3, −1.6)・中央の上縁 0.9・下端 4.1。
 *   色: 黄 ≈ (255, 210, 95)、白 ≈ (252, 252, 235)、縁取り ≈ (240, 72, 10)。
 * 変更前（テストベクタ 3 の目視による「半幅 53 の単位系」の線画）は、シェブロンが浅く（深さ 5.5 / 半幅 8.5）端が斜めに切れ、
 * 中央が太い線の小さな V 字で、実物の形と違っていた。連続頭割り（106）とは、シェブロンが 2 連で同心円がない点で描き分ける。
 */
function glyphStack(): string {
	const chevrons = [
		[8.1, -26.9, 5.3, 3.0, '#ffd25f'],
		[7.2, -21.0, 5.3, 2.9, '#fcfaeb'],
	] as const;
	const arm = (paint: (c: string) => string) => chevrons.map(([h, yt, d, t, c]) => `<polygon points="${veePoints(h, yt, d, t)}"${paint(c)}/>`).join('');
	const arms = (inner: string) => [0, 90, 180, 270].map((a) => `<g transform="rotate(${a})">${inner}</g>`).join('');
	const darts = ['-5.2,-4.9 0,-2.3 5.2,-4.9 0,0.2', '-5.3,-1.6 0,0.9 5.3,-1.6 0,4.1'];
	const center = (paint: string) => darts.map((p) => `<polygon points="${p}"${paint}/>`).join('');
	return (
		`<g fill="#f0480a" stroke-linejoin="round">` +
		`<g stroke="#ff5a14" stroke-opacity="0.35" stroke-width="5">${arms(arm(() => ''))}${center('')}</g>` +
		`<g stroke="#f0480a" stroke-width="2.4">${arms(arm(() => ''))}${center('')}</g>` +
		`</g>` +
		arms(arm((c) => ` fill="${c}"`)) +
		center(` fill="#ffd25f"`)
	);
}

/**
 * 連続頭割り（106）: 中心へ向かう 4 方向の 3 連シェブロン（外側 2 本が黄、最も内側が白、赤橙の縁取りと発光）+
 * 中央の小さな下向きの 2 連シェブロン + 背後の 2 重の同心円（金色の細い縁）。
 * 実測: 腕の先端（外側）27.5、シェブロンの半幅 7.6・深さ 4.7・厚み 3.1・間隔 4.7、白の先端 10.3、同心円の半径 23 / 11.5。
 * 頭割り（14）の「4 方向の 2 連シェブロン」とは、シェブロンが 3 連で同心円がある点で描き分けられている。
 */
function glyphStackMultihit(): string {
	const fills = ['#f8c440', '#f8c440', '#fffaf0'];
	const arm = fills.map((c, k) => `<polygon points="${veePoints(7.6, -27.5 + 4.7 * k, 4.7, 3.1)}" fill="${c}"/>`).join('');
	const outline = fills.map((_, k) => `<polygon points="${veePoints(7.6, -27.5 + 4.7 * k, 4.7, 3.1)}"/>`).join('');
	const arms = (inner: string) => [0, 90, 180, 270].map((a) => `<g transform="rotate(${a})">${inner}</g>`).join('');
	const center = [
		[-4.6, '#f8c440'],
		[-1.4, '#fffaf0'],
	] as const;
	const centerOutline = center.map(([yt]) => `<polygon points="${veePoints(4.5, yt, 2.8, 1.8)}"/>`).join('');
	const centerFill = center.map(([yt, c]) => `<polygon points="${veePoints(4.5, yt, 2.8, 1.8)}" fill="${c}"/>`).join('');
	return (
		`<g fill="none">` +
		`<circle r="21.4" stroke="#000" stroke-opacity="0.16" stroke-width="3"/><circle r="23" stroke="#d8a838" stroke-opacity="0.8" stroke-width="0.6"/>` +
		`<circle r="9.9" stroke="#000" stroke-opacity="0.16" stroke-width="3"/><circle r="11.5" stroke="#d8a838" stroke-opacity="0.8" stroke-width="0.5"/>` +
		`</g>` +
		`<g fill="#e2461a" stroke-linejoin="round">` +
		`<g stroke="#ff5a14" stroke-opacity="0.35" stroke-width="5">${arms(outline)}${centerOutline}</g>` +
		`<g stroke="#e2461a" stroke-width="2.2">${arms(outline)}${centerOutline}</g>` +
		`</g>` +
		arms(arm) +
		centerFill
	);
}

/**
 * 距離減衰（16）の中央のアイコン: 黄色の円盤 + 細い輪 + 斜め 4 方向の橙の弧（太陽状）。範囲の塗り（半径 = 円形範囲の 1/2）の上に置く。
 * 実測: 円盤の半径 ≈ 8.3、輪の半径 13.5（太さ ≈ 0.9）、弧の半径 17.5（太さ ≈ 1.8、各 48°、45° / 135° / 225° / 315° を中心）。
 */
function glyphProximityCore(): string {
	const arcs = [45, 135, 225, 315].map((a) => arcPath(17.5, a - 24, a + 24)).join(' ');
	return (
		`<circle r="11.5" fill="#ff8a1a" fill-opacity="0.35"/>` +
		`<path d="${arcs}" fill="none" stroke="#ff7a10" stroke-opacity="0.3" stroke-width="4"/>` +
		`<path d="${arcs}" fill="none" stroke="#ff7a10" stroke-width="1.8"/>` +
		`<circle r="13.5" fill="none" stroke="#f6b228" stroke-width="0.9"/>` +
		`<circle r="8.3" fill="#ffd23c"/>`
	);
}

/**
 * 距離減衰（プレイヤー）（107）: 範囲の塗りはなく、照準（濃い青の円盤 + 黒の破線の輪 + 白の角括弧 + 中心の赤い光）の周りに、
 * 外向きの水色の三角（青い縁取り）が 3 つ（下・左上・右上）。
 * 実測: 照準の中心 = 格納座標の 4.5 上（三角の外接矩形 x ±27・y −20.2〜+26.4 と赤い光の位置から。実例は 1 件のみ）、
 * 三角の先端は照準の中心から ≈ 31、底辺は ≈ 15（半幅 9.1）、破線の輪の半径 ≈ 10、角括弧の半辺 ≈ 5.5。
 */
function glyphProximityPlayer(): string {
	const tri = `<polygon points="-9.1,15 0,18.5 9.1,15 0,32"/>`;
	const tris = [0, 120, 240].map((a) => `<g transform="rotate(${a})">${tri}</g>`).join('');
	const bracket = (h: number, arm: number) =>
		[-1, 1]
			.flatMap((sx) => [-1, 1].map((sy) => `M${n(sx * h)} ${n(sy * (h - arm))} V${n(sy * h)} H${n(sx * (h - arm))}`))
			.join(' ');
	return (
		`<g transform="translate(0 -4.5)">` +
		`<g stroke-linejoin="round">` +
		`<g fill="none" stroke="#2f7fff" stroke-opacity="0.4" stroke-width="4">${tris}</g>` +
		`<g fill="#d8f7ff" stroke="#2a63c8" stroke-width="1.6">${tris}</g>` +
		`</g>` +
		`<circle r="13" fill="#2f6fe0" fill-opacity="0.3"/><circle r="11.5" fill="#1d3c8c" fill-opacity="0.9"/>` +
		`<circle r="9.8" fill="none" stroke="#0a0a14" stroke-width="1.3" stroke-dasharray="5 2.7"/>` +
		`<circle r="4.2" fill="#ff2a1a" fill-opacity="0.55"/><circle r="2.4" fill="#ff3a20" fill-opacity="0.9"/>` +
		`<path d="${bracket(5.5, 2.2)}" fill="none" stroke="#fff" stroke-width="1.1"/>` +
		`<path d="${bracket(2.2, 0.9)}" fill="none" stroke="#fff" stroke-width="0.6"/>` +
		`</g>`
	);
}

/**
 * タンクバスター（108）: 上・右下・左下の 3 方向に、黒い縞の入った赤い太い弧（各 ≈ 70°）+ 内側の赤い細い輪 +
 * 中心の白い盾形（下向き）と赤い光。実測: 弧の半径 8.2〜12、内側の輪の半径 ≈ 6.6、赤の外接矩形 ≈ 24 × 22。
 */
function glyphTankbuster(): string {
	const bands = [-90, 30, 150].map((a) => arcPath(10.1, a - 35, a + 35)).join(' ');
	return (
		`<g fill="none">` +
		`<path d="${bands}" stroke="#7a0000" stroke-opacity="0.6" stroke-width="5.6"/>` +
		`<path d="${bands}" stroke="#e8141e" stroke-width="3.8"/>` +
		`<path d="${bands}" stroke="#4a0000" stroke-width="3.8" stroke-dasharray="0.7 1.5"/>` +
		`<circle r="6.6" stroke="#d8141e" stroke-width="0.7"/><circle r="5.3" stroke="#6a0a0a" stroke-opacity="0.6" stroke-width="0.5"/>` +
		`</g>` +
		`<circle r="3.8" fill="#ff2020" fill-opacity="0.55"/>` +
		`<polygon points="-2.3,-2.1 0,-0.6 2.3,-2.1 1.4,0.6 0,2.2 -1.4,0.6" fill="#ffe0e6"/>`
	);
}

/**
 * 放射状ノックバック（109）: 中心から外へ向かう 10 方向（0° = 右から 36° ごと）の 2 連シェブロン（外側が白、内側が黄）を、
 * 中心からの距離に応じて小さくしながら 3 段重ね、橙の太い発光でつないだ輪。中央（半径 ≈ 15 まで）は空いている。
 * 実測（右向きの列）: 白の先端 54.4 / 36.5 / 24.3、黄の先端 48 / 31.75 / 20.75、半幅 9.5 / 5.75 / 3.5、発光の外縁 ≈ 58。
 * #29 の「白の部分の幅 140」は、上側の明るいグリッド線（格納座標の 64 上）を白と数えていた誤りで、実際は白 110・発光込み 116。
 */
function glyphRadialKnockback(): string {
	// [黄の先端, 白の先端, 半幅, 深さ, 厚み]（下向きの V として組み、各方向へ回す）
	const tiers: ReadonlyArray<readonly [number, number, number, number, number]> = [
		[48, 53.75, 9.5, 3.86, 2.8],
		[31.75, 36.5, 5.75, 2.9, 2.3],
		[20.75, 24.25, 3.5, 2.0, 1.6],
	];
	const vee = (tip: number, h: number, d: number, t: number) => veePoints(h, tip - d - t / 2, d, t);
	const ray = (paint: (c: string) => string) =>
		tiers.map(([y, w, h, d, t]) => `<polygon points="${vee(y, h, d, t)}"${paint('#f8c448')}/><polygon points="${vee(w, h, d, t)}"${paint('#ffffff')}/>`).join('');
	const rays = (inner: string) => [0, 36, 72, 108, 144, 180, 216, 252, 288, 324].map((a) => `<g transform="rotate(${a - 90})">${inner}</g>`).join('');
	const glow = ray(() => '');
	return (
		`<g fill="#f2660f" stroke-linejoin="round">` +
		`<g stroke="#ff7a1a" stroke-opacity="0.35" stroke-width="9">${rays(glow)}</g>` +
		`<g stroke="#f2660f" stroke-width="4">${rays(glow)}</g>` +
		`</g>` +
		rays(ray((c) => ` fill="${c}"`))
	);
}

/**
 * 直線ノックバック（110）: 上向きの山形シェブロン（クリーム色、橙の発光）を 3 列 × 4 行に並べたもの（角度 0 で上へ吹き飛ばす）。
 * 実測: 列の中心 x 0 / ±34、行の中心 y ±13.3 / ±40、山形の半幅 12.75・先端から腕の端まで 7.5・厚み 4、発光込みの外接矩形 109 × 106。
 * パラメータ A / B（実例は 1 / 1）の意味は未確定で、使わない。
 */
function glyphLinearKnockback(): string {
	const cells = [-34, 0, 34]
		.flatMap((x) => [-40, -13.3, 13.3, 40].map((y) => `<polygon points="${veePoints(12.75, 1.75, -7.5, 4)}" transform="translate(${x} ${y})"/>`))
		.join('');
	return (
		`<g fill="#ff8c1a" stroke-linejoin="round">` +
		`<g stroke="#ff9a2a" stroke-opacity="0.35" stroke-width="12">${cells}</g>` +
		`<g stroke="#ff8c1a" stroke-opacity="0.9" stroke-width="3.5">${cells}</g>` +
		`</g>` +
		`<g fill="#fff7d2">${cells}</g>`
	);
}

/**
 * 塔（111）: 縁ほど濃い赤橙の半透明の円（細い暗い縁取り）+ 中心の白く光る点（黄色の発光）。
 * 実測: 円の外縁の半径 15.5（#29 の「38 × 35」は、上と右で重なっていた円形範囲の明るい縁まで数えていた）、
 * 縁 ≈ (143, 47, 23)、中心の白の半径 ≈ 2.4、黄色の発光 ≈ 6。
 */
function glyphTower(gradId: string): string {
	return (
		`<defs><radialGradient id="${gradId}" cx="0" cy="0" r="15.5" gradientUnits="userSpaceOnUse">` +
		`<stop offset="0" stop-color="#c03008" stop-opacity="0.05"/>` +
		`<stop offset="0.6" stop-color="#c03008" stop-opacity="0.2"/>` +
		`<stop offset="0.9" stop-color="#c8401a" stop-opacity="0.6"/>` +
		`<stop offset="1" stop-color="#d04a1e" stop-opacity="0.8"/>` +
		`</radialGradient></defs>` +
		`<circle r="15.5" fill="url(#${gradId})"/>` +
		`<circle r="15.3" fill="none" stroke="#200800" stroke-opacity="0.7" stroke-width="0.4" stroke-dasharray="0.6 0.6"/>` +
		`<circle r="6" fill="#ffc840" fill-opacity="0.3"/><circle r="4" fill="#ffd870" fill-opacity="0.6"/>` +
		`<circle r="2.4" fill="#fffbe8"/>`
	);
}

/**
 * 対象（112）: 斜め 4 方向に外へ二股に開いた橙の爪（中心の輪から伸びる）+ 上下左右の赤桃色の短い弧 + 内側の黄色の破線の輪。
 * 実測: 爪の先端は中心から ≈ 12（対角線から ±6.9 に開く）、赤桃色の弧の半径 ≈ 7.2（各 ≈ 50°）、黄色の輪の半径 ≈ 5。
 */
function glyphTargeting(): string {
	// 上向きの爪（対角線方向へ回す）
	const claw = 'M-1.2 -5.2 L-2.2 -7 Q-4.5 -7.6 -6.9 -10 Q-3 -9.4 0 -9.2 Q3 -9.4 6.9 -10 Q4.5 -7.6 2.2 -7 L1.2 -5.2 Z';
	const claws = [45, 135, 225, 315].map((a) => `<path d="${claw}" transform="rotate(${a})"/>`).join('');
	const pink = [0, 90, 180, 270].map((a) => arcPath(7.2, a - 25, a + 25)).join(' ');
	const yellow = [0, 90, 180, 270].map((a) => arcPath(5, a - 30, a + 30)).join(' ');
	return (
		`<g stroke-linejoin="round">` +
		`<g fill="none" stroke="#ff4a10" stroke-opacity="0.35" stroke-width="2.5">${claws}</g>` +
		`<g fill="#f6682a" stroke="#c0300a" stroke-width="0.6">${claws}</g>` +
		`</g>` +
		`<path d="${pink}" fill="none" stroke="#e8506e" stroke-width="0.9"/>` +
		`<path d="${yellow}" fill="none" stroke="#ffd070" stroke-width="0.55"/>`
	);
}

/**
 * 移動円（126）の範囲と中のアイコン: 半径 = 円形範囲の 1/4 の、縁が淡い桃色に光る半透明の円 + 内側の円（桃橙の縁）+
 * 下向き（角度 0 での移動方向）の 3 連シェブロン（上から橙・黄・白、赤の縁取り）。
 * 実測: 内側の円の半径 ≈ 16.8、シェブロンの中心線は 橙 (±9.5, −8.2)→(0, −2.5)、黄 (±9.5, −0.9)→(0, 4.8)、
 * 白 (±11.4, 7.4)→(0, 14.4)（白は一回り太く大きい）。
 */
function glyphMovingCircleCore(): string {
	const chevrons: ReadonlyArray<readonly [string, number, number, number, number]> = [
		['#f8a800', 9.5, -8.2, -2.5, 3.6],
		['#fad455', 9.5, -0.9, 4.8, 3.6],
		['#ffffff', 11.4, 7.4, 14.4, 4.9],
	];
	const d = (h: number, end: number, tip: number) => `M${n(-h)} ${n(end)} L0 ${n(tip)} L${n(h)} ${n(end)}`;
	const layer = (stroke: (c: string, w: number) => string) => chevrons.map(([c, h, e, t, w]) => `<path d="${d(h, e, t)}" ${stroke(c, w)}/>`).join('');
	return (
		// 内側の円の中は赤橙に染まる（実測 r 13〜15 で (144〜172, 85〜98, 77)）。縁は (170, 141, 121) 前後
		`<circle r="16.8" fill="#f06040" fill-opacity="0.5" stroke="#f8c8a0" stroke-opacity="0.55" stroke-width="0.8"/>` +
		`<g fill="none" stroke-linejoin="miter" stroke-linecap="butt">` +
		layer((_, w) => `stroke="#ff3a2a" stroke-opacity="0.35" stroke-width="${n(w + 5)}"`) +
		layer((_, w) => `stroke="#e8302a" stroke-width="${n(w + 1.8)}"`) +
		layer((c, w) => `stroke="${c}" stroke-width="${n(w)}"`) +
		`</g>`
	);
}

/**
 * 1〜4 人用範囲（127〜130）: 桃色の円（中心ほど濃い半透明の塗り + 細い白の輪と桃紫の発光 + 輪の内側に 8 か所の小さな刻み）の中に、
 * 人数ぶんの光る円盤（中心が桃・外側が白の輪）と、円盤を囲む桃紫の細い枠線。
 * テストベクタ 5 の #0〜#3（サイズ 50）で実測（2026-12-05）:
 *   - 輪: 中心線の半径 12.75（白の帯の外側 ≈ 13.1、発光込み 13.5 → 外接矩形 27 と一致）、刻みは 22.5° + 45° ごと。
 *   - 塗り: 中心〜半径 7 は (240, 122, 130) 前後でほぼ不透明、外へ向かって薄れ、半径 11 で不透明度 ≈ 0.4。
 *   - 円盤（明るい画素の連結成分の外接矩形から）: 1 人 = 中心 1 つ・半径 4.05。2 人 = (±6.45, 0)・半径 3.35。
 *     3 人 = (−9.8, 0), (0, 0), (9.8, 0)・半径 3.35（左右の円盤は輪からはみ出し、その部分の輪は途切れる）。
 *     4 人 = (±5.05, ±4.5)・半径 3.4。円盤は中心 (248, 128, 135) → 半径の 6 割で (248, 176, 146) → 外側 3 割が白 (251, 247, 224)。
 *   - 枠線: 2・3 人は円盤の上下に横線（y ±6.3）と円盤を囲む弧、4 人は各円盤を囲む弧と中央の縦の二重線。
 * 変更前は「破線の円 + 人数の数字」の簡易表示だった。枠線の細部（段差・角の形）は単純な線と円で近似している。
 */
function glyphPartyAoe(count: number, gradId: string): string {
	const discs: Readonly<Record<number, ReadonlyArray<readonly [number, number]>>> = {
		1: [[0, 0]],
		2: [[-6.45, 0], [6.45, 0]],
		3: [[-9.8, 0], [0, 0], [9.8, 0]],
		4: [[-5.05, -4.5], [5.05, -4.5], [-5.05, 4.5], [5.05, 4.5]],
	};
	const at = discs[count] ?? discs[1];
	const dr = count === 1 ? 4.05 : count === 4 ? 3.4 : 3.35;
	const R = 12.75;
	// 外周の輪（3 人は左右の円盤の位置で ±22° 途切れる）
	const ring = count === 3 ? `${arcPath(R, 22, 158)} ${arcPath(R, 202, 338)}` : `M${R} 0 A${R} ${R} 0 1 1 ${-R} 0 A${R} ${R} 0 1 1 ${R} 0`;
	const notches = [22.5, 67.5, 112.5, 157.5, 202.5, 247.5, 292.5, 337.5]
		.map((a) => `<polygon points="-0.6,${-R} 0.6,${-R} 0,${n(-R + 0.9)}" transform="rotate(${a + 90})"/>`)
		.join('');
	// 円盤を囲む弧: 4 人は全部、2 人は両方、3 人は中央だけ（左右は輪からはみ出すため）
	const framed: ReadonlyArray<readonly [number, number]> = count === 3 ? [[0, 0]] : at;
	const rings = framed.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5"/>`).join('');
	const frame =
		count === 1
			? ''
			: rings + (count === 4 ? `<path d="M-0.6 -12 V12 M0.6 -12 V12 M-4 0 H4"/>` : `<path d="M-9 -6.3 H9 M-9 6.3 H9"/>`);
	const disc = at.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${dr}" fill="url(#${gradId}-d)"/>`).join('');
	return (
		`<defs>` +
		`<radialGradient id="${gradId}-p" cx="0" cy="0" r="${R}" gradientUnits="userSpaceOnUse">` +
		`<stop offset="0" stop-color="#f57887" stop-opacity="0.95"/><stop offset="0.55" stop-color="#f57887" stop-opacity="0.9"/>` +
		`<stop offset="0.7" stop-color="#f57887" stop-opacity="0.75"/><stop offset="0.8" stop-color="#f57887" stop-opacity="0.6"/>` +
		`<stop offset="0.9" stop-color="#f57887" stop-opacity="0.45"/><stop offset="1" stop-color="#f57887" stop-opacity="0.5"/>` +
		`</radialGradient>` +
		`<radialGradient id="${gradId}-d">` +
		`<stop offset="0" stop-color="#f88087"/><stop offset="0.45" stop-color="#f89c83"/><stop offset="0.6" stop-color="#f8b092"/>` +
		`<stop offset="0.75" stop-color="#fbf7e0"/><stop offset="0.95" stop-color="#fbf0e4"/><stop offset="1" stop-color="#f6e0d8"/>` +
		`</radialGradient>` +
		`</defs>` +
		`<circle r="${R}" fill="url(#${gradId}-p)"/>` +
		`<g fill="none" stroke-linecap="butt">` +
		(frame === '' ? '' : `<g stroke="#ff40c0" stroke-opacity="0.4" stroke-width="1.2">${frame}</g><g stroke="#ff70dc" stroke-width="0.45">${frame}</g>`) +
		`<path d="${ring}" stroke="#e0508f" stroke-opacity="0.75" stroke-width="1.4"/>` +
		`<path d="${ring}" stroke="#fff4fa" stroke-width="0.5"/>` +
		`</g>` +
		`<g fill="#fff4fa">${notches}</g>` +
		disc
	);
}

/** 実物どおりのグリフで描く種別（範囲の塗りを持たないもの）。塔だけはグラデーションの id を使う */
const GIMMICK_GLYPHS: Readonly<Record<number, (gradId: string) => string>> = {
	13: glyphGaze,
	106: glyphStackMultihit,
	107: glyphProximityPlayer,
	108: glyphTankbuster,
	109: glyphRadialKnockback,
	110: glyphLinearKnockback,
	111: glyphTower,
	112: glyphTargeting,
	127: (g) => glyphPartyAoe(1, g),
	128: (g) => glyphPartyAoe(2, g),
	129: (g) => glyphPartyAoe(3, g),
	130: (g) => glyphPartyAoe(4, g),
};

/**
 * 範囲系アイコン。
 *   - 13 / 106〜112 / 127〜130: 実物どおりのグリフ（GIMMICK_GLYPHS）。
 *   - 距離減衰（16）: 橙の範囲（半径 = 円形範囲の 1/2。内側は透け、縁の手前で濃くなる）+ 中央の太陽状のアイコン。
 *   - 移動円（126）: 縁が桃色に光る範囲（半径 = 円形範囲の 1/4）+ 移動方向の 3 連シェブロン。
 *   - それ以外（直線頭割り 15。実例がない）: 中心 (x, y)、半径 = MARKER_RADIUS_PER_100 × サイズ% の
 *     破線の円 + 短いラベル（簡易表示のまま）。
 * ゲーム側の色は固定なので、オブジェクトの色（既定は白）ではなく固定色で描く（距離減衰の範囲の塗りだけは範囲系と同じく色を乗算）。
 */
function drawRangeMarker(o: StratBoardObject, ctx: DrawContext): string {
	const glyph = GIMMICK_GLYPHS[o.typeId];
	if (glyph !== undefined) return gimmick(o, glyph(`${ctx.uid}-g`));
	const r = (RANGE_MARKER_RADIUS_PER_100[o.typeId] ?? MARKER_RADIUS_PER_100) * scale(o);
	const g = `${ctx.uid}-fill`;
	if (o.typeId === 16) {
		return `<defs>${aoeGradient(g, o.color, o.x, o.y, r, PROXIMITY_GRADIENT_STOPS)}</defs><circle cx="${n(o.x)}" cy="${n(o.y)}" r="${n(r)}" fill="url(#${g})"/>` + gimmick(o, glyphProximityCore());
	}
	if (o.typeId === 126) {
		// テストベクタ 5 の #4 を全方向平均で実測（2026-12-05）: 内側の円の外（0.58R）〜0.77R は背景のまま、0.84R で赤が
		// 不透明度 ≈ 0.18、0.90R 0.49、0.94R 0.72、0.97R (229, 135, 127)、0.985R で桃白の縁 (244, 183, 177)。
		const ring =
			`<radialGradient id="${g}" gradientUnits="userSpaceOnUse" cx="${n(o.x)}" cy="${n(o.y)}" r="${n(r)}">` +
			`<stop offset="0" stop-color="#eb5f55" stop-opacity="0"/>` +
			`<stop offset="0.77" stop-color="#eb5f55" stop-opacity="0"/>` +
			`<stop offset="0.84" stop-color="#eb5f55" stop-opacity="0.18"/>` +
			`<stop offset="0.9" stop-color="#eb5f55" stop-opacity="0.49"/>` +
			`<stop offset="0.94" stop-color="#eb5f55" stop-opacity="0.72"/>` +
			`<stop offset="0.97" stop-color="#ec8f87" stop-opacity="0.95"/>` +
			`<stop offset="0.985" stop-color="#fcc0b8" stop-opacity="1"/>` +
			`<stop offset="1" stop-color="#fcc0b8" stop-opacity="0.8"/>` +
			`</radialGradient>`;
		return `<defs>${ring}</defs><circle cx="${n(o.x)}" cy="${n(o.y)}" r="${n(r)}" fill="url(#${g})"/>` + gimmick(o, glyphMovingCircleCore());
	}
	const text = label(o.x, o.y, RANGE_MARKER_LABELS[o.typeId] ?? '?', Math.max(7, Math.min(12, r * 0.6)), '#ffd7b0');
	return `<circle cx="${n(o.x)}" cy="${n(o.y)}" r="${n(r)}" fill="#f08a3c" fill-opacity="0.3" stroke="#f5a65c" stroke-width="1.5" stroke-dasharray="4 2"/>` + text;
}

/*
 * フィールド（種別 4 = 市松の円、8 = 市松の正方形、124 = 灰色の円、125 = 灰色の正方形）。
 * テストベクタ 7（サイズ 100・角度 0 の 4 と 8 を並べたボード）のスクショで実測した（2026-12-05）。寸法はサイズ 100% のボード px。
 *   - 大きさ: 銀の線の中心が円で半径 125.7（円フィット、残差 RMS 0.11 画像 px）、正方形で半辺 125.2（上 126.0・左 125.9・
 *     下 124.4・右 124.4 の平均）。外側の影まで含めた外形は ≈ 127.5（= 128 のテクスチャとみられる）。
 *     線は格納座標から上・左へ 0.3〜0.8 ずれていたが、描画では格納座標を中心にしている。
 *   - 輪郭: 太さ ≈ 1.3 の銀の線 + 右下へ ≈ 1.4 ずれた暗い影（上辺では内側、下辺・右辺では外側に見える）+ 内側の柔らかい影。
 *     正方形は上下の辺が明るく（実測 217〜222）、左右の辺は暗め（154）。角は留め継ぎ。
 *   - 円の刻み: 45° ごと（0° = 右から）に、線から内向きの暗い三角（深さ ≈ 4.5、根元の幅 ≈ 2.4）。正方形には刻みがない。
 *   - 中身: 一辺 16 の市松（升目の境目が格納座標を通り、格納座標の右下の升が明るい）。無彩色で、中心付近の明るい升 ≈ 181・
 *     暗い升 ≈ 169、縁へ向かって暗くなり、半径 120 付近で 104 / 82、正方形の角（≈ 168）で 89 / 70。大理石状の模様は描かない。
 *   - 不透明（下の背景のグリッド線が透けない）。描画順は他の種別と同じ（デコード順の先頭が最前面）。
 * 灰色のフィールド（124 = 円、125 = 正方形）はテストベクタ 8（4 / 8 を 124 / 125 に置き換えた同じ配置）のスクショで実測した（2026-12-05）。
 *   - 大きさ・輪郭: 市松と共通。銀の線の中心が円で半径 125.69（ベクタ 7 を同じ手順で測り直すと 125.68）、正方形で半辺 125.26
 *     （同 125.24）。線の中心が上・左へずれる量、刻み（45° ごと）、影、正方形の角の留め継ぎもベクタ 7 と同じ。
 *   - 中身: 石目・雲状のまだらな無彩色の灰色で、中心が明るく縁へ暗くなる。スクショは白飛びしていて、半径 ≈ 90 より内側は
 *     白くクリップしている。背景の同じ位置をベクタ 7 と比べた明るさの対応（ベクタ 8 ≈ 1.69 × ベクタ 7 + 5）で縁付近の
 *     画素を戻すと、半径 96 / 108 / 120 で 139 / 119 / 102 となり、市松の明るい升（#b8b8b8）に同じ照明を掛けた値
 *     （136 / 120 / 106）とほぼ一致した。そこで地の色を #b8b8b8 とし、照明は市松と共通にした。中心の明るさは測れないため、
 *     縁で一致した明るい升と同じ（中心 ≈ 181）と推定した（推定）。
 *   - まだら: 縁付近で、ゆっくりした変化を除いた明るさの標準偏差 ≈ 6.7（照明を掛ける前に直すと ≈ 11）、相関が半分になる
 *     距離 ≈ 1.7。feTurbulence（fractalNoise・基本周波数 0.2・4 オクターブ）で近似し、振幅を合わせた。中心付近にも同じ
 *     まだらがあるものとした（白飛びで確認できないため推定）。白っぽい筋（石目）は描かない。
 * サイズ 100 以外・角度 0 以外の実例はなく、寸法・線の太さ・升目・まだらの細かさはすべてサイズ% に比例させ、角度は
 * 格納座標を軸に回す（影のずれ・市松・まだら・照明も一緒に回る）（未校正）。
 */
const FIELD_CIRCLE_RADIUS_PER_100 = 125.7;
const FIELD_SQUARE_HALF_PER_100 = 125.2;
const FIELD_CHECKER_CELL_PER_100 = 16;
const FIELD_CHECKER_LIGHT = '#b8b8b8';
const FIELD_CHECKER_DARK = '#a0a0a0';
/** 灰色のフィールドの地の色（= まだらの平均の明るさ。実際の塗りはフィルタの出力に置き換わる） */
const FIELD_GREY = '#b8b8b8';
/** まだらの基本周波数（サイズ 100% のボード px あたり） */
const FIELD_STONE_FREQ_PER_100 = 0.2;
/**
 * まだらの明るさ = FIELD_STONE_GAIN × ノイズ（0〜1、平均 0.5・標準偏差 ≈ 0.11）+ FIELD_STONE_OFFSET。
 * 平均が #b8b8b8（0.722）、標準偏差が ≈ 11 / 255 になるように選んだ。
 */
const FIELD_STONE_GAIN = 0.385;
const FIELD_STONE_OFFSET = 0.53;
/** 縁へ向かって暗くする黒の重ね塗り: 半径（サイズ 100% で 176）に対する位置 → 不透明度。実測の明るさの落ち方から逆算 */
const FIELD_SHADE_RADIUS_PER_100 = 176;
const FIELD_SHADE_STOPS: readonly (readonly [offset: number, opacity: number])[] = [
	[0, 0],
	[0.18, 0],
	[0.227, 0.017],
	[0.318, 0.066],
	[0.409, 0.126],
	[0.5, 0.198],
	[0.591, 0.319],
	[0.682, 0.422],
	[0.773, 0.477],
	[0.864, 0.52],
	[0.955, 0.543],
	[1, 0.55],
];

function drawField(o: StratBoardObject, ctx: DrawContext): string {
	const s = scale(o);
	const circle = o.typeId === 4 || o.typeId === 124;
	const checkered = o.typeId === 4 || o.typeId === 8;
	const R = (circle ? FIELD_CIRCLE_RADIUS_PER_100 : FIELD_SQUARE_HALF_PER_100) * s;
	const cell = FIELD_CHECKER_CELL_PER_100 * s;
	const pat = `${ctx.uid}-chk`;
	const shade = `${ctx.uid}-shade`;
	const silver = `${ctx.uid}-silver`;
	const stone = `${ctx.uid}-stone`;
	// 中心 (0, 0) のローカル座標で描き、最後に格納座標へ移して回す
	const shape = (r: number, attrs: string, d = 0) =>
		circle
			? `<circle cx="${n(d)}" cy="${n(d)}" r="${n(r)}" ${attrs}/>`
			: `<rect x="${n(-r + d)}" y="${n(-r + d)}" width="${n(2 * r)}" height="${n(2 * r)}" ${attrs}/>`;
	const defs =
		`<defs>` +
		(checkered
			? `<pattern id="${pat}" width="${n(2 * cell)}" height="${n(2 * cell)}" patternUnits="userSpaceOnUse" x="0" y="0">` +
				`<rect width="${n(2 * cell)}" height="${n(2 * cell)}" fill="${FIELD_CHECKER_DARK}"/>` +
				`<rect width="${n(cell)}" height="${n(cell)}" fill="${FIELD_CHECKER_LIGHT}"/>` +
				`<rect x="${n(cell)}" y="${n(cell)}" width="${n(cell)}" height="${n(cell)}" fill="${FIELD_CHECKER_LIGHT}"/>` +
				`</pattern>`
			: // 灰色: ノイズの 1 チャンネルを明るさに写して無彩色のまだらにし、図形の形で切り抜く
				`<filter id="${stone}" filterUnits="userSpaceOnUse" x="${n(-R - 4 * s)}" y="${n(-R - 4 * s)}" width="${n(2 * R + 8 * s)}" height="${n(2 * R + 8 * s)}" color-interpolation-filters="sRGB">` +
				`<feTurbulence type="fractalNoise" baseFrequency="${n(FIELD_STONE_FREQ_PER_100 / s)}" numOctaves="4" seed="7"/>` +
				`<feColorMatrix type="matrix" values="${`${FIELD_STONE_GAIN} 0 0 0 ${FIELD_STONE_OFFSET} `.repeat(3)}0 0 0 0 1"/>` +
				`<feComposite in2="SourceGraphic" operator="in"/>` +
				`</filter>`) +
		`<radialGradient id="${shade}" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="${n(FIELD_SHADE_RADIUS_PER_100 * s)}">` +
		FIELD_SHADE_STOPS.map(([at, op]) => `<stop offset="${at}" stop-color="#000" stop-opacity="${op}"/>`).join('') +
		`</radialGradient>` +
		`<linearGradient id="${silver}" gradientUnits="userSpaceOnUse" x1="0" y1="${n(-R)}" x2="0" y2="${n(R)}">` +
		`<stop offset="0" stop-color="#f0f0f0"/><stop offset="0.5" stop-color="#c4c4c4"/><stop offset="1" stop-color="#e4e4e4"/>` +
		`</linearGradient>` +
		`</defs>`;
	const fill = checkered ? `fill="url(#${pat})"` : `fill="${FIELD_GREY}" filter="url(#${stone})"`;
	let outline: string;
	if (circle) {
		const ticks = [0, 45, 90, 135, 180, 225, 270, 315]
			.map((a) => `<polygon points="${n(R)},${n(-1.2 * s)} ${n(R)},${n(1.2 * s)} ${n(R - 4.6 * s)},0" transform="rotate(${a})"/>`)
			.join('');
		outline = shape(R, `fill="none" stroke="url(#${silver})" stroke-width="${n(1.3 * s)}"`) + `<g fill="#0d0d0d">${ticks}</g>`;
	} else {
		// 上下の辺は明るく、左右の辺は暗めの銀（角は上下の辺を上に重ねる）
		const w = n(1.3 * s);
		outline =
			`<path d="M${n(-R)} ${n(-R)}V${n(R)}M${n(R)} ${n(-R)}V${n(R)}" fill="none" stroke="#949494" stroke-width="${w}"/>` +
			`<path d="M${n(-R)} ${n(-R)}H${n(R)}M${n(-R)} ${n(R)}H${n(R)}" fill="none" stroke="url(#${silver})" stroke-width="${w}" stroke-linecap="square"/>`;
	}
	return (
		defs +
		`<g transform="translate(${n(o.x)} ${n(o.y)}) rotate(${n(o.angle)})">` +
		shape(R, fill) +
		shape(R, `fill="url(#${shade})"`) +
		// 内側の柔らかい影 → 右下へずれた暗い影 → 銀の線
		shape(R - 3 * s, `fill="none" stroke="#000" stroke-opacity="0.3" stroke-width="${n(3 * s)}"`) +
		shape(R, `fill="none" stroke="#000" stroke-opacity="0.6" stroke-width="${n(1.8 * s)}"`, 1.4 * s) +
		outline +
		`</g>`
	);
}

/**
 * 線（種別 12）: 始点 (x, y) → 終点 (パラメータ A / 10, パラメータ B / 10)。
 * 太さ = パラメータ C（px、0 以下なら 4）。サイズ・角度は端点に反映済みなので使わない。
 */
function drawLine(o: StratBoardObject): string {
	const x2 = o.paramA / 10;
	const y2 = o.paramB / 10;
	const w = o.paramC > 0 ? o.paramC : 4;
	return `<line x1="${n(o.x)}" y1="${n(o.y)}" x2="${n(x2)}" y2="${n(y2)}" stroke="${rgb(o.color)}" stroke-width="${n(w)}" stroke-linecap="round"/>`;
}

/**
 * 記号の部品: [path の d, 線の太さ（0 = 塗りつぶしの図形）, 本体の色（省略時は記号の本体色）]。
 * 座標はサイズ 100%・(0, 0) 中心のローカル座標（place() で配置する）。
 */
type SymbolPart = readonly [d: string, width: number, color?: string];
/** 本体の下に敷く層: [色, 線の太さに足す幅（両側の合計）, 不透明度] */
type SymbolUnderlay = readonly [paint: string, extra: number, opacity: number];

/**
 * 部品を「下地の層（縁取り・発光）→ 本体」の順に重ねて描く。下地の層は各部品を太さ + extra で描き
 * （塗りの部品は extra の線で縁取る）、部品どうしの境目に縁が出ないよう、全部品の下地を先に描く。
 */
function layeredSymbol(parts: readonly SymbolPart[], body: string, underlays: readonly SymbolUnderlay[]): string {
	const layer = (paint: string | undefined, extra: number) =>
		parts
			.map(([d, w, own]) => {
				const p = paint ?? own ?? body;
				if (w > 0) return `<path d="${d}" fill="none" stroke="${p}" stroke-width="${n(w + extra)}"/>`;
				return extra > 0 ? `<path d="${d}" fill="${p}" stroke="${p}" stroke-width="${n(extra)}"/>` : `<path d="${d}" fill="${p}"/>`;
			})
			.join('');
	const under = underlays
		.map(([paint, extra, opacity]) => `<g${opacity < 1 ? ` opacity="${n(opacity)}"` : ''}>${layer(paint, extra)}</g>`)
		.join('');
	return `<g stroke-linecap="butt" stroke-linejoin="miter">${under}${layer(undefined, 0)}</g>`;
}

/** 円（中心 (0, 0)・半径 r）の path */
function ringPath(r: number): string {
	return `M${n(r)} 0 A${n(r)} ${n(r)} 0 1 1 ${n(-r)} 0 A${n(r)} ${n(r)} 0 1 1 ${n(r)} 0 Z`;
}

/** 画面の角度（0° = 右、時計回りが正）で半径 r の点 */
function polar(r: number, deg: number): [number, number] {
	return [r * Math.cos(deg2rad(deg)), r * Math.sin(deg2rad(deg))];
}

/** 白い記号（87〜90・94・103）の縁取り: 実測 ≈ (101, 89, 49) の細い金茶色の線（片側 ≈ 0.4 px @ サイズ 50） */
const SYMBOL_EDGE: SymbolUnderlay = ['#6e5a2a', 1.6, 0.9];

/** 強調記号（135〜138）: 本体色・明るい縁・発光（テストベクタ 6 のスクショから採色） */
const HIGHLIGHT_SYMBOL_COLORS: Readonly<Record<number, readonly [core: string, edge: string, glow: string]>> = {
	135: ['#9c2622', '#f5bed2', '#ff9ac0'], // 赤
	136: ['#164e8c', '#b9f4ff', '#4fd8ff'], // 青
	137: ['#7a1a92', '#f6b6ff', '#e070ff'], // 紫
	138: ['#0b6e62', '#ccfff2', '#5fe0b0'], // 緑
};

/**
 * 記号（○ × △ □・上矢印・回転、強調記号、回転方向）。テストベクタ 6（すべてサイズ 50・角度 0）のスクショで実測して、
 * サイズ 100% のローカル座標（実測値の 2 倍）で組み、place() で格納座標を中心に角度・サイズ% をかける。
 *   - ○ × △ □・上矢印・回転（87〜90 / 94 / 103）: 白い太線 + 細い金茶色の縁。本体はオブジェクトの色（実例は白）。
 *     外形（縁込み、サイズ 50）: ○ 直径 22.5、× 19.7、△ 幅 22.8 × 高さ 20（頂点が上、外接矩形の中心 = 格納座標）、
 *     □ 20.3、上矢印 16.9 × 20.9（矢じり + 軸 + 軸の下の短い棒）、回転 21.6 × 20.9。
 *   - 回転（103）: 円弧の切れ目が左（8〜9 時）にあり、10 時の位置の矢じりが下を向く**反時計回り（↺）**。flags の 2 ビット目が
 *     立っていれば左右反転（時計回り）とみなす（テストベクタ 2 に flags 1 と 3 が 2 件ずつ。反転した実物は未確認）。
 *   - 強調記号（135〜138）: 固定色のネオン調の小さなアイコン。内側の模様まで実測した形で描く（glyphHighlight）。
 *     オブジェクトの色は使わない。
 *   - 回転方向（139 / 140）: 細い線の横長の楕円（回転の軌道）の手前下側に 3 連シェブロン（glyphRotateDirection）。
 *     139 = 橙で左向き（<<<）、140 = 青で右向き（>>>）。オブジェクトの色は使わない。
 */
function drawSymbol(o: StratBoardObject): string {
	const c = rgb(o.color);
	const t = o.typeId;
	const hl = HIGHLIGHT_SYMBOL_COLORS[t];
	if (hl !== undefined) return gimmick(o, glyphHighlight(t, hl));
	switch (t) {
		case 87:
			return place(o, layeredSymbol([[ringPath(19.2), 4.4]], c, [SYMBOL_EDGE]));
		case 88:
			return place(o, layeredSymbol([[`M-18 -18 L18 18 M18 -18 L-18 18`, 4]], c, [SYMBOL_EDGE]));
		case 89:
			return place(o, layeredSymbol([[`M0 -15.8 L19.4 17.6 L-19.4 17.6 Z`, 3.6]], c, [SYMBOL_EDGE]));
		case 90:
			return place(o, layeredSymbol([[`M-18.2 -18.2 H18.2 V18.2 H-18.2 Z`, 3.6]], c, [SYMBOL_EDGE]));
		case 94:
			// 上向き矢印（0° = 上）: 塗りの矢じり（翼の端は軸に向かって斜めに切れる）+ 軸 + 軸の下に離れた短い棒。
			// 実測（サイズ 50、2026-12-05 再測）: 矢じりの先 y −10.2、翼の外端 (±8.3, 0.3)、翼の切り口の内側 (±6.6, 1.9)、
			// 翼の内縁が軸と出会う点 (±1.9, −3.0)。軸の白は ±1.6（縁込み ±1.9）、下端 7.35、下の棒 9.1〜10.3。
			// 変更前（太さ 3.2 の線の山形、翼の端 (±6.6, −1.1)）は矢じりが小さく、翼が 1〜3 px 短かった。
			return place(o, layeredSymbol([
				[`M0 -20.4 L16.6 0.6 L13.2 3.8 L3.8 -6 L-3.8 -6 L-13.2 3.8 L-16.6 0.6 Z`, 0],
				[`M0 -7 V14.8`, 7],
				[`M0 18.2 V20.6`, 7],
			], c, [SYMBOL_EDGE]));
		case 103: {
			// 反時計回り: 155°（左下）から上を回って 204°（左）まで反時計回りの弧（311°）、終点に進行方向（下）の矢じり。
			// 実測（サイズ 50、2026-12-05 再測）: 輪の外縁 ≈ 10.0・太さ ≈ 2.8、矢じりの底辺の両端 (−10.9, −4.7) と (−4.5, −2.1)、
			// 先端 (−9.1, 0.8)。変更前（弧の終点 210°・先端 (−9.7, −1.0)）は矢じりが約 1.5 上にずれ、短かった。
			const r = 17.2;
			const end = 204;
			const [sx, sy] = polar(r, 155);
			const [ex, ey] = polar(r, end);
			const a = deg2rad(end);
			const tan = [Math.sin(a), -Math.cos(a)]; // 反時計回りの接線
			const nrm = [Math.cos(a), Math.sin(a)];
			const head = `M${n(ex + tan[0] * 8.8)} ${n(ey + tan[1] * 8.8)} L${n(ex + nrm[0] * 6.9)} ${n(ey + nrm[1] * 6.9)} L${n(ex - nrm[0] * 6.9)} ${n(ey - nrm[1] * 6.9)} Z`;
			const body = layeredSymbol([
				[`M${n(sx)} ${n(sy)} A${n(r)} ${n(r)} 0 1 0 ${n(ex)} ${n(ey)}`, 5.6],
				[head, 0],
			], c, [SYMBOL_EDGE]);
			return place(o, (o.flags & 2) !== 0 ? `<g transform="scale(-1 1)">${body}</g>` : body);
		}
		default:
			return gimmick(o, glyphRotateDirection(t === 139));
	}
}

/** ネオン調の塗りの図形: 発光（太く薄い縁）→ 本体の塗り + 明るい縁の線 */
function neonFill(shapes: string, fill: string, edge: string, glow: string, edgeWidth = 0.7, glowWidth = 3): string {
	return (
		`<g stroke-linejoin="round">` +
		`<g fill="${glow}" stroke="${glow}" stroke-width="${n(glowWidth)}" opacity="0.35">${shapes}</g>` +
		`<g fill="${fill}" stroke="${edge}" stroke-width="${edgeWidth}">${shapes}</g>` +
		`</g>`
	);
}

/**
 * 強調記号（135〜138）。テストベクタ 6 の #2〜#5（サイズ 50）を、本体・縁・発光の色で分けた画素の地図から実測（2026-12-05）。
 * 座標はサイズ 50 のボード px（gimmick() で配置）。
 *   - 135（赤）: 2 つの鉤形を 180° 回して組んだ渦巻き。各鉤形は外周の帯（中心線の半径 ≈ 5.5、太さ ≈ 2.2）を右下 (6.0, 3.0) から
 *     上を回って左上へ進み、内側へ折れて x = −3.55 を下へ y 0.7 まで降りる。中央の灰色の穴は S 字になる。
 *   - 136（青）: 中央のひし形（対角の半分 3.0）と、対角線方向の 4 枚の長方形（中心から 3.0〜7.75、幅 3.6）。各タイルを明るい縁で囲む。
 *   - 137（紫）: 外形 ±5.9 の正方形の中を、段差のある溝（明るい紫）で左上の「Γ」と右下の「⌐」の 2 つの濃い紫の領域に分ける。
 *     左上の領域 = 上の帯（y −5.85〜−2.7）+ 左の柱（x −5.9〜−2.25、y 1.35 まで）、右下は 180° 回した形。
 *   - 138（緑）: 下向きの三角（左上 (−8.6, −6.6)、右上 (9.0, −7.1)、下 (0.1, 7.2)。上辺は x 2.5 で段差）の中に、ひびのような線
 *     （左辺から上辺へ折れる線、中央の V 字、右辺へ抜ける線）。
 * 変更前は 135 = 横棒で区切った 2 つの半円、136 = 太い ×、137 = 四角 + 段差の線、138 = 三角 + 稲妻の線で、内側の模様が実物と違っていた。
 */
function glyphHighlight(t: number, [core, edge, glow]: readonly [string, string, string]): string {
	switch (t) {
		case 135: {
			const hook = 'M6 3 Q6.1 0.5 5.4 -1 A5.5 5.5 0 0 0 -2.75 -4.76 Q-3.55 -3.6 -3.55 -2 L-3.55 0.7';
			const both = `<path d="${hook}"/><path d="${hook}" transform="rotate(180)"/>`;
			return (
				`<g fill="none" stroke-linecap="butt" stroke-linejoin="round">` +
				`<g stroke="${glow}" stroke-opacity="0.35" stroke-width="5.2">${both}</g>` +
				`<g stroke="${edge}" stroke-width="3.4">${both}</g>` +
				`<g stroke="${core}" stroke-width="2.2">${both}</g>` +
				`</g>`
			);
		}
		case 136: {
			const arm = '<polygon points="3,-1.8 7.75,-1.8 7.75,1.8 3,1.8"';
			const tiles = [45, 135, 225, 315].map((a) => `${arm} transform="rotate(${a})"/>`).join('') + '<polygon points="0,-3 3,0 0,3 -3,0"/>';
			return neonFill(tiles, core, edge, glow, 0.8);
		}
		case 137: {
			const tl = '-5.9,-5.85 5.9,-5.85 5.9,-2.7 -2.25,-2.7 -2.25,1.35 -5.9,1.35';
			return (
				neonFill('<rect x="-5.9" y="-5.85" width="11.8" height="11.7"/>', '#aa3cbe', edge, glow) +
				`<g fill="${core}" stroke="${edge}" stroke-width="0.7" stroke-linejoin="miter">` +
				`<polygon points="${tl}"/><polygon points="${tl}" transform="rotate(180)"/>` +
				`</g>`
			);
		}
		default:
			return (
				neonFill('<polygon points="-8.6,-6.6 2.5,-6.6 2.5,-7.1 9,-7.1 0.1,7.2"/>', core, edge, glow) +
				`<path d="M-6.1 -2 L-3.4 -3 L2.5 -3 V-6.8 M-2.1 -3 L0 0.3 L2.1 -3 M0 0.3 L1.8 1.5 L3.4 1.9" fill="none" stroke="${edge}" stroke-width="0.7" stroke-linejoin="round"/>`
			);
	}
}

/**
 * 回転方向（139 = 橙・左向き <<<、140 = 青・右向き >>>）: 細い線の横長の楕円（回転の軌道）と、その手前下側の 3 連シェブロン。
 * テストベクタ 6 の #1 / #0（サイズ 50）で実測（2026-12-05）。139: 楕円の中心 (0.2, −0.15)・半径 9.5 × 3.95・線の太さ ≈ 0.45。
 * シェブロンは y 0.3〜6.8（中央 3.55）、左向きの先端の外縁 x −5.4 / −0.8 / 3.75、幅 3.6、腕の水平方向の太さ ≈ 2.0。
 * 140 は 139 を x = 0.45 で左右反転した位置（楕円の中心 x 0.9、右向きの先端 x 6.3 / 1.7 / −2.85。実測 6.6 / 1.8 / −2.7）。
 * 変更前は楕円が縦に大きく（半径 9.5 × 4.5 + 太い線）、シェブロンが y −0.6〜5.4 と約 1 上で、細い線の折れ線だった。
 */
function glyphRotateDirection(left: boolean): string {
	const [ring, chev, edge, glow] = left ? ['#f19729', '#fb9614', '#a03c14', '#ff7a1a'] : ['#7fd0f8', '#89e1ff', '#1d4f9a', '#2a8cff'];
	const chevrons = [-5.4, -0.8, 3.75]
		.map((x) => `<polygon points="${n(x + 1.6)},0.3 ${n(x + 3.6)},0.3 ${n(x + 2)},3.55 ${n(x + 3.6)},6.8 ${n(x + 1.6)},6.8 ${n(x)},3.55"/>`)
		.join('');
	const body =
		`<ellipse cx="0.2" cy="-0.15" rx="9.5" ry="3.95" fill="none" stroke="${glow}" stroke-opacity="0.35" stroke-width="1.4"/>` +
		`<ellipse cx="0.2" cy="-0.15" rx="9.5" ry="3.95" fill="none" stroke="${ring}" stroke-width="0.45"/>` +
		neonFill(chevrons, chev, edge, glow, 0.5, 1.2);
	return left ? body : `<g transform="translate(0.9 0) scale(-1 1)">${body}</g>`;
}

function enemyPoints(pts: ReadonlyArray<readonly [number, number]>, flip = false): string {
	return pts.map(([x, y]) => `${n(flip ? -x : x)},${n(y)}`).join(' ');
}

/**
 * 敵（種別 60 / 62 / 64）: 実物と同じ魔物の頭（区分ごとの輪郭 ENEMY_HEADS + 吊り目と牙の口）+ 向きの三角 + 中心点。文字は使わない。
 *   - 大きさ: 頭の外接矩形の半分の高さ = 区分ごとの基準（小 14 / 中 22 / 大 32 px）× サイズ%（従来の円の半径と同じ校正値）
 *   - 中心: 頭の外接矩形の中心を格納座標に置き（左右対称なので横も中心）、座標に白い中心点を打つ
 *   - 向き: 区分の色の三角が角度の方向（0° = 上、時計回りが正）を指す。三角は頭の輪郭の外側（外接矩形の上端の外）に置き、
 *     頭ごと角度で回転させる（2026-12-05 オーナー決定で上向きに戻した。頭の絵柄自体の回転は実例がなく未確認のため、他の種別と同じく回す）
 *   - 色: 区分ごとの固定色（ENEMY_COLORS。小 = 赤、中 = 青、大 = 紫）を縁と三角に、その暗色を塗りに、明色を顔に使う
 */
function drawEnemy(o: StratBoardObject): string {
	const r = (ENEMY_RADIUS_PER_100[o.typeId] ?? 20) * scale(o);
	// categoryOf が 60 / 62 / 64 だけを敵に振り分けるので、区分は必ず決まる（?? は型のための保険）
	const t = o.typeId in ENEMY_HEADS ? o.typeId : 64;
	const c = ENEMY_COLORS[t] ?? '#9b59d0';
	const dark = ENEMY_DARK_COLORS[t] ?? '#2e1b3e';
	const head = ENEMY_HEADS[t] ?? ENEMY_HEADS[64]!;
	const k = r / head.h;
	const [faceScale, faceDy] = head.face;
	const face =
		`<g fill="${ENEMY_FACE_COLORS[t] ?? '#fff'}" transform="translate(0 ${n(faceDy)}) scale(${n(faceScale)})">` +
		`<polygon points="${enemyPoints(ENEMY_EYE)}"/><polygon points="${enemyPoints(ENEMY_EYE, true)}"/>` +
		`<polygon points="${enemyPoints(ENEMY_MOUTH)}"/></g>`;
	// 縁の太さは縮尺に関係なくボード上で 2 px（従来の円の枠と同じ）
	const body =
		`<g transform="scale(${n(k)}) translate(0 ${n(head.dy)})">` +
		`<path d="${head.d}" fill="${dark}" stroke="${c}" stroke-width="${n(2 / k)}" stroke-linejoin="round"/>${face}</g>`;
	// 向きの三角: 頭の上端（外接矩形の上端 = −r）から 1.5 px 離して外側に置き、角度 0° で上を指す。大きさはサイズによらず一定
	const tip = `<polygon points="0,${n(-r - 7.5)} -4.5,${n(-r - 1.5)} 4.5,${n(-r - 1.5)}" fill="${c}"/>`;
	const dot = `<circle r="${n(Math.max(1.2, r * 0.07))}" fill="#fff" stroke="${dark}" stroke-width="0.6"/>`;
	return `<g transform="translate(${n(o.x)} ${n(o.y)}) rotate(${n(o.angle)})">${body}${tip}${dot}</g>`;
}

/** フィールドマーカー（A〜D = 79〜82、1〜4 = 83〜86）の種別 ID か */
function isFieldMarker(typeId: number): boolean {
	return typeId >= 79 && typeId <= 86;
}

/** フィールドマーカーの塗りの不透明度（背景が透けて見える程度の半透明） */
const FIELD_MARKER_FILL_OPACITY = 0.5;
/** フィールドマーカーの枠の不透明度（輪郭は読み取れる程度に濃いめの半透明） */
const FIELD_MARKER_STROKE_OPACITY = 0.85;
/** フィールドマーカーの文字のフォント（OS 標準で表示できる一般的なサンセリフ。ウェブフォントは読み込まない） */
const FIELD_MARKER_FONT_FAMILY = 'Arial, Helvetica, sans-serif';

/**
 * フィールドマーカー: アルファベット（A〜D）は円、数字（1〜4）は正方形で囲む。
 * 大きさ・位置・色分けは drawToken と同じで、塗りと枠を半透明にし、文字を一般的なサンセリフで描く。
 */
function drawFieldMarker(o: StratBoardObject, style: TokenStyle): string {
	const r = TOKEN_RADIUS_PER_100 * scale(o);
	const paint = `fill="${style.fill}" fill-opacity="${FIELD_MARKER_FILL_OPACITY}" stroke="#fff" stroke-opacity="${FIELD_MARKER_STROKE_OPACITY}" stroke-width="1.5"`;
	const shape =
		style.shape === 'circle'
			? `<circle cx="${n(o.x)}" cy="${n(o.y)}" r="${n(r)}" ${paint}/>`
			: `<rect x="${n(o.x - r)}" y="${n(o.y - r)}" width="${n(2 * r)}" height="${n(2 * r)}" rx="${n(r * 0.3)}" ${paint}/>`;
	return shape + label(o.x, o.y, style.label, r * 1.2, '#fff', FIELD_MARKER_FONT_FAMILY);
}

/**
 * ターゲットマーカー等（およびアイコンの対応がないロール・ジョブ）:
 * 種別固有の色の円/角丸四角 + 略称ラベル
 */
function drawToken(o: StratBoardObject, style: TokenStyle): string {
	const r = TOKEN_RADIUS_PER_100 * scale(o);
	const shape =
		style.shape === 'circle'
			? `<circle cx="${n(o.x)}" cy="${n(o.y)}" r="${n(r)}" fill="${style.fill}" stroke="#fff" stroke-width="1.5"/>`
			: `<rect x="${n(o.x - r)}" y="${n(o.y - r)}" width="${n(2 * r)}" height="${n(2 * r)}" rx="${n(r * 0.3)}" fill="${style.fill}" stroke="#fff" stroke-width="1.5"/>`;
	const fs = style.label.length >= 3 ? r * 0.8 : style.label.length === 2 ? r * 0.95 : r * 1.2;
	return shape + label(o.x, o.y, style.label, fs);
}

/** バッジの文字サイズ = アイコンの一辺 × この値（公式の番号付きロールアイコンに寄せて約 1/3） */
const BADGE_FONT_RATIO = 1 / 3;
/** バッジの黒縁の太さ（文字サイズ比。paint-order="stroke" なので外側に見えるのはこの半分） */
const BADGE_STROKE_RATIO = 0.3;

/**
 * ジョブ・クラス・ロール（アイコンの対応があるもの）: (x, y) を中心に一辺 = トークン直径 × JOB_ICON_SCALE（1.56）の画像を置き、
 * 他の種別と同じ慣習（0° = 上向き、時計回りが正）で (x, y) を軸に画像を回転させる。
 * 番号付き・細分類のロールはバッジを重ねる。バッジは読みやすさを優先して回転させず正立で置き、
 * バッジの右下（右端揃え・ベースライン）を、回転前のアイコンの「実コンテンツの右下隅」に一致させる。
 * 実コンテンツ = PNG の透明な余白を除いた範囲（object-types.ts の JOB_ICON_CONTENT_BOXES に計測値）。はみ出しはなし。
 */
function drawJobIcon(o: StratBoardObject, href: string): string {
	const side = 2 * TOKEN_RADIUS_PER_100 * scale(o) * JOB_ICON_SCALE;
	const left = o.x - side / 2;
	const top = o.y - side / 2;
	const img = `<image href="${esc(href)}" x="${n(left)}" y="${n(top)}" width="${n(side)}" height="${n(side)}" preserveAspectRatio="xMidYMid meet" transform="rotate(${n(o.angle)} ${n(o.x)} ${n(o.y)})"/>`;
	const badge = ROLE_ICON_BADGES[o.typeId];
	if (badge === undefined) return img;
	const fs = side * BADGE_FONT_RATIO;
	// 計測値がなければ画像全体の右下隅を使う（現状はすべての対応アイコンに計測値がある）
	const box = jobIconContentBox(o.typeId);
	const px = side / JOB_ICON_IMAGE_PX;
	// 右端揃え（text-anchor="end"）・ベースライン揃え（数字の下端 ≒ ベースライン）で実コンテンツの右下隅に合わせる
	const bx = left + (box?.right ?? JOB_ICON_IMAGE_PX) * px;
	const by = top + (box?.bottom ?? JOB_ICON_IMAGE_PX) * px;
	return (
		img +
		`<text x="${n(bx)}" y="${n(by)}" font-size="${n(fs)}" font-weight="bold" fill="#fff" text-anchor="end" dominant-baseline="alphabetic" stroke="#000" stroke-width="${n(fs * BADGE_STROKE_RATIO)}" stroke-linejoin="round" paint-order="stroke">${esc(badge)}</text>`
	);
}

/** テキスト（種別 100）: (x, y) を中心に文字列を描く。文字サイズ = サイズ% × 0.14 px。色はオブジェクトの色 */
function drawText(o: StratBoardObject): string {
	const fs = TEXT_SIZE_PER_100 * scale(o);
	const text = o.text ?? '';
	return `<text x="${n(o.x)}" y="${n(o.y)}" font-size="${n(fs)}" fill="${rgb(o.color)}" text-anchor="middle" dominant-baseline="central" stroke="#000" stroke-width="${n(fs / 5)}" stroke-opacity="0.6" paint-order="stroke" transform="rotate(${n(o.angle)} ${n(o.x)} ${n(o.y)})">${esc(text)}</text>`;
}

/** 未対応・意味未確定の種別: 小さなひし形マーカー + 種別名ラベル */
function drawFallback(o: StratBoardObject): string {
	const k = 6;
	return (
		`<polygon points="${n(o.x)},${n(o.y - k)} ${n(o.x + k)},${n(o.y)} ${n(o.x)},${n(o.y + k)} ${n(o.x - k)},${n(o.y)}" fill="#c8c8c8" stroke="#333" stroke-width="1"/>` +
		label(o.x, o.y + k + 6, objectTypeName(o.typeId), 8, '#ddd')
	);
}

function drawObject(o: StratBoardObject, category: Category, ctx: DrawContext): string {
	switch (category) {
		case 'circle-aoe':
			return drawCircleAoe(o, ctx);
		case 'fan-aoe':
			return drawFanAoe(o, ctx);
		case 'line-aoe':
			return drawLineAoe(o);
		case 'donut-aoe':
			return drawDonutAoe(o);
		case 'general-marker':
			return drawGeneralMarker(o);
		case 'range-marker':
			return drawRangeMarker(o, ctx);
		case 'stack':
			return drawStack(o);
		case 'glyph':
			return drawGlyph(o, ctx);
		case 'field':
			return drawField(o, ctx);
		case 'line':
			return drawLine(o);
		case 'symbol':
			return drawSymbol(o);
		case 'enemy':
			return drawEnemy(o);
		case 'token': {
			// ジョブ・クラス・ロール系でアイコンの対応があれば画像、なければ従来のトークン
			const href = jobIconHref(o.typeId);
			if (href !== undefined) return drawJobIcon(o, href);
			const style = TOKENS.get(o.typeId)!;
			return isFieldMarker(o.typeId) ? drawFieldMarker(o, style) : drawToken(o, style);
		}
		case 'text':
			return drawText(o);
		case 'fallback':
			return drawFallback(o);
	}
}

// ---------------------------------------------------------------------------
// 背景

type ArenaShape = 'circle' | 'square' | 'full';

interface ArenaStyle {
	shape: ArenaShape;
	checkered: boolean;
}

/** 背景 ID → アリーナの形（1 = なし、2〜4 = 市松、5〜7 = 灰色）。未知の ID は undefined */
const ARENA_STYLES: Readonly<Record<number, ArenaStyle | null>> = {
	1: null,
	2: { shape: 'full', checkered: true },
	3: { shape: 'circle', checkered: true },
	4: { shape: 'square', checkered: true },
	5: { shape: 'full', checkered: false },
	6: { shape: 'circle', checkered: false },
	7: { shape: 'square', checkered: false },
};

/**
 * 背景の配色。2026-12-05 にゲーム内スクショ（テストベクタ 3 = Checkered Circle、テストベクタ 4 = None）で実測した値を基にする。
 *   - アリーナ外（および背景 None の全面）: 実測 RGB 72〜80 の暗いグレー（細かいノイズ入り）→ #4b4b4b。
 *   - 市松: 範囲の重なりがない升目で暗い升 60〜75・明るい升 80〜120。中心ほど明るく縁ほど暗い照明がかかっている。
 *     実測はほぼ無彩色だが、オーナーの指定に合わせてわずかに暖色へ寄せた。
 *   - 円形アリーナの縁: 明るい帯（実測 204〜229 の銀色、幅 ≈ 3.3 px）の外側下寄りに暗い影（20 前後、幅 ≈ 2.8 px）。
 *     縁には 45° ごとに小さな突起がある。
 * 市松でない「灰色」の背景（5〜7）と四角形・全面の形は実例がなく、配色は市松から類推した（未校正）。
 */
const BG_OUTSIDE = '#4b4b4b';
const CHECKER_DARK = '#6e6b67';
const CHECKER_LIGHT = '#817d78';
const GREY_ARENA = '#7a7774';

function drawBackground(backgroundId: number, id: (s: string) => string): string {
	const defs =
		`<defs>` +
		`<pattern id="${id('checker')}" width="64" height="64" patternUnits="userSpaceOnUse" x="${CX}" y="${CY}">` +
		`<rect width="64" height="64" fill="${CHECKER_DARK}"/><rect width="32" height="32" fill="${CHECKER_LIGHT}"/><rect x="32" y="32" width="32" height="32" fill="${CHECKER_LIGHT}"/>` +
		`</pattern>` +
		`<pattern id="${id('grid')}" width="32" height="32" patternUnits="userSpaceOnUse" x="${CX}" y="${CY}">` +
		`<path d="M32 0 L0 0 0 32" fill="none" stroke="#ffffff" stroke-opacity="0.12" stroke-width="1"/>` +
		`</pattern>` +
		// アリーナの照明: 中心を明るく、縁を暗く
		`<radialGradient id="${id('light')}" gradientUnits="userSpaceOnUse" cx="${CX}" cy="${CY}" r="${ARENA_RADIUS * 1.05}">` +
		`<stop offset="0" stop-color="#fff" stop-opacity="0.28"/><stop offset="0.55" stop-color="#fff" stop-opacity="0.06"/><stop offset="1" stop-color="#000" stop-opacity="0.28"/>` +
		`</radialGradient>` +
		// 金属質のリング: 上下で明暗が変わる銀色
		`<linearGradient id="${id('ring')}" gradientUnits="userSpaceOnUse" x1="0" y1="${CY - ARENA_RADIUS}" x2="0" y2="${CY + ARENA_RADIUS}">` +
		`<stop offset="0" stop-color="#e6e6e6"/><stop offset="0.5" stop-color="#b9b4ae"/><stop offset="1" stop-color="#d0d0d2"/>` +
		`</linearGradient>` +
		`</defs>`;
	const base = `<rect width="${BOARD_WIDTH}" height="${BOARD_HEIGHT}" fill="${BG_OUTSIDE}"/>`;
	const known = backgroundId in ARENA_STYLES;
	const style = ARENA_STYLES[backgroundId];
	if (!known) {
		// 未知の背景 ID: 矩形 + グリッドの汎用ボード
		return (
			defs +
			base +
			`<rect x="8" y="8" width="${BOARD_WIDTH - 16}" height="${BOARD_HEIGHT - 16}" fill="#5a5a5a" stroke="#8a8a8a" stroke-width="2"/>` +
			`<rect x="8" y="8" width="${BOARD_WIDTH - 16}" height="${BOARD_HEIGHT - 16}" fill="url(#${id('grid')})"/>`
		);
	}
	if (style === null) return defs + base;
	const fill = style.checkered ? `url(#${id('checker')})` : GREY_ARENA;
	const light = `url(#${id('light')})`;
	const R = ARENA_RADIUS;
	switch (style.shape) {
		case 'circle': {
			// 縁の突起（45° ごと、内向きの小さな三角）
			const ticks = [0, 45, 90, 135, 180, 225, 270, 315]
				.map((a) => `<polygon points="-1.6,${-R - 1} 1.6,${-R - 1} 0,${-R + 5}" transform="translate(${CX} ${CY}) rotate(${a})"/>`)
				.join('');
			return (
				defs +
				base +
				`<circle cx="${CX}" cy="${CY}" r="${R}" fill="${fill}"/>` +
				`<circle cx="${CX}" cy="${CY}" r="${R}" fill="${light}"/>` +
				`<circle cx="${CX}" cy="${CY + 1.2}" r="${R + 2.4}" fill="none" stroke="#151515" stroke-opacity="0.85" stroke-width="2.8"/>` +
				`<circle cx="${CX}" cy="${CY}" r="${R}" fill="none" stroke="url(#${id('ring')})" stroke-width="3.3"/>` +
				`<g fill="#2a2a2a" stroke="#9a9a9a" stroke-width="0.4">${ticks}</g>`
			);
		}
		case 'square': {
			const sq = (d: number, attrs: string) =>
				`<rect x="${CX - R - d}" y="${CY - R - d}" width="${2 * (R + d)}" height="${2 * (R + d)}" ${attrs}/>`;
			return (
				defs +
				base +
				sq(0, `fill="${fill}"`) +
				sq(0, `fill="${light}"`) +
				sq(2.4, `fill="none" stroke="#151515" stroke-opacity="0.85" stroke-width="2.8"`) +
				sq(0, `fill="none" stroke="url(#${id('ring')})" stroke-width="3.3"`)
			);
		}
		case 'full':
			return defs + base + `<rect width="${BOARD_WIDTH}" height="${BOARD_HEIGHT}" fill="${fill}"/>`;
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
 * 各オブジェクトは <g data-index data-type data-category> 1 個に対応する（未対応の種別もフォールバックで必ず描く）。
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

	const items = board.objects.map((o, index) => ({ o, index, category: categoryOf(o.typeId) }));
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
