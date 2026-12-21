// StepPlayer のクライアント側処理: 1 ステップずつ表示し、前へ / 次へ・← / → キー・#step-<番号>・#<ステップ名> で切り替える。
// ページ内のステップへのリンク（説明文・概要に書いた #step-<番号> / #<ステップ名>）は、再読み込みせずにそのステップへ切り替える
// （docs/specs/02-strat-pages.md「ステップへのリンク」）。
// JavaScript が無効なときは全ステップが上から順に並んだまま（docs/specs/02-strat-pages.md の機能要件 1）。
// 切り替え時は図（ボードのカード）だけをクロスフェードする（docs/specs/02-strat-pages.md「ステップ間の遷移」）。

const STEP_HASH = /^#step-(\d+)$/;

/** 図のクロスフェードの長さ（ミリ秒） */
const FADE_MS = 200;

/**
 * ハッシュ（#step-<番号> / #<ステップ名>）が指すステップの番号。どのステップも指さなければ null。
 * StepPlayer.astro の inline スクリプトの開始ステップの判定と同じ規則。
 */
function stepFromHash(hash: string, names: readonly string[]): number | null {
	let decoded = hash;
	try {
		decoded = decodeURIComponent(hash);
	} catch {
		// 不正な %xx はそのままの文字列で判定する
	}
	const m = STEP_HASH.exec(decoded);
	const n = m ? Number(m[1]) : names.indexOf(decoded.slice(1)) + 1;
	return n >= 1 && n <= names.length ? n : null;
}

/** 同じページ内を指すリンクなら、そのハッシュ（#...）を返す */
function samePageHash(a: HTMLAnchorElement): string | null {
	if (!a.hash || a.target || a.hasAttribute('download')) return null;
	return a.origin === location.origin && a.pathname === location.pathname && a.search === location.search ? a.hash : null;
}

/** フォーム部品の入力中は矢印キーを奪わない */
function isEditable(target: EventTarget | null): boolean {
	if (!(target instanceof HTMLElement)) return false;
	return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}

/** 動きを減らす設定、または Web Animations API がない環境ではアニメーションしない（即時切替） */
function canAnimate(el: HTMLElement): boolean {
	if (typeof el.animate !== 'function') return false;
	return !(typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}

export function initStepPlayer(root: HTMLElement): void {
	const steps = [...root.querySelectorAll<HTMLElement>('[data-step]')];
	const count = steps.length;
	if (count === 0) return;
	const names = (root.dataset.stepNames ?? '').split(' ');
	if (names.length !== count) throw new Error('StepPlayer: step names do not match steps');
	const list = root.querySelector<HTMLElement>('[data-steps]');
	const prev = root.querySelector<HTMLButtonElement>('[data-player-prev]');
	const next = root.querySelector<HTMLButtonElement>('[data-player-next]');
	const counter = root.querySelector<HTMLElement>('[data-player-counter]');
	const controls = root.querySelector<HTMLElement>('[data-player-controls]');
	if (!list || !prev || !next || !counter || !controls) throw new Error('StepPlayer: controls not found');
	const cardOf = (step: HTMLElement) => step.querySelector<HTMLElement>('[data-sb-card]');

	/*
	 * 遷移中の状態。前のステップの <li> は .is-leaving（絶対配置で次のステップの図と同じ位置に重ね、
	 * 図のカード以外は visibility:hidden）として残し、その上で次のステップのカードを不透明度 0 → 1 にする。
	 * 下の図は不透明のまま上の図が濃くなるので、変わらない部分は静止して見え、合成の途中で暗くならない。
	 */
	let fade: { leaving: HTMLElement; entering: HTMLElement; anim: Animation } | null = null;

	/** 遷移を打ち切って最終状態（前のステップは非表示、次のステップは完全に表示）にする */
	const finishFade = () => {
		if (!fade) return;
		const { leaving, entering, anim } = fade;
		fade = null;
		anim.cancel();
		leaving.hidden = true;
		leaving.classList.remove('is-leaving');
		leaving.removeAttribute('aria-hidden');
		leaving.inert = false;
		leaving.style.removeProperty('top');
		cardOf(leaving)?.style.removeProperty('height');
		entering.classList.remove('is-entering');
	};

	const startFade = (leaving: HTMLElement, entering: HTMLElement) => {
		const fromCard = cardOf(leaving);
		const toCard = cardOf(entering);
		if (!fromCard || !toCard || !canAnimate(toCard)) return;
		leaving.hidden = false;
		leaving.classList.add('is-leaving');
		leaving.setAttribute('aria-hidden', 'true');
		leaving.inert = true;
		entering.classList.add('is-entering');
		// 前のカードを次のカードにぴったり重ねる。前のステップの中でのカードの位置は絶対配置にしてから測る
		// （絶対配置では見出しの margin が外へ相殺されないため、通常配置のときと位置がずれる）。
		// 高さも揃える（見出しの折り返しなどで違っても下にはみ出さない）
		const offset = fromCard.getBoundingClientRect().top - leaving.getBoundingClientRect().top;
		const top = toCard.getBoundingClientRect().top - list.getBoundingClientRect().top - offset;
		leaving.style.top = `${top}px`;
		fromCard.style.height = `${toCard.offsetHeight}px`;
		const anim = toCard.animate([{ opacity: 0 }, { opacity: 1 }], { duration: FADE_MS, easing: 'linear' });
		const state = { leaving, entering, anim };
		fade = state;
		anim.finished.then(
			() => {
				if (fade === state) finishFade();
			},
			() => {
				// cancel() による中断。後始末は finishFade 側で済んでいる
			},
		);
	};

	let current = 1;
	const show = (n: number, updateHash: boolean, animate: boolean) => {
		const target = Math.min(Math.max(n, 1), count);
		// 遷移中の切り替え（連打）は、進行中の遷移を最終状態にしてから次の遷移を始める
		finishFade();
		const from = current;
		current = target;
		steps.forEach((step, i) => {
			step.hidden = i + 1 !== current;
		});
		if (animate && from !== current) startFade(steps[from - 1], steps[current - 1]);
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
	show(stepFromHash(location.hash, names) ?? 1, false, false);
	// #<ステップ名> で開いたときは、URL を番号の形（#step-<番号>）にそろえる
	if (stepFromHash(location.hash, names) !== null) history.replaceState(null, '', `#step-${current}`);
	// StepPlayer.astro の inline スクリプトが付けた初期表示用の属性。以降は hidden 属性で出し分ける
	delete root.dataset.initial;

	prev.addEventListener('click', () => {
		if (current > 1) show(current - 1, true, true);
	});
	next.addEventListener('click', () => {
		if (current < count) show(current + 1, true, true);
	});
	document.addEventListener('keydown', (e) => {
		if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || isEditable(e.target)) return;
		if (e.key === 'ArrowLeft' && current > 1) {
			e.preventDefault();
			show(current - 1, true, true);
		} else if (e.key === 'ArrowRight' && current < count) {
			e.preventDefault();
			show(current + 1, true, true);
		}
	});
	window.addEventListener('hashchange', () => {
		const n = stepFromHash(location.hash, names);
		if (n !== null) show(n, true, true);
	});
	/*
	 * ステップへのリンクのクリック: ページを移動・再読み込みせず、その場でステップを切り替える。
	 * 新しいタブで開く操作（修飾キー・中クリック）はブラウザに任せる。
	 * プレイヤーの外（概要など）のリンクなら、切り替えたステップが見えるよう操作欄の位置までスクロールする。
	 */
	document.addEventListener('click', (e) => {
		if (e.defaultPrevented || e.button !== 0 || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
		if (!(e.target instanceof Element)) return;
		const a = e.target.closest('a');
		if (!(a instanceof HTMLAnchorElement)) return;
		const hash = samePageHash(a);
		const n = hash === null ? null : stepFromHash(hash, names);
		if (n === null) return;
		e.preventDefault();
		show(n, true, true);
		if (!root.contains(a)) root.scrollIntoView({ block: 'start' });
	});
}

export function initStepPlayers(scope: ParentNode = document): void {
	for (const root of scope.querySelectorAll<HTMLElement>('[data-step-player]')) initStepPlayer(root);
}
