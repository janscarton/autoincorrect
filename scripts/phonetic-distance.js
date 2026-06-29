// Weighted phonetic edit distance between two ARPABET phoneme arrays.
// Stress digits are stripped before comparison (AH1 → AH).
// A phoneme is a vowel iff it starts with A E I O U (covers all ARPABET vowels).
// Costs: same=0, vowel↔vowel=0.5, consonant↔consonant=1.0, vowel↔consonant=2.0,
// insertion/deletion=1.0. Edits touching the first phoneme of either word get ×2.

const strip = (p) => p.replace(/\d/g, "");
const isVowel = (p) => /^[AEIOU]/.test(p);

function subCost(a, b) {
	if (a === b) return 0;
	const av = isVowel(a), bv = isVowel(b);
	if (av && bv) return 0.5;
	if (!av && !bv) return 1.0;
	return 2.0;
}

export function phoneticDistance(a, b) {
	const as = a.map(strip);
	const bs = b.map(strip);
	const m = as.length, n = bs.length;

	// Allocate DP table (small sequences — full table is fine).
	const dp = Array.from({ length: m + 1 }, () => new Float64Array(n + 1));

	// Base cases: row 0 (insertions only).
	// Inserting b[0] hits the onset → ×2; subsequent insertions are ×1.
	if (n >= 1) dp[0][1] = 2.0;
	for (let j = 2; j <= n; j++) dp[0][j] = dp[0][j - 1] + 1.0;

	// Base cases: column 0 (deletions only).
	// Deleting a[0] hits the onset → ×2; subsequent deletions are ×1.
	if (m >= 1) dp[1][0] = 2.0;
	for (let i = 2; i <= m; i++) dp[i][0] = dp[i - 1][0] + 1.0;

	for (let i = 1; i <= m; i++) {
		for (let j = 1; j <= n; j++) {
			// Deletion of a[i-1]: onset multiplier applies only when i === 1 (a[0]).
			const delCost = (i === 1) ? 2.0 : 1.0;
			// Insertion of b[j-1]: onset multiplier applies only when j === 1 (b[0]).
			const insCost = (j === 1) ? 2.0 : 1.0;
			// Substitution: onset multiplier applies when aligning a[0] with b[0].
			const sc = subCost(as[i - 1], bs[j - 1]);
			const sMult = (i === 1 && j === 1) ? 2 : 1;

			dp[i][j] = Math.min(
				dp[i - 1][j] + delCost,       // delete a[i-1]
				dp[i][j - 1] + insCost,       // insert b[j-1]
				dp[i - 1][j - 1] + sc * sMult, // substitute / match
			);
		}
	}

	return dp[m][n];
}
