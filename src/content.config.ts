// コンテンツコレクションの定義。ストラテジーページ（strats）の形式は docs/specs/02-strat-pages.md（ADR-005）。
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

/** 共有コードの外形（decode.ts の WRAPPER と換字の文字集合に合わせる） */
const SHARE_CODE = /^\[stgy:a[+\-0-9A-Za-z]+\]$/;

const strats = defineCollection({
	loader: glob({ base: './src/content/strats', pattern: '**/*.md' }),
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
				.array(
					z
						.object({
							title: z.string().trim().min(1).optional(),
							boardName: z.string().trim().min(1).optional(),
							code: z.string().regex(SHARE_CODE),
							text: z.string().trim().min(1),
						})
						.strict(),
				)
				.min(1),
		})
		.strict(),
});

export const collections = { strats };
