// 直線範囲（種別 1）。実例がなく、大きさ・パラメータの意味はすべて未校正。

import type { StratBoardObject } from '../../decode.ts';
import { aoeColor, n, scale } from '../helpers.ts';

/** 長さ・幅の既定値（パラメータ A / B が 0 以下のとき。px、サイズ% を掛ける） */
const LINE_AOE_DEFAULT_LENGTH = 200; // 仮置き（未校正。実例なし）
const LINE_AOE_DEFAULT_WIDTH = 40; // 仮置き（未校正。実例なし）

/**
 * 直線範囲（種別 1）: (x, y) を中心とした矩形を角度方向（0° = 上、時計回り。未校正）に向ける。
 * 長さ = パラメータ A（px、0 以下なら 200）、幅 = パラメータ B（px、0 以下なら 40）、どちらもサイズ% を掛ける。未校正（実例がない）。
 */
export function drawLineAoe(o: StratBoardObject): string {
	const s = scale(o);
	const len = (o.paramA > 0 ? o.paramA : LINE_AOE_DEFAULT_LENGTH) * s;
	const w = (o.paramB > 0 ? o.paramB : LINE_AOE_DEFAULT_WIDTH) * s;
	const c = aoeColor(o.color);
	const fill = `rgb(${c.r},${c.g},${c.b})`;
	return `<rect x="${n(o.x - w / 2)}" y="${n(o.y - len / 2)}" width="${n(w)}" height="${n(len)}" transform="rotate(${n(o.angle)} ${n(o.x)} ${n(o.y)})" fill="${fill}" fill-opacity="0.5" stroke="${fill}" stroke-opacity="0.9" stroke-width="1.5"/>`;
}
