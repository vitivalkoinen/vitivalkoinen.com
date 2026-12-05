// フィールドマーカー（種別 79〜82 = A〜D、83〜86 = 1〜4）。

import type { StratBoardObject } from '../decode.ts';
import { TOKEN } from './constants.ts';
import { label, n, scale, type TokenStyle } from './helpers.ts';

/** A/1 赤、B/2 黄、C/3 青、D/4 紫 */
const WAYMARK_COLORS = ['#e0474c', '#e8c43a', '#3f8fe0', '#a45de0']; // 出典不明（Phase 2-b の初期値。色分けはゲームの慣習どおり）
/** フィールドマーカーの塗りの不透明度（背景が透けて見える程度の半透明） */
const FIELD_MARKER_FILL_OPACITY = 0.5; // オーナー指定（Phase 2-c）
/** フィールドマーカーの枠の不透明度（輪郭は読み取れる程度に濃いめの半透明） */
const FIELD_MARKER_STROKE_OPACITY = 0.85; // オーナー指定（Phase 2-c）
/** フィールドマーカーの文字のフォント（OS 標準で表示できる一般的なサンセリフ。ウェブフォントは読み込まない） */
const FIELD_MARKER_FONT_FAMILY = 'Arial, Helvetica, sans-serif'; // オーナー指定（Phase 2-c）

/** フィールドマーカーの種別 ID → 見た目（A〜D は円、1〜4 は四角） */
export function fieldMarkerStyles(): Array<[number, TokenStyle]> {
	return [
		...['A', 'B', 'C', 'D'].map((l, i): [number, TokenStyle] => [79 + i, { label: l, fill: WAYMARK_COLORS[i], shape: 'circle' }]),
		...['1', '2', '3', '4'].map((l, i): [number, TokenStyle] => [83 + i, { label: l, fill: WAYMARK_COLORS[i], shape: 'square' }]),
	];
}

/** フィールドマーカー（A〜D = 79〜82、1〜4 = 83〜86）の種別 ID か */
export function isFieldMarker(typeId: number): boolean {
	return typeId >= 79 && typeId <= 86;
}

/**
 * フィールドマーカー: アルファベット（A〜D）は円、数字（1〜4）は正方形で囲む。
 * 大きさ・位置・色分けは drawToken と同じで、塗りと枠を半透明にし、文字を一般的なサンセリフで描く。
 */
export function drawFieldMarker(o: StratBoardObject, style: TokenStyle): string {
	const r = TOKEN.RADIUS_PER_100 * scale(o);
	const paint = `fill="${style.fill}" fill-opacity="${FIELD_MARKER_FILL_OPACITY}" stroke="#fff" stroke-opacity="${FIELD_MARKER_STROKE_OPACITY}" stroke-width="1.5"`;
	const shape =
		style.shape === 'circle'
			? `<circle cx="${n(o.x)}" cy="${n(o.y)}" r="${n(r)}" ${paint}/>`
			: `<rect x="${n(o.x - r)}" y="${n(o.y - r)}" width="${n(2 * r)}" height="${n(2 * r)}" rx="${n(r * 0.3)}" ${paint}/>`;
	return shape + label(o.x, o.y, style.label, r * 1.2, '#fff', FIELD_MARKER_FONT_FAMILY);
}
