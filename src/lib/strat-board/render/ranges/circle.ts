// 円形範囲（種別 9）。

import type { StratBoardObject } from '../../decode.ts';
import { RANGE } from '../constants.ts';
import { aoeGradient, n, scale, type DrawContext } from '../helpers.ts';

/**
 * 円形範囲（種別 9）: 中心 (x, y)、半径 = サイズ% × 2.475 px（サイズ 100% で半径 247.5 px）。
 * テストベクタ 5・6 で実測（サイズ 50 で外縁の半径 123.84 / 123.85、中心 = 格納座標）。パラメータ A/B/C は実例ですべて 0。
 * 見た目（中心が薄く外縁が濃い橙の放射グラデーション + 明るい縁）はスクショと同じ傾向。
 */
export function drawCircleAoe(o: StratBoardObject, ctx: DrawContext): string {
	const r = RANGE.RADIUS_PER_100 * scale(o);
	const g = `${ctx.uid}-fill`;
	return `<defs>${aoeGradient(g, o.color, o.x, o.y, r)}</defs><circle cx="${n(o.x)}" cy="${n(o.y)}" r="${n(r)}" fill="url(#${g})"/>`;
}
