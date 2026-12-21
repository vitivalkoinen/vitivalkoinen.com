// ストラテジーページの組み立て: ディレクトリごとの index.yaml・summary.md・ステップファイルを突き合わせ、
// 1 ページ分のデータにする（docs/specs/02-strat-pages.md「ファイルの置き場所」）。
// 食い違いはビルドを失敗させる（どのファイルを直せばよいかをメッセージに書く）。
import { getCollection, type CollectionEntry } from 'astro:content';

export interface StratStep {
	/** ステップ名（ファイル名から .md を除いたもの）。ステップへのリンク #<ステップ名> に使う */
	name: string;
	title?: string;
	boardName?: string;
	code: string;
	/** 説明文（Markdown。ステップファイルの本文）を描画するためのエントリ */
	entry: CollectionEntry<'stratSteps'>;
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

/** 番号でステップを指すリンク先（#step-<番号>）。プレイヤーの URL のハッシュと同じ形 */
const STEP_NUMBER_FRAGMENT = /^step-(\d+)$/;
/** ステップ名の形（content.config.ts の SLUG と同じ）。これに合うページ内リンクはステップへのリンクとみなして検査する */
const SLUG_FRAGMENT = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** Markdown のリンク・画像の行き先のうち、ページ内リンク（#...）を拾う。インラインリンク [..](#..) と参照定義 [..]: #.. */
const PAGE_LINK = /\]\(\s*<?#([^\s)>]*)>?|^ {0,3}\[[^\]]+\]:\s*<?#([^\s>]*)/gm;

/**
 * 本文中のステップへのリンク（#step-<番号> / #<ステップ名>）が、同じページのステップを指しているか検査する
 * （docs/specs/02-strat-pages.md「ステップへのリンク」）。ステップ名の形でないページ内リンク（見出しへのリンクなど）は検査しない。
 */
function checkStepLinks(body: string, names: readonly string[], file: string, errors: string[]) {
	for (const m of body.matchAll(PAGE_LINK)) {
		const raw = m[1] ?? m[2] ?? '';
		let fragment = raw;
		try {
			fragment = decodeURIComponent(raw);
		} catch {
			// 不正な %xx はそのままの文字列で判定する
		}
		const num = STEP_NUMBER_FRAGMENT.exec(fragment);
		if (num) {
			const n = Number(num[1]);
			if (!(n >= 1 && n <= names.length)) {
				errors.push(`${FILE_HINT(file)}: リンク #${fragment} のステップがありません（ステップは 1〜${names.length}）`);
			}
		} else if (SLUG_FRAGMENT.test(fragment) && !names.includes(fragment)) {
			errors.push(`${FILE_HINT(file)}: リンク #${fragment} のステップがありません（index.yaml の steps にない名前です）`);
		}
	}
}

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
			checkStepLinks(text, page.data.steps, id + '.md', errors);
			pageSteps.push({ ...entry.data, name, entry });
		}
		for (const name of page.data.steps) {
			// #step-<番号> と取り違えないよう、この形のステップ名は使わない
			if (STEP_NUMBER_FRAGMENT.test(name)) {
				errors.push(`${FILE_HINT(page.id + '/index.yaml')}: ステップ名「${name}」は #step-<番号> のリンクと紛らわしいので使えません`);
			}
		}
		const summary = summaryById.get(page.id);
		if (summary?.body) checkStepLinks(summary.body, page.data.steps, page.id + '/summary.md', errors);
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
