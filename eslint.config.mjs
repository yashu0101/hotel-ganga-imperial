import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // The e2e test servers' build output (one folder per port, see e2e/run.ts).
    ".next-e2e/**",
    // Claude Code's folder: git worktrees under .claude/worktrees are whole checkouts (with their own .next output)
    // that lint themselves; walking into them from here reported thousands of problems that aren't this tree's.
    ".claude/**",
  ]),
]);

export default eslintConfig;
