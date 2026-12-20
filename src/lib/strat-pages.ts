// ストラテジーページの組み立て: ディレクトリごとの index.yaml・summary.md・ステップファイルを突き合わせ、
// 1 ページ分のデータにする（docs/specs/02-strat-pages.md「ファイルの置き場所」）。
// 食い違いはビルドを失敗させる（どのファイルを直せばよいかをメッセージに書く）。
import { getCollection, type CollectionEntry } from 'astro:content';

export interface StratStep {
	title?: string;
	boardName?: string;
	code: string;
	/** 説明文（プレーンテキスト。ステップファイルの本文） */
	text: string;
}

export interface StratPage {
	/** ページの ID = src/content/strats/ からのディレクトリのパス（URL にそのまま出る） */
	id: string;
	data: CollectionEntry<'strats'>['data'];
	/** 概要（summary.md）。ファイルがなければ undefined */
	summary?: CollectionEntry<'stratSummaries'>;
	steps: StratStep[];
}

const FILE_HINT = (path: string) => `src/content/strats/${path}`;

export async function loadStratPages(): Promise<StratPage[]> {
	const [pages, summaries, stepEntries] = await Promise.all([
		getCollection('strats'),
		getCollection('stratSummaries'),
		getCollection('stratSteps'),
	]);
	const steps = new Map(stepEntries.map((s) => [s.id, s]));
	const summaryById = new Map(summaries.map((s) => [s.id, s]));
	const pageIds = new Set(pages.map((p) => p.id));
	const errors: string[] = [];
	const used = new Set<string>();

	const result = pages.map((page): StratPage => {
		const pageSteps: StratStep[] = [];
		for (const name of page.data.steps) {
			const id = `${page.id}/${name}`;
			const entry = steps.get(id);
			if (!entry) {
				errors.push(`${FILE_HINT(page.id + '/index.yaml')}: ステップ「${name}」のファイル ${FILE_HINT(id + '.md')} がありません`);
				continue;
			}
			used.add(id);
			const text = entry.body?.trim() ?? '';
			if (!text) errors.push(`${FILE_HINT(id + '.md')}: 説明文（本文）が空です`);
			pageSteps.push({ ...entry.data, text });
		}
		const summary = summaryById.get(page.id);
		return { id: page.id, data: page.data, summary: summary?.body?.trim() ? summary : undefined, steps: pageSteps };
	});

	for (const id of steps.keys()) {
		if (used.has(id)) continue;
		const dir = id.replace(/\/[^/]+$/, '');
		errors.push(
			pageIds.has(dir)
				? `${FILE_HINT(id + '.md')}: ${FILE_HINT(dir + '/index.yaml')} の steps に書かれていません`
				: `${FILE_HINT(id + '.md')}: 同じディレクトリに index.yaml がありません`,
		);
	}
	for (const id of summaryById.keys()) {
		if (!pageIds.has(id)) errors.push(`${FILE_HINT(id + '/summary.md')}: 同じディレクトリに index.yaml がありません`);
	}

	if (errors.length) throw new Error(`ストラテジーページのファイル構成に誤りがあります:\n- ${errors.join('\n- ')}`);
	return result;
}
