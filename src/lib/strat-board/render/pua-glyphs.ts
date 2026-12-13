// FF14 専用フォントの私用領域（PUA）文字の置き換え。ゲーム外にはこのフォントがないため、自作の図形で描く
// （ゲームのフォント・画像素材は使わない）。文字を足すときは PUA_GLYPHS に追加する。

import { esc, n } from './helpers.ts';

interface PuaGlyph {
	/** 送り幅（文字サイズに対する比） */
	advance: number;
	/** (cx, cy) = 文字の中心（通常の文字の dominant-baseline="central" と同じ高さ）、fs = 文字サイズ */
	draw(cx: number, cy: number, fs: number): string;
}

/** 八角形バッジの外接幅・高さ（文字サイズに対する比）。全角文字の字面に合わせた見た目の調整値 */
const BADGE_SIZE = 0.94;

/** 八角形（上下左右が辺）の頂点の、中心から辺の中点までの距離を 1 としたときの短い方の座標 */
const OCTAGON_CUT = Math.tan(Math.PI / 8);

/** 白い八角形に黒い数字（色はゲーム内の固定色で、オブジェクトの色には従わない） */
function octagonDigit(digit: number): PuaGlyph {
	return {
		advance: 1,
		draw(cx, cy, fs) {
			const h = (BADGE_SIZE * fs) / 2;
			const c = h * OCTAGON_CUT;
			const points = [[-c, -h], [c, -h], [h, -c], [h, c], [c, h], [-c, h], [-h, c], [-h, -c]]
				.map(([x, y]) => `${n(cx + x)},${n(cy + y)}`)
				.join(' ');
			return (
				`<polygon points="${points}" fill="#fff" stroke="#000" stroke-width="${n(fs / 5)}" stroke-opacity="0.6" paint-order="stroke"/>` +
				`<text x="${n(cx)}" y="${n(cy)}" font-size="${n(fs * 0.78)}" font-family="Arial, Helvetica, sans-serif" font-weight="bold" fill="#000" text-anchor="middle" dominant-baseline="central">${digit}</text>`
			);
		},
	};
}

/** コードポイント → 置き換える図形 */
const PUA_GLYPHS: ReadonlyMap<number, PuaGlyph> = new Map(
	// U+E0B1〜U+E0B9 = 八角形に数字 1〜9
	Array.from({ length: 9 }, (_, i) => [0xe0b1 + i, octagonDigit(i + 1)] as const),
);

/**
 * 通常の文字の送り幅の見積もり（文字サイズに対する比）。SVG の文字列を組む時点では実際の幅を測れないため
 * 見積もり、描画側は textLength でこの幅に合わせる（フォントが違っても図形と重ならない）。
 * 全角は 1、半角は Arial のおおよその字幅。
 */
function estimateAdvance(ch: string): number {
	const code = ch.codePointAt(0) ?? 0;
	if (/\p{M}/u.test(ch)) return 0;
	if (code >= 0xff61 && code <= 0xff9f) return 0.5; // 半角カナ
	if (code >= 0x2000) return 1;
	if (/[ !,./:;'|ijlI[\]]/.test(ch)) return 0.28;
	if (/[()\-frt"`{}]/.test(ch)) return 0.34;
	if (/[mwMW@%]/.test(ch)) return 0.86;
	if (/[A-Z&]/.test(ch)) return 0.68;
	return 0.56;
}

export function hasPuaGlyph(text: string): boolean {
	return Array.from(text).some((ch) => PUA_GLYPHS.has(ch.codePointAt(0) ?? 0));
}

/**
 * PUA 文字を含む 1 行の文字列を、(cx, cy) を中心に「通常の文字の <text>」と図形を左から並べて描く。
 * textAttrs は通常の文字の <text> に付ける属性（色・縁取りなど。text-anchor と位置はここで決める）。
 */
export function layoutPuaText(text: string, cx: number, cy: number, fs: number, textAttrs: string): string {
	type Part = { glyph: PuaGlyph } | { run: string; advance: number };
	const parts: Part[] = [];
	for (const ch of text) {
		const glyph = PUA_GLYPHS.get(ch.codePointAt(0) ?? 0);
		const last = parts.at(-1);
		if (glyph) parts.push({ glyph });
		else if (last && 'run' in last) {
			last.run += ch;
			last.advance += estimateAdvance(ch);
		} else parts.push({ run: ch, advance: estimateAdvance(ch) });
	}
	const total = parts.reduce((sum, p) => sum + ('run' in p ? p.advance : p.glyph.advance), 0);

	let x = cx - (total * fs) / 2;
	let runs = '';
	let glyphs = '';
	for (const p of parts) {
		if ('run' in p) {
			const width = p.advance * fs;
			// 分割した区間の前後の空白が詰められないように white-space: pre にする
			runs += `<text x="${n(x)}" y="${n(cy)}" textLength="${n(width)}" lengthAdjust="spacingAndGlyphs" xml:space="preserve" style="white-space:pre" ${textAttrs}>${esc(p.run)}</text>`;
			x += width;
		} else {
			const width = p.glyph.advance * fs;
			glyphs += p.glyph.draw(x + width / 2, cy, fs);
			x += width;
		}
	}
	// 図形を後に描き、隣の文字の縁取りが図形にかぶらないようにする
	return runs + glyphs;
}
