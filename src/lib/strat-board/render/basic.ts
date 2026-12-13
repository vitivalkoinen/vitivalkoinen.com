// 線（種別 12）・テキスト（種別 100）と、未対応の種別のフォールバック表示。

import type { StratBoardObject } from '../decode.ts';
import { objectTypeName } from '../object-types.ts';
import { esc, label, n, rgb, scale } from './helpers.ts';
import { hasPuaGlyph, layoutPuaText } from './pua-glyphs.ts';

/** テキストの文字サイズ: サイズ 100% あたりの px */
const TEXT_SIZE_PER_100 = 14; // 出典不明（Phase 2-b の初期値。テキストの実例は未照合）

/**
 * 線（種別 12）: 始点 (x, y) → 終点 (パラメータ A / 10, パラメータ B / 10)。
 * 太さ = パラメータ C（px、0 以下なら 4）。サイズ・角度は端点に反映済みなので使わない。
 * パラメータの意味はテストベクタ 1・2 の実例で確認（A/B = 終点座標の ×10、C = 太さ。実例は 6）。
 */
export function drawLine(o: StratBoardObject): string {
	const x2 = o.paramA / 10;
	const y2 = o.paramB / 10;
	const w = o.paramC > 0 ? o.paramC : 4;
	return `<line x1="${n(o.x)}" y1="${n(o.y)}" x2="${n(x2)}" y2="${n(y2)}" stroke="${rgb(o.color)}" stroke-width="${n(w)}" stroke-linecap="round"/>`;
}

/**
 * テキスト（種別 100）: (x, y) を中心に文字列を描く。文字サイズ = サイズ% × 0.14 px。色はオブジェクトの色。
 * FF14 専用フォントの文字（pua-glyphs.ts）を含む場合だけ、文字と図形に分けて並べる。
 */
export function drawText(o: StratBoardObject): string {
	const fs = TEXT_SIZE_PER_100 * scale(o);
	const text = o.text ?? '';
	const style = `font-size="${n(fs)}" fill="${rgb(o.color)}"`;
	const edge = `stroke="#000" stroke-width="${n(fs / 5)}" stroke-opacity="0.6" paint-order="stroke"`;
	const rotate = `transform="rotate(${n(o.angle)} ${n(o.x)} ${n(o.y)})"`;
	if (hasPuaGlyph(text)) {
		return `<g ${rotate}>${layoutPuaText(text, o.x, o.y, fs, `${style} dominant-baseline="central" ${edge}`)}</g>`;
	}
	return `<text x="${n(o.x)}" y="${n(o.y)}" ${style} text-anchor="middle" dominant-baseline="central" ${edge} ${rotate}>${esc(text)}</text>`;
}

/** 未対応・意味未確定の種別: 小さなひし形マーカー + 種別名ラベル */
export function drawFallback(o: StratBoardObject): string {
	const k = 6;
	return (
		`<polygon points="${n(o.x)},${n(o.y - k)} ${n(o.x + k)},${n(o.y)} ${n(o.x)},${n(o.y + k)} ${n(o.x - k)},${n(o.y)}" fill="#c8c8c8" stroke="#333" stroke-width="1"/>` +
		label(o.x, o.y + k + 6, objectTypeName(o.typeId), 8, '#ddd')
	);
}
