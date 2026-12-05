// 敵（種別 60 = 小、62 = 中、64 = 大）。

import type { StratBoardObject } from '../decode.ts';
import { n, scale } from './helpers.ts';

/** このファイルの drawEnemy() で描く種別（描画カテゴリ 'enemy'。render.ts の種別 → カテゴリの表に入る） */
export const ENEMY_TYPES: readonly number[] = [60, 62, 64];

/**
 * 敵の大きさの基準: 頭の外接矩形の半分の高さ（サイズ 100% あたりの px）。
 * 出典不明（Phase 2-b の円の半径の初期値）。実物の実測とは大・小で差があるが、オーナーの方針で維持（docs/specs/01-strategy-board.md「敵の絵柄」）。
 */
const ENEMY_RADIUS_PER_100: Readonly<Record<number, number>> = { 60: 14, 62: 22, 64: 32 };
/**
 * 敵の色はサイズ区分で固定する（オーナー指定: 大 = 紫、中 = 青、小 = 赤）。
 * デコードされたオブジェクトの色フィールドは使わない（透明度だけは従来どおり適用する）。
 */
const ENEMY_COLORS: Readonly<Record<number, string>> = { 60: '#e0474c', 62: '#3f8fe0', 64: '#9b59d0' }; // オーナー指定（Phase 2-c）
/** 敵の頭の塗り（区分の色 × 0.3 の暗色。実物も内側が暗く、縁と顔が明るい） */
const ENEMY_DARK_COLORS: Readonly<Record<number, string>> = { 60: '#431517', 62: '#132b43', 64: '#2e1b3e' }; // ENEMY_COLORS から算出
/** 敵の顔（目・口）の色（区分の色を白へ 35% 寄せた明色） */
const ENEMY_FACE_COLORS: Readonly<Record<number, string>> = { 60: '#eb878b', 62: '#82b6eb', 64: '#be93e0' }; // ENEMY_COLORS から算出

/**
 * 敵の頭の輪郭（実物の魔物の頭）。テストベクタ 4 の見本（サイズ 100）をデコード座標ごとに切り出し、
 * 座標を原点とするボード px で輪郭をなぞった（2026-12-05）。y は下向きで、角度 0° のとき顎（下に尖った先端）が下。
 *   - h: 輪郭の外接矩形の半分の高さ。描画では h が敵の半径（ENEMY_RADIUS_PER_100 × サイズ%）になるよう縮尺する
 *   - dy: 外接矩形の中心を座標に合わせるための縦のずらし（実物も外接矩形の中心が座標から 1 px 以内）
 *   - face: 顔（ENEMY_EYE / ENEMY_MOUTH、大型の顔で測った座標）の倍率と縦のずらし（中型・小型の顔は大型より小さく、小型は上寄り）
 */
const ENEMY_HEADS: Readonly<Record<number, { h: number; dy: number; face: readonly [scale: number, dy: number]; d: string }>> = {
	// 大（64）: 上へ伸びる湾曲した 2 本の角。角の間は U 字にくぼみ、頭頂は小さく波打つ。頬に小さな棘
	64: {
		h: 26,
		dy: 1,
		face: [1, 0],
		d: 'M0 -14L2 -15.5L4.5 -13.5Q11 -16 10.7 -27C13 -25 22 -21 24 -15L21 -6.5L22.5 -3L0 25L-22.5 -3L-21 -6.5L-24 -15C-22 -21 -13 -25 -10.7 -27Q-11 -16 -4.5 -13.5L-2 -15.5Z',
	},
	// 中（62）: 斜め外へ尖った 2 つの耳（狼の頭のような形）。頬に小さな棘
	62: {
		h: 22.75,
		dy: 0.75,
		face: [0.9, -0.5],
		d: 'M0 -13.5L2.5 -15L5 -13.5L20 -23.5L19 -9L21.5 -6L0 22L-21.5 -6L-19 -9L-20 -23.5L-5 -13.5L-2.5 -15Z',
	},
	// 小（60）: 上の両角が少し立ち、上辺が波打つ盾形
	60: {
		h: 17.8,
		dy: 1,
		face: [0.85, -5],
		d: 'M0 -15.3L5 -17L10.5 -15.8Q15 -16.5 17.9 -18.8L17.2 0.5Q15 9 0 16.8Q-15 9 -17.2 0.5L-17.9 -18.8Q-15 -16.5 -10.5 -15.8L-5 -17Z',
	},
};
/** 敵の左目（右目は左右反転）: 内側の端が下がった吊り目。大型の見本（テストベクタ 4、2026-12-05）で実測した座標 */
const ENEMY_EYE: ReadonlyArray<readonly [number, number]> = [[-10.3, -7.4], [-3.4, -3.9], [-4.1, -1.6], [-8.9, -2.0]];
/** 敵の口: 上辺に 2 本の牙が下向きに、下辺に 2 本の牙が上向きに食い込む（大型の見本（テストベクタ 4、2026-12-05）で実測した座標） */
const ENEMY_MOUTH: ReadonlyArray<readonly [number, number]> = [
	[-8.2, 1.2], [-4.6, 1.6], [-3.1, 4.7], [-1.6, 2.2], [1.6, 2.2], [3.1, 4.7], [4.6, 1.6], [8.2, 1.2],
	[7.8, 11.4], [6.6, 11.4], [5.4, 7.9], [3.9, 10.6], [-3.9, 10.6], [-5.4, 7.9], [-6.6, 11.4], [-7.8, 11.4],
];

function enemyPoints(pts: ReadonlyArray<readonly [number, number]>, flip = false): string {
	return pts.map(([x, y]) => `${n(flip ? -x : x)},${n(y)}`).join(' ');
}

/**
 * 敵（種別 60 / 62 / 64）: 実物と同じ魔物の頭（区分ごとの輪郭 ENEMY_HEADS + 吊り目と牙の口）+ 向きの三角 + 中心点。文字は使わない。
 *   - 大きさ: 頭の外接矩形の半分の高さ = 区分ごとの基準（小 14 / 中 22 / 大 32 px）× サイズ%（従来の円の半径と同じ校正値）
 *   - 中心: 頭の外接矩形の中心を格納座標に置き（左右対称なので横も中心）、座標に白い中心点を打つ
 *   - 向き: 区分の色の三角が角度の方向（0° = 上、時計回りが正）を指す。三角は頭の輪郭の外側（外接矩形の上端の外）に置き、
 *     頭ごと角度で回転させる（2026-12-05 オーナー決定で上向きに戻した。頭の絵柄自体の回転は実例がなく未確認のため、他の種別と同じく回す）
 *   - 色: 区分ごとの固定色（ENEMY_COLORS。小 = 赤、中 = 青、大 = 紫）を縁と三角に、その暗色を塗りに、明色を顔に使う
 */
export function drawEnemy(o: StratBoardObject): string {
	const r = (ENEMY_RADIUS_PER_100[o.typeId] ?? 20) * scale(o);
	// render.ts の種別 → カテゴリの表が ENEMY_TYPES（60 / 62 / 64）だけを敵に振り分けるので、区分は必ず決まる（?? は型のための保険）
	const t = o.typeId in ENEMY_HEADS ? o.typeId : 64;
	const c = ENEMY_COLORS[t] ?? '#9b59d0';
	const dark = ENEMY_DARK_COLORS[t] ?? '#2e1b3e';
	const head = ENEMY_HEADS[t] ?? ENEMY_HEADS[64]!;
	const k = r / head.h;
	const [faceScale, faceDy] = head.face;
	const face =
		`<g fill="${ENEMY_FACE_COLORS[t] ?? '#fff'}" transform="translate(0 ${n(faceDy)}) scale(${n(faceScale)})">` +
		`<polygon points="${enemyPoints(ENEMY_EYE)}"/><polygon points="${enemyPoints(ENEMY_EYE, true)}"/>` +
		`<polygon points="${enemyPoints(ENEMY_MOUTH)}"/></g>`;
	// 縁の太さは縮尺に関係なくボード上で 2 px（従来の円の枠と同じ）
	const body =
		`<g transform="scale(${n(k)}) translate(0 ${n(head.dy)})">` +
		`<path d="${head.d}" fill="${dark}" stroke="${c}" stroke-width="${n(2 / k)}" stroke-linejoin="round"/>${face}</g>`;
	// 向きの三角: 頭の上端（外接矩形の上端 = −r）から 1.5 px 離して外側に置き、角度 0° で上を指す。大きさはサイズによらず一定
	const tip = `<polygon points="0,${n(-r - 7.5)} -4.5,${n(-r - 1.5)} 4.5,${n(-r - 1.5)}" fill="${c}"/>`;
	const dot = `<circle r="${n(Math.max(1.2, r * 0.07))}" fill="#fff" stroke="${dark}" stroke-width="0.6"/>`;
	return `<g transform="translate(${n(o.x)} ${n(o.y)}) rotate(${n(o.angle)})">${body}${tip}${dot}</g>`;
}
