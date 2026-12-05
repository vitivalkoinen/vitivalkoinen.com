/**
 * ステップの説明文（プレーンテキスト）を段落 → 行に分ける（docs/specs/02-strat-pages.md「説明文の書式」）。
 * - 先頭・末尾の空白と改行を取り除く
 * - 1 行以上の空行（空白だけの行を含む）で段落を区切る
 * - 段落内の改行はそのまま改行（呼び出し側で <br> にする）
 * エスケープは呼び出し側（Astro の式の自動エスケープ）に任せる。
 */
export function textParagraphs(text: string): string[][] {
	const normalized = text.replace(/\r\n?/g, '\n').trim();
	if (normalized === '') return [];
	return normalized.split(/\n[ \t]*\n\s*/).map((p) => p.split('\n'));
}
