// 描画ファイルが共通で使う部品: 文字列のエスケープ・数値の整形・色・配置（place / gimmick）・範囲のグラデーションなど。
// 特定の種別だけが使う部品は、その種別の描画ファイルに置く。

import { OBJECT_FLAGS, type StratBoardColor, type StratBoardObject } from '../decode.ts';
import { GIMMICK, RANGE, type GradientStop } from './constants.ts';

/** 描画関数に渡す文脈: このオブジェクト専用の id 接頭辞（グラデーションなどの定義に使う） */
export interface DrawContext {
	uid: string;
}

/** トークン（ジョブ・ロールの円、フィールドマーカー）の見た目 */
export interface TokenStyle {
	label: string;
	fill: string;
	shape: 'circle' | 'square';
}

// ---------------------------------------------------------------------------
// 文字列・数値

const XML_ESCAPES: Readonly<Record<string, string>> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function esc(s: string): string {
	return s.replace(/[&<>"']/g, (c) => XML_ESCAPES[c] ?? c);
}

/** 小数 2 桁に丸めた数値文字列 */
export function n(v: number): string {
	const r = Math.round(v * 100) / 100;
	return Object.is(r, -0) ? '0' : String(r);
}

export function rgb(c: StratBoardColor): string {
	return `rgb(${c.r},${c.g},${c.b})`;
}

/** 透明度 0〜100（0 = 不透明）→ SVG の opacity 0〜1 */
export function transparencyToOpacity(transparency: number): number {
	return Math.min(1, Math.max(0, 1 - transparency / 100));
}

/** サイズ%（0〜）→ 倍率。0 は 1% とみなす */
export function scale(o: StratBoardObject): number {
	return Math.max(o.size, 1) / 100;
}

/** 図形の下に置く短いラベル（縁取り付きで背景に埋もれないようにする） */
export function label(x: number, y: number, text: string, size: number, fill = '#fff', fontFamily?: string): string {
	const font = fontFamily === undefined ? '' : ` font-family="${esc(fontFamily)}"`;
	return `<text x="${n(x)}" y="${n(y)}" font-size="${n(size)}"${font} fill="${fill}" text-anchor="middle" dominant-baseline="central" stroke="#000" stroke-width="${n(size / 5)}" stroke-opacity="0.6" paint-order="stroke">${esc(text)}</text>`;
}

// ---------------------------------------------------------------------------
// 幾何

export const deg2rad = (d: number) => (d * Math.PI) / 180;

/** 画面の角度（0° = 右、時計回りが正）で半径 r の点 */
export function polar(r: number, deg: number): [number, number] {
	return [r * Math.cos(deg2rad(deg)), r * Math.sin(deg2rad(deg))];
}

/** 画面の角度（0° = 右、時計回り）で a0 → a1 へ時計回りに進む半径 r の円弧の path */
export function arcPath(r: number, a0: number, a1: number): string {
	const [x0, y0] = polar(r, a0);
	const [x1, y1] = polar(r, a1);
	return `M${n(x0)} ${n(y0)} A${n(r)} ${n(r)} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${n(x1)} ${n(y1)}`;
}

/**
 * 端を縦に切った V 字（下向き）の多角形の頂点列: 上の縁が (−h, yt) → (0, yt + d) → (h, yt)、縦の厚み t。
 * d を負にすると上向きの V（山形）になる。
 */
export function veePoints(h: number, yt: number, d: number, t: number): string {
	const pts: ReadonlyArray<readonly [number, number]> = [[-h, yt], [0, yt + d], [h, yt], [h, yt + t], [0, yt + d + t], [-h, yt + t]];
	return pts.map(([x, y]) => `${n(x)},${n(y)}`).join(' ');
}

// ---------------------------------------------------------------------------
// 配置
//
// グリフはサイズ 100%・(0, 0) 中心のローカル座標（単位 = ボード px）で組み、
// translate(x y) rotate(角度) scale(サイズ%) で配置する。

export function place(o: StratBoardObject, body: string): string {
	const rot = o.angle === 0 ? '' : ` rotate(${n(o.angle)})`;
	return `<g transform="translate(${n(o.x)} ${n(o.y)})${rot} scale(${n(scale(o))})">${body}</g>`;
}

/** 「サイズ GIMMICK.MEASURED_SIZE のときのボード px」で組んだグリフを、サイズ 100% の座標に直してから place() で配置する */
export function gimmick(o: StratBoardObject, body: string): string {
	return place(o, `<g transform="scale(${n(100 / GIMMICK.MEASURED_SIZE)})">${body}</g>`);
}

/**
 * 反転（flags のビット 1 = 左右反転、ビット 2 = 上下反転）を、描画済みのオブジェクト（ボード座標の SVG 断片）にかける。
 * 鏡像の軸は格納座標 (x, y) を通り、角度 axisAngle だけ回した向き（= 描画関数がかける回転の、回転前のローカル座標の縦軸・横軸）。
 * つまり「回転前の形を格納座標を軸に反転し、それから回転する」のと同じで、扇形の fanTransform() の
 * rotate(角度) scale(±1 ±1) の順（テストベクタ 12 で確認）に合わせている:
 *   translate(x y) rotate(θ) scale(fx fy) rotate(−θ) translate(−x −y) ∘ translate(x y) rotate(θ) … = translate(x y) rotate(θ) scale(fx fy) …
 * 反転ビットが立っていなければ body をそのまま返す（出力は従来とバイト単位で同じ）。
 */
export function mirror(o: StratBoardObject, axisAngle: number, body: string): string {
	const fx = (o.flags & OBJECT_FLAGS.FLIP_X) !== 0 ? -1 : 1;
	const fy = (o.flags & OBJECT_FLAGS.FLIP_Y) !== 0 ? -1 : 1;
	if (fx === 1 && fy === 1) return body;
	const [rot, unrot] = axisAngle === 0 ? ['', ''] : [` rotate(${n(axisAngle)})`, ` rotate(${n(-axisAngle)})`];
	return `<g transform="translate(${n(o.x)} ${n(o.y)})${rot} scale(${fx} ${fy})${unrot} translate(${n(-o.x)} ${n(-o.y)})">${body}</g>`;
}

// ---------------------------------------------------------------------------
// 範囲系の色

/**
 * 範囲系の色: ゲーム内の橙（RANGE.BASE_COLOR）にオブジェクトの色を乗算する。
 * 実例（テストベクタ 3）の扇は色フィールドが白 (255, 255, 255) で、ゲーム内では橙に見えるため、
 * 色フィールドは「基本色に掛ける色味」と解釈した（白以外の実例はなく、乗算かどうかは未校正）。
 */
export function aoeColor(c: StratBoardColor): { r: number; g: number; b: number } {
	const base = RANGE.BASE_COLOR;
	return {
		r: Math.round((base.r * c.r) / 255),
		g: Math.round((base.g * c.g) / 255),
		b: Math.round((base.b * c.b) / 255),
	};
}

/**
 * 範囲系の塗り（放射グラデーション）の定義。中心（扇なら要）で薄く、外縁に向かって濃くなり、外縁は明るい縁取りになる。
 * 座標は参照する要素のユーザー座標系。ドーナツはスクショでグラデーションがなかったため使わない（drawDonutAoe）。
 */
export function aoeGradient(
	id: string,
	color: StratBoardColor,
	cx: number,
	cy: number,
	r: number,
	stops: ReadonlyArray<GradientStop> = RANGE.GRADIENT_STOPS,
): string {
	const c = aoeColor(color);
	const mix = (v: number, k: number) => Math.round(v + (255 - v) * k);
	return (
		`<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${n(cx)}" cy="${n(cy)}" r="${n(r)}">` +
		stops.map(([at, k, op]) => `<stop offset="${at}" stop-color="rgb(${mix(c.r, k)},${mix(c.g, k)},${mix(c.b, k)})" stop-opacity="${op}"/>`).join('') +
		`</radialGradient>`
	);
}
