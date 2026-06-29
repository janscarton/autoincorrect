// Reapply the original word's "shape" to the substitute so casing survives the
// swap (THERE->THEIR, Whole->Hole). We only handle the three cases that occur
// in real prose; anything else falls through as lowercase, which is fine since
// substitutes are stored lowercase. Checking all-caps before capitalized
// matters because a single letter like "I" is both — we want "Eye", not "EYE",
// so the capitalized branch must win for length-1 words.
export function applyCase(original, substitute) {
	const isAllCaps = original.length > 1 && original === original.toUpperCase();
	if (isAllCaps) return substitute.toUpperCase();

	const isCapitalized = original[0] === original[0].toUpperCase();
	if (isCapitalized) return substitute[0].toUpperCase() + substitute.slice(1);

	return substitute;
}
