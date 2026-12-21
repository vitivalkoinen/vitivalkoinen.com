// @ts-check
import { satteri } from '@astrojs/markdown-satteri';
import { defineConfig } from 'astro/config';
import { stepTextBreaks } from './src/lib/step-text-breaks.mjs';

// https://astro.build/config
export default defineConfig({
	site: 'https://vitivalkoinen.com',
	output: 'static',
	markdown: {
		// Astro 既定の処理系（Sätteri）に、ステップの説明文だけ改行 1 つを改行として描画するプラグインを足す
		// （docs/specs/02-strat-pages.md「説明文の書式」）
		processor: satteri({ mdastPlugins: [stepTextBreaks] }),
	},
});
