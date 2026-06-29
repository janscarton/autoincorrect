import { defineConfig } from "vite";

// base must match the GitHub Pages sub-path (repo name) so asset URLs resolve
// when served from https://janscarton.github.io/autoincorrect/.
export default defineConfig({
	base: "/autoincorrect/",
	build: { outDir: "dist" },
});
