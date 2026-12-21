// コンテンツコレクションの定義。ストラテジーページの形式は docs/specs/02-strat-pages.md（ADR-005）。
// 1 ページ = src/content/strats/ 以下の 1 ディレクトリで、次の 3 種のファイルを置く。
//   index.yaml  … メタ情報とステップの並び（コレクション strats。ID = ディレクトリのパス）
//   summary.md  … 概要（コレクション stratSummaries。ID = ディレクトリのパス。任意）
//   <名前>.md   … ステップ 1 つ（コレクション stratSteps。ID = <ディレクトリのパス>/<名前>）
// ディレクトリ間の突き合わせ（並びにないステップ・ないファイルの参照など）は lib/strat-pages.ts で検査する。
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { TITLE_CHAR_LIMIT, titleLength } from './lib/strat-board/text-limit.ts';

const BASE = './src/content/strats';

/** 共有コードの外形（decode.ts の WRAPPER と換字の文字集合に合わせる） */
const SHARE_CODE = /^\[stgy:a[+\-0-9A-Za-z]+\]$/;

/** URL に出る名前（ディレクトリ名・ステップのファイル名）: 英小文字・数字をハイフンでつないだもの */
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** ファイルのパス（BASE からの相対）から、それを含むディレクトリのパスを返す */
const dirOf = (entry: string) => entry.replace(/\/[^/]+$/, '');

const strats = defineCollection({
	loader: glob({ base: BASE, pattern: '**/index.yaml', generateId: ({ entry }) => dirOf(entry) }),
	schema: z
		.object({
			title: z.string().min(1),
			description: z.string().min(1),
			content: z.string().min(1),
			mechanic: z.string().min(1).optional(),
			status: z.enum(['in-progress', 'cleared']).default('in-progress'),
			date: z.coerce.date(),
			updated: z.coerce.date().optional(),
			steps: z
				.array(z.string().regex(SLUG, { message: 'ステップ名は英小文字・数字・ハイフンで書きます' }))
				.min(1)
				.refine((names) => new Set(names).size === names.length, { message: 'steps に同じステップが 2 回あります' }),
		})
		.strict(),
});

const stratSummaries = defineCollection({
	loader: glob({ base: BASE, pattern: '**/summary.md', generateId: ({ entry }) => dirOf(entry) }),
	// 概要は本文だけを書く（frontmatter のキーは持たない）
	schema: z.object({}).strict(),
});

const stratSteps = defineCollection({
	loader: glob({
		base: BASE,
		pattern: ['**/*.md', '!**/summary.md'],
		generateId: ({ entry }) => entry.replace(/\.md$/, ''),
	}),
	// 説明文は本文（Markdown。docs/specs/02-strat-pages.md「説明文の書式」）。本文が空でないこと・ステップへのリンクは lib/strat-pages.ts で検査する
	schema: z
		.object({
			title: z.string().trim().min(1).optional(),
			boardName: z
				.string()
				.trim()
				.min(1)
				// ゲームのタイトル上限。超過は切り捨てずにビルドエラーにする
				.refine((s) => titleLength(s) <= TITLE_CHAR_LIMIT, {
					message: `boardName は ${TITLE_CHAR_LIMIT} 文字までです（全角も 1 文字）`,
				})
				.optional(),
			code: z.string().regex(SHARE_CODE),
		})
		.strict(),
});

export const collections = { strats, stratSummaries, stratSteps };
