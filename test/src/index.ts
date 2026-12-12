import { DynamicExecutor } from "@nestia/e2e";
import chalk from "chalk";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";

/** Run integration E2E scenarios under `test/src/integration` via `@nestia/e2e`. */
async function main(): Promise<void> {
  const include: string[] = [];
  const exclude: string[] = [];
  for (let i: number = 2; i < process.argv.length; ++i) {
    const arg: string = process.argv[i]!;
    if (arg === "--include") {
      while (
        i + 1 < process.argv.length &&
        !process.argv[i + 1]!.startsWith("-")
      )
        include.push(process.argv[++i]!);
    } else if (arg.startsWith("--include=")) {
      include.push(arg.slice("--include=".length));
    } else if (arg === "--exclude") {
      while (
        i + 1 < process.argv.length &&
        !process.argv[i + 1]!.startsWith("-")
      )
        exclude.push(process.argv[++i]!);
    } else if (arg.startsWith("--exclude=")) {
      exclude.push(arg.slice("--exclude=".length));
    }
  }

  const location: string = path.join(__dirname, "integration");
  const extension: string = path.extname(__filename);
  const included = (name: string): boolean =>
    (include.length === 0 || include.some((term): boolean => name.includes(term))) &&
    exclude.every((term): boolean => !name.includes(term));
  const expected: string[] = fs
    .readdirSync(location, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.startsWith("test_") && entry.name.endsWith(extension))
    .map((entry) => entry.name.slice(0, -extension.length))
    .filter(included);
  if (expected.length === 0)
    throw new Error("No integration scenarios matched the selection");

  const report: DynamicExecutor.IReport = await DynamicExecutor.validate({
    prefix: "test_",
    location,
    parameters: (): [] => [],
    extension: extension.slice(1),
    filter: included,
    onComplete: (exec: DynamicExecutor.IExecution): void => {
      const elapsed: number =
        new Date(exec.completed_at).getTime() -
        new Date(exec.started_at).getTime();
      const mark: string =
        exec.error === null ? chalk.green("  ✓") : chalk.red("  ✗");
      console.log(`${mark} ${exec.name} ${chalk.gray(`(${elapsed} ms)`)}`);
      if (exec.error !== null) console.error(exec.error);
    },
  });

  const executed: Set<string> = new Set(report.executions.map(({ name }) => name));
  const absent: string[] = expected.filter((name) => !executed.has(name));
  if (absent.length > 0)
    throw new Error(`Integration scenarios did not execute: ${absent.join(", ")}`);
  const failures: DynamicExecutor.IExecution[] = report.executions.filter(
    (exec: DynamicExecutor.IExecution): boolean => exec.error !== null,
  );
  const passed: number = report.executions.length - failures.length;
  console.log(
    `${passed}/${report.executions.length} passed in ${report.time.toLocaleString()} ms`,
  );
  if (failures.length !== 0) process.exit(1);
  process.exit(0);
}

main().catch((error: unknown): void => {
  console.error(error);
  process.exit(1);
});
