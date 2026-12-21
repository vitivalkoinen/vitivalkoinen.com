// ステップの説明文（src/content/strats/**/<ステップ名>.md の本文）で、段落内の改行 1 つを改行（<br>）として描画する
// Markdown プラグイン（Astro 既定の処理系 Sätteri の mdast プラグイン。docs/specs/02-strat-pages.md「説明文の書式」）。
// 標準の Markdown では改行 1 つは空白扱いになるが、説明文は「書いた改行 = 意図した改行」の規則で書いているため。
// 概要（summary.md）とそれ以外の Markdown には適用しない。
// astro.config.mjs から読み込むので、TypeScript ではなく JavaScript で書く。

const STRATS_DIR = '/src/content/strats/';
const SUMMARY_FILE = '/summary.md';

/** @param {URL | undefined} url */
function isStepFile(url) {
	if (!url) return false;
	const path = decodeURIComponent(url.pathname);
	return path.includes(STRATS_DIR) && path.endsWith('.md') && !path.endsWith(SUMMARY_FILE);
}

/** @type {import('satteri').MdastPluginDefinition} */
export const stepTextBreaks = {
	name: 'step-text-breaks',
	// code・inlineCode・html は text ノードではないので触れない
	text(node, ctx) {
		if (!node.value.includes('\n') || !isStepFile(ctx.fileURL)) return;
		/** @type {import('satteri').MdastNode[]} */
		const out = [];
		node.value.split(/[ \t]*\r?\n[ \t]*/).forEach((value, i) => {
			if (i > 0) out.push({ type: 'break' });
			if (value) out.push({ type: 'text', value });
		});
		ctx.replaceNode(node, out);
	},
};
