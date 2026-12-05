// StepPlayer のクライアント側処理: 1 ステップずつ表示し、前へ / 次へ・← / → キー・#step-<番号> で切り替える。
// JavaScript が無効なときは全ステップが上から順に並んだまま（docs/specs/02-strat-pages.md の機能要件 1）。

const STEP_HASH = /^#step-(\d+)$/;

function stepFromHash(count: number): number | null {
	const m = STEP_HASH.exec(location.hash);
	if (!m) return null;
	const n = Number(m[1]);
	return n >= 1 && n <= count ? n : null;
}

/** フォーム部品の入力中は矢印キーを奪わない */
function isEditable(target: EventTarget | null): boolean {
	if (!(target instanceof HTMLElement)) return false;
	return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}

export function initStepPlayer(root: HTMLElement): void {
	const steps = [...root.querySelectorAll<HTMLElement>('[data-step]')];
	const count = steps.length;
	if (count === 0) return;
	const prev = root.querySelector<HTMLButtonElement>('[data-player-prev]');
	const next = root.querySelector<HTMLButtonElement>('[data-player-next]');
	const counter = root.querySelector<HTMLElement>('[data-player-counter]');
	const controls = root.querySelector<HTMLElement>('[data-player-controls]');
	if (!prev || !next || !counter || !controls) throw new Error('StepPlayer: controls not found');

	let current = 1;
	const show = (n: number, updateHash: boolean) => {
		current = Math.min(Math.max(n, 1), count);
		steps.forEach((step, i) => {
			step.hidden = i + 1 !== current;
		});
		counter.textContent = `${current} / ${count}`;
		prev.disabled = current === 1;
		next.disabled = current === count;
		root.dataset.current = String(current);
		// 現在のステップを URL に残す（「ステップ 3 を見て」と URL で伝えられる）。履歴は増やさない
		if (updateHash && location.hash !== `#step-${current}`) {
			history.replaceState(null, '', `#step-${current}`);
		}
	};

	root.classList.add('is-player');
	controls.hidden = false;
	show(stepFromHash(count) ?? 1, false);
	// StepPlayer.astro の inline スクリプトが付けた初期表示用の属性。以降は hidden 属性で出し分ける
	delete root.dataset.initial;

	prev.addEventListener('click', () => {
		if (current > 1) show(current - 1, true);
	});
	next.addEventListener('click', () => {
		if (current < count) show(current + 1, true);
	});
	document.addEventListener('keydown', (e) => {
		if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || isEditable(e.target)) return;
		if (e.key === 'ArrowLeft' && current > 1) {
			e.preventDefault();
			show(current - 1, true);
		} else if (e.key === 'ArrowRight' && current < count) {
			e.preventDefault();
			show(current + 1, true);
		}
	});
	window.addEventListener('hashchange', () => {
		const n = stepFromHash(count);
		if (n !== null) show(n, false);
	});
}

export function initStepPlayers(scope: ParentNode = document): void {
	for (const root of scope.querySelectorAll<HTMLElement>('[data-step-player]')) initStepPlayer(root);
}
