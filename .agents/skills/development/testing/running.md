# Running

Reproduce a defect at its owning entry point. For an added or changed regression test, record its failure on the unrepaired code as [repair](../repair.md#the-fix) describes.

## Local runs

Run only the affected cases, from PowerShell. Run the full suite only in CI.

| Cases | Command |
| --- | --- |
| One package's unit suites | `pnpm test`, `pnpm test <path>` or `pnpm test -t <name>` from the package, or `pnpm --filter <pkg> test <path>` from the root |
| All workspace unit suites | `pnpm test:unit` from the root |
| Integration E2E scenarios | `pnpm test` or `pnpm test --include <terms>` from `test/`, or `pnpm test` from the root |

`pnpm test:unit` runs `pnpm -r --no-bail --no-sort test` across `config`, `packages/**` and `gallery`, excluding `test/` and `website/`, so every package reports its verdict, dependents of a failed package included, and the run still fails if any one fails. Each of those packages runs `vitest run` from its own `vitest.config.ts`.

`@automovie/test` (`test/`) uses `@nestia/e2e` (`DynamicExecutor`), not Vitest, and holds no `*.test.ts` files. It discovers `test/src/integration/**/test_*.ts` and filters scenario names with `--include` and `--exclude`.

Record the selected cases, the behavior they exercise and the results.

## CI

| Workflow | Checks |
| --- | --- |
| `build.yml` | Builds, type-checks and lints the packages |
| `test-build.yml` | Type-checks and lints the test program from package source |
| `test-run.yml` | Runs workspace unit suites (`pnpm test:unit`) and every scenario under `test/src/integration/` without rechecking types |
| `e2e.yml` | Installs and builds a scaffolded production |
| `website.yml` | Type-checks, bakes, smoke-tests and scene-checks `website` and `gallery` |
