// テキストとタイトルの長さ制限の検査。数え方が違う（テキストは UTF-8 のバイト数、タイトルは文字数）。
//
// タイトル（ボード名）は最大 20 文字で、全角も 1 文字。文字種は制限しない。
// 出典: オーナー確認（2026-12-13）。docs/specs/01-strategy-board.md「タイトルの 20 文字制限」。
//
// テキスト:
// ゲーム内の表記は「30 文字」だが、実際の上限は UTF-8 で 30 バイト（全角は 3 バイトなので 10 文字まで）。
// 30 バイトを超えるテキストオブジェクトを含む共有コードをゲームに取り込むと、ゲームがクラッシュする
// （取り込み側に検証がない）。出典: オーナー調査（2026-12-05）。docs/specs/01-strategy-board.md「テキストの 30 バイト制限」。

import type { StratBoard } from './decode.ts';

/** テキストオブジェクトの文字列の上限（UTF-8 のバイト数。この値ちょうどまでは可）。出典: オーナー調査（2026-12-05） */
export const TEXT_BYTE_LIMIT = 30;

const encoder = new TextEncoder();

/** 文字列の UTF-8 バイト数 */
export function utf8ByteLength(s: string): number {
	return encoder.encode(s).byteLength;
}

/** タイトルの上限（Unicode コードポイント数。この値ちょうどまでは可）。出典: オーナー確認（2026-12-13） */
export const TITLE_CHAR_LIMIT = 20;

/** タイトルの文字数（コードポイント単位。サロゲートペアは 1 文字） */
export function titleLength(s: string): number {
	return [...s].length;
}

/** 上限を超えるテキスト 1 件 */
export interface OverlongText {
	/** オブジェクトのデコード順の番号 */
	index: number;
	text: string;
	bytes: number;
}

/**
 * TEXT_BYTE_LIMIT を超えるテキストを持つオブジェクトをデコード順に返す。
 * 非表示のオブジェクトも対象（取り込み時のクラッシュは表示状態と関係ない前提）。
 * タイトルは対象外（別の制限。titleLength() と TITLE_CHAR_LIMIT）。
 */
export function findOverlongTexts(board: Pick<StratBoard, 'objects'>): OverlongText[] {
	const out: OverlongText[] = [];
	board.objects.forEach((o, index) => {
		if (o.text === undefined) return;
		const bytes = utf8ByteLength(o.text);
		if (bytes > TEXT_BYTE_LIMIT) out.push({ index, text: o.text, bytes });
	});
	return out;
}
