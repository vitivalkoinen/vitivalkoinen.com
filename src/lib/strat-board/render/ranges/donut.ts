// ドーナツ範囲（種別 17）。

import type { StratBoardObject } from '../../decode.ts';
import { RANGE } from '../constants.ts';
import { aoeColor, deg2rad, n, scale } from '../helpers.ts';
import { fanTransform } from './fan.ts';

/**
 * ドーナツ範囲（種別 17）。テストベクタ 5（サイズ 50、A = 360、B = 50、透明度 30）のスクショで実測:
 *   - 外円の半径 = 円形範囲と同じ（サイズ% × 2.475 px。外縁の半値で実測 123.58 @ サイズ 50）。中心 = 格納座標。
 *   - 内円の半径 = パラメータ B × サイズ%（実測 24.5〜24.8、内縁の半値で 24.75 @ B = 50・サイズ 50）。サイズ 50 の例しかないため、
 *     「B × サイズ%」と「B ÷ 2（サイズに依らない）」の区別は未確定。B が 0 以下なら外円の 50%（仮置き）。
 *   - パラメータ A = 弧の角度（度）とみなす（実例は 360 = 全周のみ）。360 未満は扇形と同じ配置（片側の辺 = 角度、
 *     格納座標 = 外接矩形の中心付近）の欠けた輪で描くが、未校正。
 *   - 塗りはグラデーションのない一様な橙（スクショで内側から外縁まで同じ色。透明度 30 を除くと ≈ (254, 144, 32)）。
 */
export function drawDonutAoe(o: StratBoardObject): string {
	const s = scale(o);
	const R = RANGE.RADIUS_PER_100 * s;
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
