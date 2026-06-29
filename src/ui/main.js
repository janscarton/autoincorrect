import { transform } from "../engine/transform.js";
import { renderTokens, formatStats } from "./render.js";
import "./styles.css";

// Vite serves files in public/ at the app base, so this resolves to
// /autoincorrect/data/... in production and /data/... in dev.
const DATA_BASE = `${import.meta.env.BASE_URL}data`;

const EXAMPLE = "I want to see the whole team there.";

function debounce(fn, ms) {
	let id;
	return (...args) => {
		clearTimeout(id);
		id = setTimeout(() => fn(...args), ms);
	};
}

async function loadData() {
	const [homophones, vocab] = await Promise.all([
		fetch(`${DATA_BASE}/homophones.json`).then((r) => r.json()),
		fetch(`${DATA_BASE}/vocabulary.json`).then((r) => r.json()),
	]);
	return { homophones, vocab };
}

function buildUI(root) {
	root.innerHTML = `
		<h1>autoincorrect</h1>
		<div class="controls">
			<button id="reroll" type="button">🎲 Reroll</button>
			<button id="copy" type="button">Copy chaos</button>
			<button id="copyOriginal" type="button">Copy original</button>
		</div>
		<div class="panels">
			<textarea id="input" placeholder="${EXAMPLE}"></textarea>
			<div id="output" class="output" aria-live="polite"></div>
		</div>
		<p id="stats"></p>
	`;
	return {
		input: root.querySelector("#input"),
		output: root.querySelector("#output"),
		reroll: root.querySelector("#reroll"),
		copy: root.querySelector("#copy"),
		copyOriginal: root.querySelector("#copyOriginal"),
		stats: root.querySelector("#stats"),
	};
}

async function main() {
	const root = document.querySelector("#app");
	const el = buildUI(root);

	let data;
	try {
		data = await loadData();
	} catch (err) {
		el.output.textContent = "Couldn't load the dictionary. The original text still works above.";
		console.error(err);
		// Still let the input echo so the page degrades gracefully.
		el.input.addEventListener("input", () => {
			el.output.textContent = el.input.value;
		});
		return;
	}

	let rerollSeed = 0;

	function run() {
		const text = el.input.value;
		const { tokens, stats } = transform(text, { rerollSeed, data });
		el.output.replaceChildren(renderTokens(tokens));
		el.stats.textContent = formatStats(stats);
	}

	const debouncedRun = debounce(run, 120);
	el.input.addEventListener("input", debouncedRun);
	el.reroll.addEventListener("click", () => {
		rerollSeed++;
		run();
	});
	el.copy.addEventListener("click", () => navigator.clipboard.writeText(el.output.textContent));
	el.copyOriginal.addEventListener("click", () => navigator.clipboard.writeText(el.input.value));

	run();
}

main();
