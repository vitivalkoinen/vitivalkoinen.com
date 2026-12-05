// 頭割り（種別 14）と連続頭割り（種別 106）。

import type { StratBoardObject } from '../../decode.ts';
import { gimmick, veePoints } from '../helpers.ts';

/**
 * 頭割り（14）: 中心へ向かう 4 方向の 2 連シェブロン（外側が黄、内側が白。端は縦に切れ、赤橙の縁取りと発光）+
 * 中央の下向きの 2 連の「矢じり」（腕が先へ向かって細くなる黄色のくさび形。縦に 2 つ重なる）。同心円はない。
 * テストベクタ 5 の #14（サイズ 50）を列ごとに黄・白の画素の範囲で実測（2026-12-05）:
 *   黄: 半幅 8.1、端の上縁 −26.9、中央の上縁 −21.6（深さ 5.3）、縦の厚み 3.0。白: 半幅 7.2、端の上縁 −21.0、深さ 5.3、厚み 2.9。
 *   中央の矢じり: 上 = 先端 (±5.2, −4.9)・中央の上縁 −2.3・下端 0.2、下 = 先端 (±5.3, −1.6)・中央の上縁 0.9・下端 4.1。
 *   色: 黄 ≈ (255, 210, 95)、白 ≈ (252, 252, 235)、縁取り ≈ (240, 72, 10)。
 * 変更前（テストベクタ 3 の目視による「半幅 53 の単位系」の線画）は、シェブロンが浅く（深さ 5.5 / 半幅 8.5）端が斜めに切れ、
 * 中央が太い線の小さな V 字で、実物の形と違っていた。連続頭割り（106）とは、シェブロンが 2 連で同心円がない点で描き分ける。
 */
function glyphStack(): string {
	const chevrons = [
		[8.1, -26.9, 5.3, 3.0, '#ffd25f'],
		[7.2, -21.0, 5.3, 2.9, '#fcfaeb'],
	] as const;
	const arm = (paint: (c: string) => string) => chevrons.map(([h, yt, d, t, c]) => `<polygon points="${veePoints(h, yt, d, t)}"${paint(c)}/>`).join('');
	const arms = (inner: string) => [0, 90, 180, 270].map((a) => `<g transform="rotate(${a})">${inner}</g>`).join('');
	const darts = ['-5.2,-4.9 0,-2.3 5.2,-4.9 0,0.2', '-5.3,-1.6 0,0.9 5.3,-1.6 0,4.1'];
	const center = (paint: string) => darts.map((p) => `<polygon points="${p}"${paint}/>`).join('');
	return (
		`<g fill="#f0480a" stroke-linejoin="round">` +
		`<g stroke="#ff5a14" stroke-opacity="0.35" stroke-width="5">${arms(arm(() => ''))}${center('')}</g>` +
		`<g stroke="#f0480a" stroke-width="2.4">${arms(arm(() => ''))}${center('')}</g>` +
		`</g>` +
		arms(arm((c) => ` fill="${c}"`)) +
		center(` fill="#ffd25f"`)
	);
}

/** 頭割り（種別 14）: glyphStack() を他のギミック予兆アイコンと同じく「サイズ 50 のボード px」の座標で組んで配置する */
export function drawStack(o: StratBoardObject): string {
	return gimmick(o, glyphStack());
}

/**
 * 連続頭割り（106）: 中心へ向かう 4 方向の 3 連シェブロン（外側 2 本が黄、最も内側が白、赤橙の縁取りと発光）+
 * 中央の小さな下向きの 2 連シェブロン + 背後の 2 重の同心円（金色の細い縁）。
 * 実測（テストベクタ 5）: 腕の先端（外側）27.5、シェブロンの半幅 7.6・深さ 4.7・厚み 3.1・間隔 4.7、白の先端 10.3、同心円の半径 23 / 11.5。
 * 頭割り（14）の「4 方向の 2 連シェブロン」とは、シェブロンが 3 連で同心円がある点で描き分けられている。
 */
export function glyphStackMultihit(): string {
	const fills = ['#f8c440', '#f8c440', '#fffaf0'];
	const arm = fills.map((c, k) => `<polygon points="${veePoints(7.6, -27.5 + 4.7 * k, 4.7, 3.1)}" fill="${c}"/>`).join('');
	const outline = fills.map((_, k) => `<polygon points="${veePoints(7.6, -27.5 + 4.7 * k, 4.7, 3.1)}"/>`).join('');
	const arms = (inner: string) => [0, 90, 180, 270].map((a) => `<g transform="rotate(${a})">${inner}</g>`).join('');
	const center = [
		[-4.6, '#f8c440'],
		[-1.4, '#fffaf0'],
	] as const;
	const centerOutline = center.map(([yt]) => `<polygon points="${veePoints(4.5, yt, 2.8, 1.8)}"/>`).join('');
	const centerFill = center.map(([yt, c]) => `<polygon points="${veePoints(4.5, yt, 2.8, 1.8)}" fill="${c}"/>`).join('');
	return (
		`<g fill="none">` +
		`<circle r="21.4" stroke="#000" stroke-opacity="0.16" stroke-width="3"/><circle r="23" stroke="#d8a838" stroke-opacity="0.8" stroke-width="0.6"/>` +
		`<circle r="9.9" stroke="#000" stroke-opacity="0.16" stroke-width="3"/><circle r="11.5" stroke="#d8a838" stroke-opacity="0.8" stroke-width="0.5"/>` +
		`</g>` +
		`<g fill="#e2461a" stroke-linejoin="round">` +
		`<g stroke="#ff5a14" stroke-opacity="0.35" stroke-width="5">${arms(outline)}${centerOutline}</g>` +
		`<g stroke="#e2461a" stroke-width="2.2">${arms(outline)}${centerOutline}</g>` +
		`</g>` +
		arms(arm) +
		centerFill
	);
}
