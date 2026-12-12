# Config

`@automovie/config` is the private workspace package that owns shared TypeScript, lint, Evidence, Vitest and ESM build configuration and shared pure test helpers (`nclose`, `vclose`, `qclose`, `throwsError`) for this repository. Production-shipped configs belong to `packages/template/scaffold`, and production Evidence assembly belongs to `packages/evidence`.

## Shared configs

`createLintConfig` supplies the workspace correctness, formatting and boundary rules. Keep `format.severity` set to `"off"` so `pnpm format` rewrites files without failing lint checks. Pass `{ sourceOnly: true }` to limit lint to the calling project's `src/` tree.

`createEvidenceConfig` selects `src/*.ts` and `src/*/*.ts` (excluding `*.test.ts` and `src/internal/test/**`) against `../../.agents/skills/contracts/development/`. Keep callers two levels below the repository root with public declarations at those depths and private code deeper under `src/internal/`.

`rolldown.config.ts` runs from a calling package's directory to emit ESM `.mjs` files beside `ttsc`'s CommonJS output while excluding `src/**/*.test.{ts,tsx}` and `src/internal/test/**`. `vitest.config.ts` configures single-package unit test runs (`src/**/*.test.{ts,tsx}`). Each unit-tested workspace package re-exports it from its own `vitest.config.ts` and runs `vitest run` via `pnpm test`. `tsconfig.json` excludes package test files and `src/internal/test/` from production builds; `test/tsconfig.json` includes unit test files and `src/internal/test/` for type-checking.

## Verify

Run `pnpm test` (`pnpm test <path>` or `pnpm test -t <name>`) from this folder or `pnpm --filter @automovie/config test <path>` from the root. [Testing](../.agents/skills/development/testing/SKILL.md)
