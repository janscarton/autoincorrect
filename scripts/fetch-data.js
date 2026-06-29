// Downloads the raw corpora into .cache/ (gitignored) once, so repeated builds
// are offline and fast. We cache rather than commit the raw files because they
// are large and we only ever ship the *processed* JSON. Uses global fetch
// (Node 18+).
import { mkdir, writeFile, access } from "node:fs/promises";
import { join } from "node:path";

const SOURCES = [
	{
		name: "cmudict.dict",
		url: "https://raw.githubusercontent.com/cmusphinx/cmudict/master/cmudict.dict",
	},
	{ name: "big.txt", url: "https://norvig.com/big.txt" },
];

const CACHE_DIR = ".cache";

async function exists(path) {
	try {
		await access(path);
		return true;
	} catch {
		return false;
	}
}

async function main() {
	await mkdir(CACHE_DIR, { recursive: true });
	for (const { name, url } of SOURCES) {
		const dest = join(CACHE_DIR, name);
		if (await exists(dest)) {
			console.log(`cached: ${name}`);
			continue;
		}
		console.log(`fetching: ${url}`);
		const res = await fetch(url);
		if (!res.ok) throw new Error(`failed to fetch ${url}: ${res.status}`);
		await writeFile(dest, await res.text(), "utf8");
		console.log(`saved: ${dest}`);
	}
}

main().catch((err) => {
	console.error(err);
	process.exit(1);
});
