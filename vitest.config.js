import { defineConfig } from "vitest/config";

export default defineConfig({
	test: {
		// jsdom only for UI tests; engine tests don't need it but it's harmless.
		environment: "jsdom",
	},
});
