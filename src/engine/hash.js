// FNV-1a 32-bit hash. We need a *stable, dependency-free* hash so the picker
// produces the same choice across reloads and machines for the same
// (word, occurrence, seed) — JS has no built-in for this. Math.imul does the
// 32-bit multiply FNV requires; `>>> 0` coerces to unsigned.
export function hash32(str) {
	let h = 0x811c9dc5; // FNV offset basis
	for (let i = 0; i < str.length; i++) {
		h ^= str.charCodeAt(i);
		h = Math.imul(h, 0x01000193); // FNV prime
	}
	return h >>> 0;
}
