// 1〜4 人用範囲（種別 127〜130）。

import { arcPath, n } from '../helpers.ts';

/**
 * 1〜4 人用範囲（127〜130）: 桃色の円（中心ほど濃い半透明の塗り + 細い白の輪と桃紫の発光 + 輪の内側に 8 か所の小さな刻み）の中に、
 * 人数ぶんの光る円盤（中心が桃・外側が白の輪）と、円盤を囲む桃紫の細い枠線。
 * テストベクタ 5 の #0〜#3（サイズ 50）で実測（2026-12-05）:
 *   - 輪: 中心線の半径 12.75（白の帯の外側 ≈ 13.1、発光込み 13.5 → 外接矩形 27 と一致）、刻みは 22.5° + 45° ごと。
 *   - 塗り: 中心〜半径 7 は (240, 122, 130) 前後でほぼ不透明、外へ向かって薄れ、半径 11 で不透明度 ≈ 0.4。
 *   - 円盤（明るい画素の連結成分の外接矩形から）: 1 人 = 中心 1 つ・半径 4.05。2 人 = (±6.45, 0)・半径 3.35。
 *     3 人 = (−9.8, 0), (0, 0), (9.8, 0)・半径 3.35（左右の円盤は輪からはみ出し、その部分の輪は途切れる）。
 *     4 人 = (±5.05, ±4.5)・半径 3.4。円盤は中心 (248, 128, 135) → 半径の 6 割で (248, 176, 146) → 外側 3 割が白 (251, 247, 224)。
 *   - 枠線: 2・3 人は円盤の上下に横線（y ±6.3）と円盤を囲む弧、4 人は各円盤を囲む弧と中央の縦の二重線。
 * 変更前は「破線の円 + 人数の数字」の簡易表示だった。枠線の細部（段差・角の形）は単純な線と円で近似している。
 */
export function glyphPartyAoe(count: number, gradId: string): string {
	const discs: Readonly<Record<number, ReadonlyArray<readonly [number, number]>>> = {
		1: [[0, 0]],
		2: [[-6.45, 0], [6.45, 0]],
		3: [[-9.8, 0], [0, 0], [9.8, 0]],
		4: [[-5.05, -4.5], [5.05, -4.5], [-5.05, 4.5], [5.05, 4.5]],
	};
	const at = discs[count] ?? discs[1];
	const dr = count === 1 ? 4.05 : count === 4 ? 3.4 : 3.35;
	const R = 12.75;
	// 外周の輪（3 人は左右の円盤の位置で ±22° 途切れる）
	const ring = count === 3 ? `${arcPath(R, 22, 158)} ${arcPath(R, 202, 338)}` : `M${R} 0 A${R} ${R} 0 1 1 ${-R} 0 A${R} ${R} 0 1 1 ${R} 0`;
	const notches = [22.5, 67.5, 112.5, 157.5, 202.5, 247.5, 292.5, 337.5]
		.map((a) => `<polygon points="-0.6,${-R} 0.6,${-R} 0,${n(-R + 0.9)}" transform="rotate(${a + 90})"/>`)
		.join('');
	// 円盤を囲む弧: 4 人は全部、2 人は両方、3 人は中央だけ（左右は輪からはみ出すため）
	const framed: ReadonlyArray<readonly [number, number]> = count === 3 ? [[0, 0]] : at;
	const rings = framed.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5"/>`).join('');
	const frame =
		count === 1
			? ''
			: rings + (count === 4 ? `<path d="M-0.6 -12 V12 M0.6 -12 V12 M-4 0 H4"/>` : `<path d="M-9 -6.3 H9 M-9 6.3 H9"/>`);
	const disc = at.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${dr}" fill="url(#${gradId}-d)"/>`).join('');
	return (
		`<defs>` +
		`<radialGradient id="${gradId}-p" cx="0" cy="0" r="${R}" gradientUnits="userSpaceOnUse">` +
		`<stop offset="0" stop-color="#f57887" stop-opacity="0.95"/><stop offset="0.55" stop-color="#f57887" stop-opacity="0.9"/>` +
		`<stop offset="0.7" stop-color="#f57887" stop-opacity="0.75"/><stop offset="0.8" stop-color="#f57887" stop-opacity="0.6"/>` +
		`<stop offset="0.9" stop-color="#f57887" stop-opacity="0.45"/><stop offset="1" stop-color="#f57887" stop-opacity="0.5"/>` +
		`</radialGradient>` +
		`<radialGradient id="${gradId}-d">` +
		`<stop offset="0" stop-color="#f88087"/><stop offset="0.45" stop-color="#f89c83"/><stop offset="0.6" stop-color="#f8b092"/>` +
		`<stop offset="0.75" stop-color="#fbf7e0"/><stop offset="0.95" stop-color="#fbf0e4"/><stop offset="1" stop-color="#f6e0d8"/>` +
		`</radialGradient>` +
		`</defs>` +
		`<circle r="${R}" fill="url(#${gradId}-p)"/>` +
		`<g fill="none" stroke-linecap="butt">` +
		(frame === '' ? '' : `<g stroke="#ff40c0" stroke-opacity="0.4" stroke-width="1.2">${frame}</g><g stroke="#ff70dc" stroke-width="0.45">${frame}</g>`) +
		`<path d="${ring}" stroke="#e0508f" stroke-opacity="0.75" stroke-width="1.4"/>` +
		`<path d="${ring}" stroke="#fff4fa" stroke-width="0.5"/>` +
		`</g>` +
		`<g fill="#fff4fa">${notches}</g>` +
		disc
	);
}
