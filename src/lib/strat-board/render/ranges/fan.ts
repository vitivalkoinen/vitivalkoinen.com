// 扇形範囲（種別 10）と、扇形の配置（ピボット・回転・反転）。配置はドーナツの欠けた輪（donut.ts）も使う。

import type { StratBoardObject } from '../../decode.ts';
import { RANGE } from '../constants.ts';
import { aoeGradient, deg2rad, n, scale, type DrawContext } from '../helpers.ts';
import { drawCircleAoe } from './circle.ts';

/**
 * ピボットを決める外接矩形の半径（サイズ 100% あたりの px）。見える範囲の半径（RANGE.RADIUS_PER_100 = 247.5）ではなく、
 * それより少し大きい 256 の扇の外接矩形の中心が格納座標になる、とすると次の 2 件の実測が x・y とも 0.1 px 以内で合う（サイズ 50）:
 *   - 扇形 弧 90°（テストベクタ 5）: 要 (384.03, 128.09) → 格納座標 (448, 64) のずれ (+63.97, −64.09)。予測 (+64, −64)
 *   - ドーナツ 弧 140°（テストベクタ 11）: 要 (360.03, 198.95) → 格納座標 (424, 184) のずれ (+63.97, −14.95)。予測 (+64, −14.97)
 */
const PIVOT_BOX_RADIUS_PER_100 = 256; // ベクタ 5・11 実測（2026-12-06）

/**
 * 弧 90° 未満の扇のピボットの x の補正（R 単位。上の 256 の外接矩形の中心からの、要から見て右向きのずれ）。
 * 弧の角度ごとの実測で、間は線形補間、30° 未満は 30° の値、90° で 0。y は補正なし（256 の外接矩形の式のまま）。
 *   - 30°: 要 → 格納座標の x = 0.31R（テストベクタ 3。角度 −104°・flags 1 / 7 の 8 件の橙の領域の当てはめ。
 *     y を 256 の式 (−0.517R) にすると IoU 0.892 → 0.913）。0.31 − 0.2586 = +0.0514
 *   - 40°: 要 → 格納座標 = (+44.6, −63.9) @ サイズ 50 = (+0.360R, −0.516R)（テストベクタ 12。角度 0・flags 1 / 3 / 5 / 7 の
 *     4 件で一致）。256 の式の予測 (+0.332R, −0.517R) との差 +0.028
 */
const PIVOT_X_CORRECTION: readonly (readonly [number, number])[] = [
	[30, 0.0514], // ベクタ 3 実測（2026-12-05、2026-12-06 に 256 の式基準へ換算）
	[40, 0.028], // ベクタ 12 実測（2026-12-06）
	[90, 0], // ベクタ 5 実測（2026-12-06）
];

/** 弧の角度 span（90° 未満）での PIVOT_X_CORRECTION の線形補間（30° 未満は 30° の値） */
function pivotXCorrection(span: number): number {
	const t = PIVOT_X_CORRECTION;
	if (span <= t[0][0]) return t[0][1];
	for (let i = 1; i < t.length; i++) {
		const [s0, c0] = t[i - 1];
		const [s1, c1] = t[i];
		if (span <= s1) return c0 + ((c1 - c0) * (span - s0)) / (s1 - s0);
	}
	return 0;
}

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
 * 半径 PIVOT_BOX_RADIUS_PER_100 の扇の外接矩形の中心（= 見える扇の外接矩形の中心 × 256 / 247.5）で、弧 90° 未満は
 * x にだけ補正（PIVOT_X_CORRECTION）を足す。実測は弧 30°・40°・90°・140°（140° はドーナツの欠けた輪）で、
 * それ以外の角度は補間・外挿。弧が 270° を超えると外接矩形の中心は要と一致し、360° の円（drawFanAoe）へ連続する。
 */
function fanPivot(span: number): [number, number] {
	const k = PIVOT_BOX_RADIUS_PER_100 / RANGE.RADIUS_PER_100;
	const [bx, by] = fanBoxCenter(span);
	return [bx * k + (span < 90 ? pivotXCorrection(span) : 0), by * k];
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
 *   - flags はビットフィールド（ビット 0 = 表示、1 = 左右反転、2 = 上下反転、3 = ロック）。反転は格納座標を軸に、
 *     回転前の扇にかかる。テストベクタ 12（角度 0・弧 40°）で 3 = 左右反転、5 = 上下反転、7 = 両方（= 180° 回転）を確認した。
 *   - 弧の角度 360 はただの円形範囲と同じ（オーナー談）。円形範囲（drawCircleAoe）と同じく中心 = 格納座標の円で描く。
 */
export function drawFanAoe(o: StratBoardObject, ctx: DrawContext): string {
	const R = RANGE.RADIUS_PER_100 * scale(o);
	const span = o.paramA > 0 ? Math.min(o.paramA, 360) : 90;
	const g = `${ctx.uid}-fill`;
	if (span >= 360) return drawCircleAoe(o, ctx);
	// 未回転の扇: 要 = 原点、0° = 上 (0, -R) から時計回りに span 度
	const p1 = [R * Math.sin(deg2rad(span)), -R * Math.cos(deg2rad(span))];
	const large = span > 180 ? 1 : 0;
	const d = `M0 0 L0 ${n(-R)} A${n(R)} ${n(R)} 0 ${large} 1 ${n(p1[0])} ${n(p1[1])} Z`;
	return `<defs>${aoeGradient(g, o.color, 0, 0, R)}</defs><path d="${d}" transform="${fanTransform(o, span, R)}" fill="url(#${g})"/>`;
}
