// 距離減衰（種別 16）と距離減衰（プレイヤー）（種別 107）。

import type { StratBoardObject } from '../../decode.ts';
import { RANGE, type GradientStop } from '../constants.ts';
import { aoeGradient, arcPath, gimmick, n, scale, type DrawContext } from '../helpers.ts';

/** 距離減衰（16）の範囲の半径: サイズ 100% あたりの px = 円形範囲の 1/2 */
const PROXIMITY_RADIUS_PER_100 = RANGE.RADIUS_PER_100 / 2; // ベクタ 5 実測（外縁の半値 61.94 @ サイズ 50、2026-12-05）

/**
 * 距離減衰（16）の範囲の放射グラデーション（節点の意味は RANGE.GRADIENT_STOPS と同じ）。円形範囲と同じ方法（テストベクタ 5 の #13、
 * 半径 61.94）で測ると（2026-12-05）、内側はほぼ完全に透けていて（0.4〜0.73R で背景のまま）、0.81R 0.07、0.89R 0.37、0.94R 0.66 と
 * 縁の手前で急に濃くなり、0.97R〜外縁が明るい縁（(252, 215, 112)）だった。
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
 * 距離減衰（16）の中央のアイコン: 黄色の円盤 + 細い輪 + 斜め 4 方向の橙の弧（太陽状）。範囲の塗り（半径 = 円形範囲の 1/2）の上に置く。
 * 実測（テストベクタ 5）: 円盤の半径 ≈ 8.3、輪の半径 13.5（太さ ≈ 0.9）、弧の半径 17.5（太さ ≈ 1.8、各 48°、45° / 135° / 225° / 315° を中心）。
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
 * 距離減衰（16）: 橙の範囲（半径 = 円形範囲の 1/2。内側は透け、縁の手前で濃くなる）+ 中央の太陽状のアイコン。
 * 範囲の塗りだけは範囲系と同じく色を乗算する（アイコンは固定色）。
 */
export function drawProximity(o: StratBoardObject, ctx: DrawContext): string {
	const r = PROXIMITY_RADIUS_PER_100 * scale(o);
	const g = `${ctx.uid}-fill`;
	return `<defs>${aoeGradient(g, o.color, o.x, o.y, r, PROXIMITY_GRADIENT_STOPS)}</defs><circle cx="${n(o.x)}" cy="${n(o.y)}" r="${n(r)}" fill="url(#${g})"/>` + gimmick(o, glyphProximityCore());
}

/**
 * 距離減衰（プレイヤー）（107）: 範囲の塗りはなく、照準（濃い青の円盤 + 黒の破線の輪 + 白の角括弧 + 中心の赤い光）の周りに、
 * 外向きの水色の三角（青い縁取り）が 3 つ（下・左上・右上）。
 * 実測（テストベクタ 5）: 照準の中心 = 格納座標の 4.5 上（三角の外接矩形 x ±27・y −20.2〜+26.4 と赤い光の位置から。実例は 1 件）。
 * このずれは公式の描画でも同じとオーナーが確認済み（2026-12-06）で、種別固有の振る舞いとして確定。
 * 寸法（同じくベクタ 5 の実測）: 三角の先端は照準の中心から ≈ 31、底辺は ≈ 15（半幅 9.1）、破線の輪の半径 ≈ 10、角括弧の半辺 ≈ 5.5。
 */
export function glyphProximityPlayer(): string {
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
