// 直線頭割り（種別 15）。

import { veePoints } from '../helpers.ts';

/** 左右の列のシェブロン 3 段の縦の中心（サイズ 50 のボード px） */
const ROWS = [-18.83, 0, 18.83]; // ベクタ 9 実測（サイズ 100 で ±37.65、2026-12-05）

/**
 * シェブロン 2 本（外側が黄、内側が白）: [半幅（縦）, 外側の端の位置, 深さ, 厚み（横）, 色]。veePoints() の引数と同じ並び。
 * テストベクタ 9 の #2（サイズ 100）で、6 個のシェブロンの黄・白の画素の左右の縁を行ごとに直線あてはめし、平均を 1/2 にした（2026-12-05）。
 * サイズ 100 の実測: 黄 = 縦の半幅 15.65・外の端 −51.7・頂点 −42.2・厚み 5.9、白 = 半幅 13.8・外の端 −40.5・頂点 −29.8・厚み 5.25。
 */
const CHEVRONS = [
	[7.83, -25.85, 4.77, 2.95, '#fbd768'], // ベクタ 9 実測（色 ≈ (251, 215, 104)）
	[6.92, -20.26, 5.34, 2.62, '#fafbf5'], // ベクタ 9 実測（色 ≈ (250, 251, 245)）
] as const;

/** 中央の下向きの 2 連の矢じり（黄）: 左の先端・上の切れ込み・右の先端・下の先端。ベクタ 9 実測（サイズ 100 の値の 1/2） */
const DARTS = ['-4.8,-4.65 0,-1.9 4.8,-4.65 0,1.05', '-4.75,-1.2 0,1.5 4.75,-1.2 0,4.5'];

const OUTLINE = '#f55c0f'; // ベクタ 9 実測（縁取り ≈ (245, 92, 15)）
const DART_FILL = '#fcd566'; // ベクタ 9 実測（≈ (252, 213, 102)）

/**
 * 直線頭割り（15）: 左右に向かい合う 3 段の 2 連シェブロン（左の列は右向き、右の列は左向き。外側が黄、内側が白、
 * 赤橙の縁取りと発光）+ 中央の下向きの 2 連の黄色い矢じり。頭割り（14）の腕を左右に 3 段ずつ並べた形で、上下の腕と同心円はない。
 * テストベクタ 9（サイズ 100・角度 0・A = B = 1）で実測。全体はサイズ 100 で横 ≈ 104・縦 ≈ 108 ボード px（縁取りを除く）、
 * 中心 = 格納座標。シェブロン・矢じりの寸法は頭割り（14、ベクタ 5 のサイズ 50）とほぼ同じ（≈ 0.95 倍）で、他のギミック予兆アイコンと
 * 同じく「サイズ 50 のボード px」で組んでサイズ% を掛ける。実例はサイズ 100・角度 0 の 1 件だけなので、大きさがサイズ% に比例するか、
 * 角度で全体が回るか、パラメータ A / B（実例は 1 / 1）で段数や長さが変わるかは未確定。
 */
export function glyphLineStack(): string {
	const chevrons = (paint: (c: string) => string) =>
		CHEVRONS.map(([h, yt, d, t, c]) => `<polygon points="${veePoints(h, yt, d, t)}"${paint(c)}/>`).join('');
	// 左の列は veePoints の「下向き」を右向きに（rotate(-90)）、右の列は左向きに（rotate(90)）回す
	const columns = (inner: string) =>
		ROWS.flatMap((y) => [-90, 90].map((a) => `<g transform="translate(0 ${y}) rotate(${a})">${inner}</g>`)).join('');
	const darts = (paint: string) => DARTS.map((p) => `<polygon points="${p}"${paint}/>`).join('');
	return (
		`<g fill="${OUTLINE}" stroke-linejoin="round">` +
		`<g stroke="#ff5a14" stroke-opacity="0.35" stroke-width="5.5">${columns(chevrons(() => ''))}${darts('')}</g>` +
		`<g stroke="${OUTLINE}" stroke-width="3">${columns(chevrons(() => ''))}${darts('')}</g>` +
		`</g>` +
		columns(chevrons((c) => ` fill="${c}"`)) +
		darts(` fill="${DART_FILL}"`)
	);
}
