// The site's base URL for AI Setup: links in the published AI Brief, revise links and the live screen.
// No imports, so scripts/build-ai-brief.mjs can read it with plain Node.
export const AI_SETUP_URLS = {
  production: "https://sqrtdao.org",
  local: "http://127.0.0.1:3124",
} as const;

export type AiSetupTarget = keyof typeof AI_SETUP_URLS;

// A local test build sets NEXT_PUBLIC_AI_SETUP_TARGET=local (package.json "build:ai-local").
export const AI_SETUP_BASE_URL =
  AI_SETUP_URLS[process.env.NEXT_PUBLIC_AI_SETUP_TARGET === "local" ? "local" : "production"];
