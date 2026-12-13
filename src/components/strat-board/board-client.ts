// StratBoard 部品のクライアント側処理: 共有コードのデコード → SVG 描画、クリックでコードをコピー。
// デコード・描画はクライアントサイドで行う（ADR-003、docs/specs/02-strat-pages.md）。
// 描画は strat-test ページと同じ src/lib/strat-board/ を使う。
import { boardCaption, decodeShareCode, renderBoardSvg } from '../../lib/strat-board/index.ts';

const STATUS_MS = 3000;
const INITIALIZED = 'sbReady';

/** 同じページの複数の図で SVG 内の id が衝突しないよう、図ごとに接頭辞を変える */
let boardCount = 0;

async function copyText(text: string): Promise<boolean> {
	if (!navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') return false;
	try {
		await navigator.clipboard.writeText(text);
		return true;
	} catch {
		return false;
	}
}

function part<T extends HTMLElement = HTMLElement>(root: HTMLElement, name: string): T {
	const el = root.querySelector<T>(`[data-sb-${name}]`);
	if (!el) throw new Error(`StratBoard: [data-sb-${name}] not found`);
	return el;
}

function setupCopy(root: HTMLElement, code: string): void {
	const card = part(root, 'card');
	const status = part(root, 'status');
	const fallback = part(root, 'fallback');
	const fallbackText = part<HTMLTextAreaElement>(root, 'fallback-text');
	let timer: number | undefined;

	const showStatus = (message: string, kind: 'ok' | 'error') => {
		status.textContent = message;
		status.dataset.kind = kind;
		if (timer !== undefined) window.clearTimeout(timer);
		timer = window.setTimeout(() => {
			status.textContent = '';
			delete status.dataset.kind;
		}, STATUS_MS);
	};

	const onActivate = async () => {
		if (await copyText(code)) {
			showStatus('コピーしました', 'ok');
			return;
		}
		showStatus('コピーに失敗しました', 'error');
		// コードは HTML の可視テキストに出していないので、手動コピー欄にはここで入れる
		fallbackText.value = code;
		fallback.hidden = false;
		fallbackText.focus();
		fallbackText.select();
	};
	card.addEventListener('click', () => void onActivate());
	card.addEventListener('keydown', (e) => {
		if (e.key === 'Enter' || e.key === ' ') {
			e.preventDefault();
			void onActivate();
		}
	});
	fallbackText.addEventListener('focus', () => fallbackText.select());
}

/** デコードして図に差し替える。失敗時は空の枠のプレースホルダのまま（コピーは使える） */
async function renderFigure(root: HTMLElement, code: string): Promise<void> {
	const prefix = `sb${boardCount++}`;
	try {
		const board = await decodeShareCode(code);
		// 表示名の上書き（見出しと SVG の aria-label）。コピーする共有コードは変えない
		if (root.dataset.name) board.title = root.dataset.name;
		const caption = boardCaption(board);
		part(root, 'title').textContent = caption.title === '' ? 'ストラテジーボード' : caption.title;
		const bg = part(root, 'bg');
		bg.textContent = `背景: ${caption.backgroundName}`;
		bg.hidden = false;
		// renderBoardSvg はテキスト・属性値をすべてエスケープした SVG を返す
		const figure = part(root, 'figure');
		figure.innerHTML = renderBoardSvg(board, { idPrefix: prefix });
		figure.hidden = false;
		part(root, 'placeholder').hidden = true;
		root.dataset.sbState = 'rendered';
	} catch (e) {
		console.error('strat-board decode/render failed', e);
		part(root, 'error').hidden = false;
		root.dataset.sbState = 'error';
	}
}

/** ページ内の未初期化の StratBoard をすべて初期化する（文書順。id の接頭辞も文書順に振る） */
export function initStratBoards(scope: ParentNode = document): Promise<void[]> {
	const jobs: Promise<void>[] = [];
	for (const root of scope.querySelectorAll<HTMLElement>('[data-strat-board]')) {
		if (root.dataset[INITIALIZED] === '1') continue;
		root.dataset[INITIALIZED] = '1';
		const code = root.dataset.code ?? '';
		setupCopy(root, code);
		jobs.push(renderFigure(root, code));
	}
	return Promise.all(jobs);
}
