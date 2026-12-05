// タンクバスター（種別 108）。

import { arcPath } from '../helpers.ts';

/**
 * タンクバスター（108）: 上・右下・左下の 3 方向に、黒い縞の入った赤い太い弧（各 ≈ 70°）+ 内側の赤い細い輪 +
 * 中心の白い盾形（下向き）と赤い光。実測（テストベクタ 5）: 弧の半径 8.2〜12、内側の輪の半径 ≈ 6.6、赤の外接矩形 ≈ 24 × 22。
 */
export function glyphTankbuster(): string {
	const bands = [-90, 30, 150].map((a) => arcPath(10.1, a - 35, a + 35)).join(' ');
	return (
		`<g fill="none">` +
		`<path d="${bands}" stroke="#7a0000" stroke-opacity="0.6" stroke-width="5.6"/>` +
		`<path d="${bands}" stroke="#e8141e" stroke-width="3.8"/>` +
		`<path d="${bands}" stroke="#4a0000" stroke-width="3.8" stroke-dasharray="0.7 1.5"/>` +
		`<circle r="6.6" stroke="#d8141e" stroke-width="0.7"/><circle r="5.3" stroke="#6a0a0a" stroke-opacity="0.6" stroke-width="0.5"/>` +
		`</g>` +
		`<circle r="3.8" fill="#ff2020" fill-opacity="0.55"/>` +
		`<polygon points="-2.3,-2.1 0,-0.6 2.3,-2.1 1.4,0.6 0,2.2 -1.4,0.6" fill="#ffe0e6"/>`
	);
}
