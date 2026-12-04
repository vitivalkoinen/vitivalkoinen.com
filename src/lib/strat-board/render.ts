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
// 仮置き（実例で未確認）: 背景アリーナの大きさ、範囲の半径換算、扇形・直線範囲・ドーナツのパラメータの意味、
//   アイコン類の「角度 0° = 上向き」、回転記号の flags による左右反転、テキストの中央揃え。
//   値の定義はこのファイル冒頭の定数と各 draw 関数のコメントにまとめている。

import type { StratBoard, StratBoardColor, StratBoardObject } from './decode.ts';
import { backgroundName, JOB_ICON_IMAGE_PX, jobIconContentBox, jobIconHref, objectTypeName } from './object-types.ts';

export const BOARD_WIDTH = 512;
export const BOARD_HEIGHT = 384;

const CX = BOARD_WIDTH / 2;
const CY = BOARD_HEIGHT / 2;

/** 円形アリーナの半径（仮置き。ボード高さの約 92%） */
const ARENA_RADIUS = 176;
/** 範囲（円・扇形・ドーナツ）の半径: サイズ 100% あたりの px（仮置き） */
const AOE_RADIUS_PER_100 = 50;
/** トークン（ロール・ジョブ・マーカー）の半径: サイズ 100% あたりの px */
const TOKEN_RADIUS_PER_100 = 11;
/** ジョブアイコンの一辺 = トークンの直径 × この倍率（見やすさのため少し大きくする） */
const JOB_ICON_SCALE = 1.2;
/** 範囲系アイコン（頭割り・1 人用範囲など）の半径: サイズ 100% あたりの px */
const MARKER_RADIUS_PER_100 = 20;
/** 記号（○×△□・回転・矢印）の半径: サイズ 100% あたりの px */
const SYMBOL_RADIUS_PER_100 = 16;
/** テキストの文字サイズ: サイズ 100% あたりの px */
const TEXT_SIZE_PER_100 = 14;
const ENEMY_RADIUS_PER_100: Readonly<Record<number, number>> = { 60: 14, 62: 22, 64: 32 };
/**
 * 敵の色はサイズ区分で固定する（オーナー指定: 大 = 紫、中 = 青、小 = 赤）。
 * デコードされたオブジェクトの色フィールドは使わない（透明度だけは従来どおり適用する）。
 */
const ENEMY_COLORS: Readonly<Record<number, string>> = { 60: '#e0474c', 62: '#3f8fe0', 64: '#9b59d0' };

// ---------------------------------------------------------------------------
// 種別 → 描画カテゴリ

/** 描画レイヤー（小さいほど先に描く＝下になる）。読みやすさ優先の仮置き */
const Layer = { Area: 0, Enemy: 1, Token: 2, Text: 3 } as const;
type Layer = (typeof Layer)[keyof typeof Layer];

type Category =
	| 'circle-aoe'
	| 'fan-aoe'
	| 'line-aoe'
	| 'donut-aoe'
	| 'range-marker'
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
	// ターゲットマーカー
	[65, 66, 67, 68, 69, 115, 116, 117].forEach((id, i) => m.set(id, { label: `攻${i + 1}`, fill: '#c0503a', shape: 'square' }));
	[70, 71, 72].forEach((id, i) => m.set(id, { label: `足${i + 1}`, fill: '#b08a2e', shape: 'square' }));
	[73, 74].forEach((id, i) => m.set(id, { label: `禁${i + 1}`, fill: '#3a78b0', shape: 'square' }));
	m.set(75, { label: '□', fill: '#8a5cc0', shape: 'square' });
	m.set(76, { label: '○', fill: '#8a5cc0', shape: 'square' });
	m.set(77, { label: '＋', fill: '#8a5cc0', shape: 'square' });
	m.set(78, { label: '△', fill: '#8a5cc0', shape: 'square' });
	m.set(131, { label: 'LO', fill: '#d0453b', shape: 'circle' });
	m.set(132, { label: 'LO', fill: '#3f7fe0', shape: 'circle' });
	m.set(133, { label: 'LO', fill: '#9b59d0', shape: 'circle' });
	m.set(134, { label: 'LO', fill: '#3aa35a', shape: 'circle' });
	m.set(113, { label: '強', fill: '#3a8fc0', shape: 'circle' });
	m.set(114, { label: '弱', fill: '#b0503a', shape: 'circle' });
	return m;
})();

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
	}
	if (typeId in RANGE_MARKER_LABELS) return 'range-marker';
	if (TOKENS.has(typeId)) return 'token';
	return 'fallback';
}

const CATEGORY_LAYER: Readonly<Record<Category, Layer>> = {
	'field': Layer.Area,
	'circle-aoe': Layer.Area,
	'fan-aoe': Layer.Area,
	'line-aoe': Layer.Area,
	'donut-aoe': Layer.Area,
	'range-marker': Layer.Area,
	'line': Layer.Area,
	'symbol': Layer.Area,
	'enemy': Layer.Enemy,
	'token': Layer.Token,
	'fallback': Layer.Token,
	'text': Layer.Text,
};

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

/**
 * 円形範囲（種別 9）: 中心 (x, y)、半径 = サイズ% × 0.5 px（サイズ 100% で半径 50px）。仮置き。
 * 参考資料（XIVPlan）の換算 size × 2.47 はサイズ 100% で半径 247px とボード高さ 384 を超えるため採用していない。
 */
function drawCircleAoe(o: StratBoardObject): string {
	const r = AOE_RADIUS_PER_100 * scale(o);
	const c = rgb(o.color);
	return `<circle cx="${n(o.x)}" cy="${n(o.y)}" r="${n(r)}" fill="${c}" fill-opacity="0.35" stroke="${c}" stroke-width="1.5"/>`;
}

/**
 * 扇形範囲（種別 10）: 中心 (x, y)、半径は円形範囲と同じ換算。
 * 方向 = 角度（0° = 上、時計回り。仮置き）、弧の角度 = パラメータ A（度。0 以下なら 90° とみなす）。
 */
function drawFanAoe(o: StratBoardObject): string {
	const r = AOE_RADIUS_PER_100 * scale(o);
	const span = o.paramA > 0 ? Math.min(o.paramA, 360) : 90;
	const c = rgb(o.color);
	const style = `fill="${c}" fill-opacity="0.35" stroke="${c}" stroke-width="1.5"`;
	if (span >= 360) return `<circle cx="${n(o.x)}" cy="${n(o.y)}" r="${n(r)}" ${style}/>`;
	// 回転前は上向き（-90°）を中心に ±span/2 の扇形を描き、rotate(angle) で向きを付ける
	const a0 = ((-90 - span / 2) * Math.PI) / 180;
	const a1 = ((-90 + span / 2) * Math.PI) / 180;
	const p0 = [o.x + r * Math.cos(a0), o.y + r * Math.sin(a0)];
	const p1 = [o.x + r * Math.cos(a1), o.y + r * Math.sin(a1)];
	const large = span > 180 ? 1 : 0;
	const d = `M${n(o.x)} ${n(o.y)} L${n(p0[0])} ${n(p0[1])} A${n(r)} ${n(r)} 0 ${large} 1 ${n(p1[0])} ${n(p1[1])} Z`;
	return `<path d="${d}" transform="rotate(${n(o.angle)} ${n(o.x)} ${n(o.y)})" ${style}/>`;
}

/**
 * 直線範囲（種別 1）: (x, y) を中心とした矩形を角度方向（0° = 上、時計回り。仮置き）に向ける。
 * 長さ = パラメータ A（px、0 以下なら 200）、幅 = パラメータ B（px、0 以下なら 40）、どちらもサイズ% を掛ける。仮置き。
 */
function drawLineAoe(o: StratBoardObject): string {
	const s = scale(o);
	const len = (o.paramA > 0 ? o.paramA : 200) * s;
	const w = (o.paramB > 0 ? o.paramB : 40) * s;
	const c = rgb(o.color);
	return `<rect x="${n(o.x - w / 2)}" y="${n(o.y - len / 2)}" width="${n(w)}" height="${n(len)}" transform="rotate(${n(o.angle)} ${n(o.x)} ${n(o.y)})" fill="${c}" fill-opacity="0.35" stroke="${c}" stroke-width="1.5"/>`;
}

/**
 * ドーナツ範囲（種別 17）: 外円の半径は円形範囲と同じ換算。
 * 内円の半径 = 外円 × パラメータ A%（1〜99 のとき。それ以外は 50%）。仮置き。
 */
function drawDonutAoe(o: StratBoardObject): string {
	const R = AOE_RADIUS_PER_100 * scale(o);
	const ratio = o.paramA > 0 && o.paramA < 100 ? o.paramA / 100 : 0.5;
	const r = R * ratio;
	const c = rgb(o.color);
	const ring = (rad: number) => `M${n(o.x + rad)} ${n(o.y)} A${n(rad)} ${n(rad)} 0 1 0 ${n(o.x - rad)} ${n(o.y)} A${n(rad)} ${n(rad)} 0 1 0 ${n(o.x + rad)} ${n(o.y)} Z`;
	return `<path d="${ring(R)} ${ring(r)}" fill-rule="evenodd" fill="${c}" fill-opacity="0.35" stroke="${c}" stroke-width="1.5"/>`;
}

/**
 * 範囲系アイコン（頭割り・1 人用範囲・塔など）: 中心 (x, y)、半径 = サイズ% × 0.2 px の円 + 短いラベル。
 * ゲーム側の色は固定なので、オブジェクトの色（既定は白）ではなく橙系の固定色で描く。
 */
function drawRangeMarker(o: StratBoardObject): string {
	const r = MARKER_RADIUS_PER_100 * scale(o);
	const text = RANGE_MARKER_LABELS[o.typeId] ?? '?';
	return (
		`<circle cx="${n(o.x)}" cy="${n(o.y)}" r="${n(r)}" fill="#f08a3c" fill-opacity="0.3" stroke="#f5a65c" stroke-width="1.5" stroke-dasharray="4 2"/>` +
		label(o.x, o.y, text, Math.max(7, Math.min(12, r * 0.6)), '#ffd7b0')
	);
}

/** フィールド（種別 4 / 8 / 124 / 125）: サイズ% × 1.6 px を半径（半辺）とする円・正方形。仮置き */
function drawField(o: StratBoardObject): string {
	const r = 160 * scale(o);
	const checkered = o.typeId === 4 || o.typeId === 8;
	const fill = checkered ? '#4a5568' : '#5b5f66';
	return o.typeId === 4 || o.typeId === 124
		? `<circle cx="${n(o.x)}" cy="${n(o.y)}" r="${n(r)}" fill="${fill}" fill-opacity="0.6" stroke="#aab" stroke-width="1"/>`
		: `<rect x="${n(o.x - r)}" y="${n(o.y - r)}" width="${n(2 * r)}" height="${n(2 * r)}" transform="rotate(${n(o.angle)} ${n(o.x)} ${n(o.y)})" fill="${fill}" fill-opacity="0.6" stroke="#aab" stroke-width="1"/>`;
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
 * 記号（○ × △ □、強調記号、矢印、回転）: 中心 (x, y)、半径 = サイズ% × 0.16 px。色はオブジェクトの色。
 * 回転（種別 103）は flags の 2 ビット目が立っていれば左右反転（反時計回り）とみなす（仮置き）。
 */
function drawSymbol(o: StratBoardObject): string {
	const r = SYMBOL_RADIUS_PER_100 * scale(o);
	const c = rgb(o.color);
	const sw = n(Math.max(1.5, r / 6));
	const { x, y } = o;
	const highlight = o.typeId >= 135 && o.typeId <= 138;
	const base = highlight ? `fill="${c}" fill-opacity="0.25" stroke="${c}" stroke-width="${sw}"` : `fill="none" stroke="${c}" stroke-width="${sw}"`;
	const rot = `transform="rotate(${n(o.angle)} ${n(x)} ${n(y)})"`;
	switch (o.typeId) {
		case 87:
		case 135:
			return `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" ${base}/>`;
		case 88:
		case 136: {
			const k = r * 0.75;
			return `<path d="M${n(x - k)} ${n(y - k)} L${n(x + k)} ${n(y + k)} M${n(x + k)} ${n(y - k)} L${n(x - k)} ${n(y + k)}" ${rot} ${base} stroke-linecap="round"/>`;
		}
		case 89:
		case 138: {
			const pts = [-90, 30, 150].map((a) => `${n(x + r * Math.cos((a * Math.PI) / 180))},${n(y + r * Math.sin((a * Math.PI) / 180))}`);
			return `<polygon points="${pts.join(' ')}" ${rot} ${base} stroke-linejoin="round"/>`;
		}
		case 90:
		case 137: {
			const k = r * 0.8;
			return `<rect x="${n(x - k)}" y="${n(y - k)}" width="${n(2 * k)}" height="${n(2 * k)}" ${rot} ${base}/>`;
		}
		case 94: {
			// 上向き矢印（0° = 上、時計回り）
			const d = `M${n(x)} ${n(y + r)} L${n(x)} ${n(y - r)} M${n(x - r * 0.5)} ${n(y - r * 0.5)} L${n(x)} ${n(y - r)} L${n(x + r * 0.5)} ${n(y - r * 0.5)}`;
			return `<path d="${d}" ${rot} fill="none" stroke="${c}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>`;
		}
		default: {
			// 回転（103 / 139 = 時計回り、140 = 反時計回り）: 約 300° の円弧 + 矢じり
			const ccw = o.typeId === 140 || (o.typeId === 103 && (o.flags & 2) !== 0);
			const a0 = (-60 * Math.PI) / 180;
			const a1 = (240 * Math.PI) / 180;
			const p0 = [x + r * Math.cos(a0), y + r * Math.sin(a0)];
			const p1 = [x + r * Math.cos(a1), y + r * Math.sin(a1)];
			// 終点 p1 での進行方向（時計回りの接線）に矢じりを付ける
			const t = [-Math.sin(a1), Math.cos(a1)];
			const nrm = [Math.cos(a1), Math.sin(a1)];
			const h = r * 0.45;
			const tip = [p1[0] + t[0] * h * 0.6, p1[1] + t[1] * h * 0.6];
			const b1 = [p1[0] + nrm[0] * h * 0.6, p1[1] + nrm[1] * h * 0.6];
			const b2 = [p1[0] - nrm[0] * h * 0.6, p1[1] - nrm[1] * h * 0.6];
			const mirror = ccw ? ` translate(${n(2 * x)} 0) scale(-1 1)` : '';
			return (
				`<g transform="rotate(${n(o.angle)} ${n(x)} ${n(y)})${mirror}">` +
				`<path d="M${n(p0[0])} ${n(p0[1])} A${n(r)} ${n(r)} 0 1 1 ${n(p1[0])} ${n(p1[1])}" fill="none" stroke="${c}" stroke-width="${sw}" stroke-linecap="round"/>` +
				`<polygon points="${n(tip[0])},${n(tip[1])} ${n(b1[0])},${n(b1[1])} ${n(b2[0])},${n(b2[1])}" fill="${c}"/>` +
				`</g>`
			);
		}
	}
}

/**
 * 敵（種別 60 / 62 / 64）: 半径 = 区分ごとの基準（小 14 / 中 22 / 大 32 px）× サイズ%。円 + 区分ラベル + 向きの三角。
 * 色は区分ごとの固定色（ENEMY_COLORS。小 = 赤、中 = 青、大 = 紫）で、塗り・枠・三角を同色にする。
 */
function drawEnemy(o: StratBoardObject): string {
	const r = (ENEMY_RADIUS_PER_100[o.typeId] ?? 20) * scale(o);
	const text = o.typeId === 60 ? '敵小' : o.typeId === 62 ? '敵中' : '敵大';
	// categoryOf が 60 / 62 / 64 だけを敵に振り分けるので、区分は必ず決まる（?? は型のための保険）
	const c = ENEMY_COLORS[o.typeId] ?? ENEMY_COLORS[64];
	// 向きを示す小さな三角（0° = 上、時計回り。仮置き）
	const tip = `<polygon points="${n(o.x)},${n(o.y - r - 6)} ${n(o.x - 5)},${n(o.y - r + 1)} ${n(o.x + 5)},${n(o.y - r + 1)}" fill="${c}" transform="rotate(${n(o.angle)} ${n(o.x)} ${n(o.y)})"/>`;
	return (
		`<circle cx="${n(o.x)}" cy="${n(o.y)}" r="${n(r)}" fill="${c}" fill-opacity="0.75" stroke="${c}" stroke-width="2"/>` +
		tip +
		label(o.x, o.y, text, Math.max(8, Math.min(14, r * 0.5)))
	);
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
 * ジョブ・クラス・ロール（アイコンの対応があるもの）: (x, y) を中心に一辺 = トークン直径 × 1.2 の画像を置き、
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

function drawObject(o: StratBoardObject, category: Category): string {
	switch (category) {
		case 'circle-aoe':
			return drawCircleAoe(o);
		case 'fan-aoe':
			return drawFanAoe(o);
		case 'line-aoe':
			return drawLineAoe(o);
		case 'donut-aoe':
			return drawDonutAoe(o);
		case 'range-marker':
			return drawRangeMarker(o);
		case 'field':
			return drawField(o);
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

function drawBackground(backgroundId: number, id: (s: string) => string): string {
	const defs =
		`<defs>` +
		`<pattern id="${id('checker')}" width="64" height="64" patternUnits="userSpaceOnUse" x="${CX}" y="${CY}">` +
		`<rect width="64" height="64" fill="#3b4656"/><rect width="32" height="32" fill="#4a5668"/><rect x="32" y="32" width="32" height="32" fill="#4a5668"/>` +
		`</pattern>` +
		`<pattern id="${id('grid')}" width="32" height="32" patternUnits="userSpaceOnUse" x="${CX}" y="${CY}">` +
		`<path d="M32 0 L0 0 0 32" fill="none" stroke="#ffffff" stroke-opacity="0.12" stroke-width="1"/>` +
		`</pattern>` +
		`</defs>`;
	const base = `<rect width="${BOARD_WIDTH}" height="${BOARD_HEIGHT}" fill="#1b2430"/>`;
	const known = backgroundId in ARENA_STYLES;
	const style = ARENA_STYLES[backgroundId];
	if (!known) {
		// 未知の背景 ID: 矩形 + グリッドの汎用ボード
		return (
			defs +
			base +
			`<rect x="8" y="8" width="${BOARD_WIDTH - 16}" height="${BOARD_HEIGHT - 16}" fill="#2a3442" stroke="#5a6a7c" stroke-width="2"/>` +
			`<rect x="8" y="8" width="${BOARD_WIDTH - 16}" height="${BOARD_HEIGHT - 16}" fill="url(#${id('grid')})"/>`
		);
	}
	if (style === null) return defs + base;
	const fill = style.checkered ? `url(#${id('checker')})` : '#4b4f57';
	const stroke = `stroke="#c9d3df" stroke-opacity="0.7" stroke-width="2"`;
	let arena: string;
	switch (style.shape) {
		case 'circle':
			arena = `<circle cx="${CX}" cy="${CY}" r="${ARENA_RADIUS}" fill="${fill}" ${stroke}/>`;
			break;
		case 'square':
			arena = `<rect x="${CX - ARENA_RADIUS}" y="${CY - ARENA_RADIUS}" width="${2 * ARENA_RADIUS}" height="${2 * ARENA_RADIUS}" fill="${fill}" ${stroke}/>`;
			break;
		case 'full':
			arena = `<rect width="${BOARD_WIDTH}" height="${BOARD_HEIGHT}" fill="${fill}"/>`;
			break;
	}
	return defs + base + arena;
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
 * 描画順は「範囲・線・記号 → 敵 → トークン → テキスト」（同じレイヤー内はデコード順）。
 */
export function renderBoardSvg(board: StratBoard, options: RenderOptions = {}): string {
	const prefix = options.idPrefix ?? 'sb';
	const id = (s: string) => `${prefix}-${s}`;
	const caption = boardCaption(board);
	const ariaLabel = caption.title === '' ? caption.backgroundName : `${caption.title}（${caption.backgroundName}）`;

	const items = board.objects.map((o, index) => {
		const category = categoryOf(o.typeId);
		return { o, index, category, layer: CATEGORY_LAYER[category] };
	});
	items.sort((a, b) => a.layer - b.layer || a.index - b.index);

	const body = items
		.map(({ o, index, category }) => {
			const opacity = transparencyToOpacity(o.color.transparency);
			const op = opacity < 1 ? ` opacity="${n(opacity)}"` : '';
			return `<g data-index="${index}" data-type="${o.typeId}" data-category="${category}"${op}>${drawObject(o, category)}</g>`;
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
