// 移動円（種別 126）。

import type { StratBoardObject } from '../../decode.ts';
import { RANGE } from '../constants.ts';
import { gimmick, n, scale, type DrawContext } from '../helpers.ts';

/** 移動円（126）の範囲の半径: サイズ 100% あたりの px = 円形範囲の 1/4 */
const MOVING_CIRCLE_RADIUS_PER_100 = RANGE.RADIUS_PER_100 / 4; // ベクタ 5 実測（外縁の半値 30.98 @ サイズ 50、2026-12-05）

/**
 * 移動円（126）の中のアイコン: 内側の円（桃橙の縁）+ 下向き（角度 0 での移動方向）の 3 連シェブロン（上から橙・黄・白、赤の縁取り）。
 * 実測（テストベクタ 5）: 内側の円の半径 ≈ 16.8、シェブロンの中心線は 橙 (±9.5, −8.2)→(0, −2.5)、黄 (±9.5, −0.9)→(0, 4.8)、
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

/** 移動円（126）: 縁が桃色に光る範囲（半径 = 円形範囲の 1/4）+ 移動方向の 3 連シェブロン。色は固定色（色フィールドは使わない） */
export function drawMovingCircle(o: StratBoardObject, ctx: DrawContext): string {
	const r = MOVING_CIRCLE_RADIUS_PER_100 * scale(o);
	const g = `${ctx.uid}-fill`;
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
