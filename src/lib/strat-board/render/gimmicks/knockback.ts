// 放射状ノックバック（種別 109）と直線ノックバック（種別 110）。

import { n, veePoints } from '../helpers.ts';

/**
 * 放射状ノックバック（109）: 中心から外へ向かう 10 方向（0° = 右から 36° ごと）の 2 連シェブロン（外側が白、内側が黄）を、
 * 中心からの距離に応じて小さくしながら 3 段重ね、橙の太い発光でつないだ輪。中央（半径 ≈ 15 まで）は空いている。
 * 実測（テストベクタ 5、右向きの列）: 白の先端 54.4 / 36.5 / 24.3、黄の先端 48 / 31.75 / 20.75、半幅 9.5 / 5.75 / 3.5、発光の外縁 ≈ 58。
 * #29 の「白の部分の幅 140」は、上側の明るいグリッド線（格納座標の 64 上）を白と数えていた誤りで、実際は白 110・発光込み 116。
 */
export function glyphRadialKnockback(): string {
	// [黄の先端, 白の先端, 半幅, 深さ, 厚み]（下向きの V として組み、各方向へ回す）
	const tiers: ReadonlyArray<readonly [number, number, number, number, number]> = [
		[48, 53.75, 9.5, 3.86, 2.8],
		[31.75, 36.5, 5.75, 2.9, 2.3],
		[20.75, 24.25, 3.5, 2.0, 1.6],
	];
	const vee = (tip: number, h: number, d: number, t: number) => veePoints(h, tip - d - t / 2, d, t);
	const ray = (paint: (c: string) => string) =>
		tiers.map(([y, w, h, d, t]) => `<polygon points="${vee(y, h, d, t)}"${paint('#f8c448')}/><polygon points="${vee(w, h, d, t)}"${paint('#ffffff')}/>`).join('');
	const rays = (inner: string) => [0, 36, 72, 108, 144, 180, 216, 252, 288, 324].map((a) => `<g transform="rotate(${a - 90})">${inner}</g>`).join('');
	const glow = ray(() => '');
	return (
		`<g fill="#f2660f" stroke-linejoin="round">` +
		`<g stroke="#ff7a1a" stroke-opacity="0.35" stroke-width="9">${rays(glow)}</g>` +
		`<g stroke="#f2660f" stroke-width="4">${rays(glow)}</g>` +
		`</g>` +
		rays(ray((c) => ` fill="${c}"`))
	);
}

/** 直線ノックバックの基本グリフを並べる間隔（サイズ 50 のボード px。横・縦とも）。テストベクタ 10（A = 3・B = 2）の実測 128.0 / 127.9 */
const LINEAR_KB_PITCH = 128;
/** 並べる数の上限（ゲーム側の上限は未確認。不正なコードで巨大な SVG を作らないための描画の保険で、出典なし） */
const LINEAR_KB_MAX_REPEAT = 16;

/**
 * 直線ノックバック（110）: 上向きの山形シェブロン（クリーム色、橙の発光）を 3 列 × 4 行に並べた基本グリフ（角度 0 で上へ吹き飛ばす）を、
 * 横にパラメータ A 個 × 縦にパラメータ B 個、間隔 LINEAR_KB_PITCH で並べる。格納座標は並び全体の中心。
 * 基本グリフの実測（テストベクタ 5、A = B = 1）: 列の中心 x 0 / ±34、行の中心 y ±13.3 / ±40、山形の半幅 12.75・先端から腕の端まで 7.5・厚み 4、
 * 発光込みの外接矩形 109 × 106。並べ方の実測はテストベクタ 10（A = 3・B = 2、サイズ 50・角度 0）。
 * 角度が付いたときに並び全体が中心のまわりに回るかは未確認（実例は角度 0 のみ。他のアイコンと同じく全体を回している）。
 */
export function glyphLinearKnockback(cols: number, rows: number): string {
	const count = (v: number) => Math.min(LINEAR_KB_MAX_REPEAT, Math.max(1, Math.round(v) || 1));
	const offsets = (k: number) => Array.from({ length: k }, (_, i) => (i - (k - 1) / 2) * LINEAR_KB_PITCH);
	const xs = offsets(count(cols)).flatMap((bx) => [-34, 0, 34].map((x) => bx + x));
	const ys = offsets(count(rows)).flatMap((by) => [-40, -13.3, 13.3, 40].map((y) => by + y));
	const cells = xs
		.flatMap((x) => ys.map((y) => `<polygon points="${veePoints(12.75, 1.75, -7.5, 4)}" transform="translate(${n(x)} ${n(y)})"/>`))
		.join('');
	return (
		`<g fill="#ff8c1a" stroke-linejoin="round">` +
		`<g stroke="#ff9a2a" stroke-opacity="0.35" stroke-width="12">${cells}</g>` +
		`<g stroke="#ff8c1a" stroke-opacity="0.9" stroke-width="3.5">${cells}</g>` +
		`</g>` +
		`<g fill="#fff7d2">${cells}</g>`
	);
}
