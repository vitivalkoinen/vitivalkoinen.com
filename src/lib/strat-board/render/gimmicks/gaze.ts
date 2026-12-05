// 視線（種別 13）。

import { n, polar } from '../helpers.ts';

/**
 * 視線（13）: 赤い縁の切れ長の目（黒っぽい瞳孔部 + 白く光る瞳）と、周りに放射状に伸びる桃色の細い棘。
 * 実測（テストベクタ 5）: 目の端 x ±20.5、上下の縁 −8.2 / +9.0、瞳の半径 ≈ 3.3（赤い発光付き）、棘は半径 8 前後から 18〜24、
 * 左右の 2 本だけ長く ≈ 30 まで（外接矩形 60 × 46 と一致）。
 */
export function glyphGaze(): string {
	const long = [0, 180];
	const others = [-160, -140, -120, -100, -80, -60, -40, -20, 20, 40, 60, 80, 100, 120, 140, 160];
	const spike = (a: number, len: number, w: number) => {
		const [tx, ty] = polar(len, a);
		const [lx, ly] = polar(8, a - w);
		const [rx, ry] = polar(8, a + w);
		return `<polygon points="${n(lx)},${n(ly)} ${n(tx)},${n(ty)} ${n(rx)},${n(ry)}"/>`;
	};
	const spikes = [...long.map((a) => spike(a, 30, 4)), ...others.map((a, i) => spike(a, i % 2 === 0 ? 23 : 18.5, 6))].join('');
	const eye = 'M-20.5 0.3 Q0 -15.5 20.5 0.3 Q0 16.5 -20.5 0.3 Z';
	return (
		`<circle r="17" fill="#e0307a" fill-opacity="0.16"/>` +
		`<g fill="#e8389a" fill-opacity="0.85">${spikes}</g>` +
		`<path d="${eye}" fill="#2a0810" stroke="#e8204a" stroke-width="1.8" stroke-linejoin="round"/>` +
		`<circle r="6.2" fill="#ff2a20" fill-opacity="0.45"/><circle r="4.6" fill="#ff4a30" fill-opacity="0.6"/>` +
		`<circle r="3.3" fill="#fffaf5"/>`
	);
}
