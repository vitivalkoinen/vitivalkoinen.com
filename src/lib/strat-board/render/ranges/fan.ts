// 扇形範囲（種別 10）と、扇形の配置（ピボット・回転・反転）。配置はドーナツの欠けた輪（donut.ts）も使う。

import type { StratBoardObject } from '../../decode.ts';
import { RANGE } from '../constants.ts';
import { aoeGradient, deg2rad, n, scale, type DrawContext } from '../helpers.ts';

/**
 * ピボットを決める外接矩形の半径（サイズ 100% あたりの px）。見える範囲の半径（RANGE.RADIUS_PER_100 = 247.5）ではなく、
 * それより少し大きい 256 の扇の外接矩形の中心が格納座標になる、とすると次の 2 件の実測が x・y とも 0.1 px 以内で合う（サイズ 50）:
 *   - 扇形 弧 90°（テストベクタ 5）: 要 (384.03, 128.09) → 格納座標 (448, 64) のずれ (+63.97, −64.09)。予測 (+64, −64)
 *   - ドーナツ 弧 140°（テストベクタ 11）: 要 (360.03, 198.95) → 格納座標 (424, 184) のずれ (+63.97, −14.95)。予測 (+64, −14.97)
 */
const PIVOT_BOX_RADIUS_PER_100 = 256; // ベクタ 5・11 実測（2026-12-06）

/**
 * 弧 30° の扇のピボットの補正（R 単位、外接矩形の中心からのずれ）。テストベクタ 3 の扇（角度 −104°・flags 1 / 7、
 * 橙の領域の当てはめ）で求めた値で、上の 256 の外接矩形による予測 (+0.009, −0.017) と合わない（未再検証）。
 */
const FAN30_PIVOT_CORRECTION: readonly [number, number] = [0.06, 0]; // ベクタ 3 実測（2026-12-05）

/** 未回転の扇（要 = 原点、0° = 上から時計回りに span 度、半径 1）の外接矩形の中心 */
function fanBoxCenter(span: number): [number, number] {
	const xs = [0];
	const ys = [0];
	const add = (deg: number) => {
		xs.push(Math.sin(deg2rad(deg)));
		ys.push(-Math.cos(deg2rad(deg)));
	};
	add(0);
	add(span);
	for (const q of [90, 180, 270]) if (q < span) add(q);
	return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
}

/**
 * 扇形の格納座標（ピボット）の、要から見た位置（未回転・R = 1 の単位）。
 *   - 弧 90° 以上: 半径 PIVOT_BOX_RADIUS_PER_100 の扇の外接矩形の中心（= 見える扇の外接矩形の中心 × 256 / 247.5）。
 *     実測は 90°・140° の 2 点で、それ以外の角度は未校正。
 *   - 弧 90° 未満: 見える扇の外接矩形の中心に補正を加える。補正は 30° の実測値（FAN30_PIVOT_CORRECTION）と
 *     90° での上記の値の間を線形補間し、30° 未満は 30° の値を使う（従来どおり）。
 */
function fanPivot(span: number): [number, number] {
	const k = PIVOT_BOX_RADIUS_PER_100 / RANGE.RADIUS_PER_100;
	const [bx, by] = fanBoxCenter(span);
	if (span >= 90) return [bx * k, by * k];
	const [b90x, b90y] = fanBoxCenter(90);
	const c90: [number, number] = [b90x * (k - 1), b90y * (k - 1)];
	const f = Math.max(0, (span - 30) / (90 - 30));
	const [c30x, c30y] = FAN30_PIVOT_CORRECTION;
	return [bx + c30x + (c90[0] - c30x) * f, by + c30y + (c90[1] - c30y) * f];
}

/**
 * 扇形（未回転・要 = 原点）を格納座標へ置く transform。ピボット（fanPivot）を (x, y) に合わせ、
 * そこを軸に角度・反転（flags の 2 / 4）をかける。
 */
export function fanTransform(o: StratBoardObject, span: number, R: number): string {
	const [px, py] = fanPivot(span);
	const fx = (o.flags & 2) !== 0 ? -1 : 1;
	const fy = (o.flags & 4) !== 0 ? -1 : 1;
	return `translate(${n(o.x)} ${n(o.y)}) rotate(${n(o.angle)}) scale(${fx} ${fy}) translate(${n(-px * R)} ${n(-py * R)})`;
}

/**
 * 扇形範囲（種別 10）。テストベクタ 3・5 のゲーム内スクショで実測した解釈（docs/specs/01-strategy-board.md）:
 *   - 半径 R = サイズ% × 2.475 px（円形範囲と同じ RANGE.RADIUS_PER_100。テストベクタ 5 で同じ大きさを確認）。
 *     弧の角度 = パラメータ A（度。0 以下なら 90° とみなす）。テストベクタ 5 で A = 90 の扇が角度 0 で上から右へ 90° 開くことを確認した。
 *   - 扇は角度 θ の方向（0° = 上、時計回り）から時計回りに弧の角度ぶん開く（θ は扇の中心線ではなく片側の辺）。
 *   - 格納座標 (x, y) は要（広がり始める点）ではなく、未回転の扇の外接矩形の中心付近（fanPivot。弧 90° 以上は半径 256 / 100% の
 *     扇の外接矩形の中心）。
 *     回転・反転はこの点を軸にかかる。
 *   - flags の 2 / 4 のビットを左右 / 上下の反転とみなす（実例は 7 = 両方 = 180° 回転のみで、片方だけの場合は未校正）。
 */
export function drawFanAoe(o: StratBoardObject, ctx: DrawContext): string {
	const R = RANGE.RADIUS_PER_100 * scale(o);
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
