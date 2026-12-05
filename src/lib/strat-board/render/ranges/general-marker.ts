// General Marker（種別 11）。

import type { StratBoardObject } from '../../decode.ts';
import { n, rgb, scale } from '../helpers.ts';

/**
 * General Marker（種別 11）: 幅・高さ・透明度・色・角度を変えられる長方形の範囲（オーナー情報）。
 * テストベクタ 5 で実測: A = B = 50・サイズ 100 の正方形が 50.0 × 50.0、中心 = 格納座標、色フィールド (255, 128, 0) が
 * そのままの色の一様な塗り（縁取りなし）で見えた（範囲系の橙を掛けない）。
 * 幅 = A px、高さ = B px（A = B の例しかなく、対応は未確定）× サイズ%（サイズ 100 の例しかなく、効き方は未確定）。
 * 角度は中心を軸に回す（0° = 未回転、時計回りが正。実例は 0° のみで未確認）。
 */
export function drawGeneralMarker(o: StratBoardObject): string {
	const s = scale(o);
	const w = Math.max(o.paramA, 0) * s;
	const h = Math.max(o.paramB, 0) * s;
	const rot = o.angle === 0 ? '' : ` transform="rotate(${n(o.angle)} ${n(o.x)} ${n(o.y)})"`;
	return `<rect x="${n(o.x - w / 2)}" y="${n(o.y - h / 2)}" width="${n(w)}" height="${n(h)}"${rot} fill="${rgb(o.color)}"/>`;
}
