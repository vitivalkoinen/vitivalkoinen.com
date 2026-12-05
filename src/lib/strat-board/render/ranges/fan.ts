// 扇形範囲（種別 10）と、扇形の配置（ピボット・回転・反転）。配置はドーナツの欠けた輪（donut.ts）も使う。

import type { StratBoardObject } from '../../decode.ts';
import { RANGE } from '../constants.ts';
import { aoeGradient, deg2rad, n, scale, type DrawContext } from '../helpers.ts';

/**
 * 扇形範囲の格納座標（ピボット）の位置の補正。未回転の扇（要 = 原点、0° = 上から時計回りに弧の角度ぶん）で、
 * 要から見たピボットの位置は外接矩形の中心付近で、そこからのずれ（半径 R 単位）を弧の角度ごとに実測した:
 *   - 弧 30°（テストベクタ 3）: x +0.06、y 0
 *   - 弧 90°（テストベクタ 5）: x +0.017、y −0.018（要 (384.03, 128.09) と格納座標 (448, 64)、R = 123.75）。
 *     要は 2 本の直線の縁の半値の位置から求めた（当初は縁の内側を測っており要 (384.9, 127.5)・補正 (+0.013, −0.017) だった）。
 * 間の角度は線形補間、範囲外は端の値を使う（30°・90° 以外は未校正）。
 */
const FAN_PIVOT_CORRECTIONS: ReadonlyArray<readonly [span: number, dx: number, dy: number]> = [
	[30, 0.06, 0], // ベクタ 3 実測（橙の領域の当てはめ、2026-12-05）
	[90, 0.017, -0.018], // ベクタ 5 実測（ベクタ 6 とのクロスチェックで縁の半値に測り直し、2026-12-05）
];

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
 *   - 格納座標 (x, y) は要（広がり始める点）ではなく、未回転の扇の外接矩形の中心付近（fanPivot）。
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
