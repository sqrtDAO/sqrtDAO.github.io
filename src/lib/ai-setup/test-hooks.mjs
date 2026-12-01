// Test-only: lets `node --test` load the app's TypeScript the way Next does ("@/…" paths, no extensions).
// Used by pnpm test:ai-setup (package.json).
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath } from "node:url";

const SRC = new URL("../../", import.meta.url);

registerHooks({
  resolve(specifier, context, next) {
    const spec = specifier.startsWith("@/") ? new URL(specifier.slice(2), SRC).href : specifier;
    if (/^(\.|file:)/.test(spec) && !/\.(m?[jt]s|json)$/.test(spec)) {
      const url = new URL(`${spec}.ts`, context.parentURL);
      if (existsSync(fileURLToPath(url))) return next(url.href, context);
    }
    return next(spec, context);
  },
});
