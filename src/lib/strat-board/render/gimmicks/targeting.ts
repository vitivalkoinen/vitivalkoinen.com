// 対象（種別 112）。

import { arcPath } from '../helpers.ts';

/**
 * 対象（112）: 斜め 4 方向に外へ二股に開いた橙の爪（中心の輪から伸びる）+ 上下左右の赤桃色の短い弧 + 内側の黄色の破線の輪。
 * 実測（テストベクタ 5）: 爪の先端は中心から ≈ 12（対角線から ±6.9 に開く）、赤桃色の弧の半径 ≈ 7.2（各 ≈ 50°）、黄色の輪の半径 ≈ 5。
 */
export function glyphTargeting(): string {
	// 上向きの爪（対角線方向へ回す）
	const claw = 'M-1.2 -5.2 L-2.2 -7 Q-4.5 -7.6 -6.9 -10 Q-3 -9.4 0 -9.2 Q3 -9.4 6.9 -10 Q4.5 -7.6 2.2 -7 L1.2 -5.2 Z';
	const claws = [45, 135, 225, 315].map((a) => `<path d="${claw}" transform="rotate(${a})"/>`).join('');
	const pink = [0, 90, 180, 270].map((a) => arcPath(7.2, a - 25, a + 25)).join(' ');
	const yellow = [0, 90, 180, 270].map((a) => arcPath(5, a - 30, a + 30)).join(' ');
	return (
		`<g stroke-linejoin="round">` +
		`<g fill="none" stroke="#ff4a10" stroke-opacity="0.35" stroke-width="2.5">${claws}</g>` +
		`<g fill="#f6682a" stroke="#c0300a" stroke-width="0.6">${claws}</g>` +
		`</g>` +
		`<path d="${pink}" fill="none" stroke="#e8506e" stroke-width="0.9"/>` +
		`<path d="${yellow}" fill="none" stroke="#ffd070" stroke-width="0.55"/>`
	);
}
