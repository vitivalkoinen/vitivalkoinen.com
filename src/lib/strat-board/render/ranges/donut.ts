// ドーナツ範囲（種別 17）。

import type { StratBoardObject } from '../../decode.ts';
import { RANGE } from '../constants.ts';
import { aoeColor, deg2rad, n, scale } from '../helpers.ts';
import { fanTransform } from './fan.ts';

/**
 * ドーナツ範囲（種別 17）。テストベクタ 5（サイズ 50、A = 360、B = 50）とテストベクタ 11（サイズ 50、A = 360・B = 200 と
 * A = 140・B = 100。いずれも透明度 30）のスクショで実測:
 *   - 外円の半径 = 円形範囲と同じ（サイズ% × 2.475 px。外縁の半値で 123.58（ベクタ 5）・123.95 / 123.94（ベクタ 11）@ サイズ 50）。
 *     全周のときの中心 = 格納座標。
 *   - 内円の半径 = パラメータ B × サイズ%（内縁の半値で 24.75 @ B = 50、99.96 @ B = 200、49.90 @ B = 100。いずれもサイズ 50）。
 *     B に比例し、外円に比例する式（R × B / 250 → 99.0 @ B = 200）は合わない。ただし実例がすべてサイズ 50 のため、
 *     「B × サイズ%」と「B ÷ 2（サイズに依らない）」はなお区別できない（未確定）。B が 0 以下なら外円の 50%（仮置き）。
 *   - パラメータ A = 弧の角度（度）。360 未満は扇形と同じく、角度の方向（0° = 上）から時計回りに A 度の欠けた輪になる
 *     （ベクタ 11: A = 140 で、上向きの辺から時計回りに 140.04°。2 本の辺は要を通る半径方向の直線）。
 *     格納座標は要ではなく扇形と同じピボット（fanTransform。弧 140° で要 = 格納座標 + (−64.0, +14.97) @ サイズ 50、実測 (−63.97, +14.95)）。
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
