import { parseArgs } from "node:util";

import { CHECK_OPTIONS } from "./CHECK_OPTIONS";

/**
 * Admit the CLI's production check module, subjects, selected checks and one
 * optional gate. Status is read-only without `--run`. A gate evaluates its
 * whole stage even when `--only` limits execution to named check IDs.
 *
 * @param args The tokens after the command, excluding the executable name.
 * @returns Production-relative module path, selection and output mode.
 * @throws On malformed options, blank values or a repeated single-value
 *   option.
 */
export function readCheckOptions(
  args: readonly string[],
): IReadCheckOptionsResult {
  const parsed: ICheckOptionValues = parseArgs({
    args: [...args],
    options: CHECK_OPTIONS,
  }).values;
  if ((parsed.module?.length ?? 0) > 1 || (parsed.require?.length ?? 0) > 1)
    throw new Error("check takes at most one --module and one --require.");
  const texts: string[] = [
    ...(parsed.module ?? []),
    ...(parsed.subject ?? []),
    ...(parsed.only ?? []),
    ...(parsed.require ?? []),
  ];
  if (texts.some((text: string): boolean => text.trim().length === 0))
    throw new Error("check option values must not be blank.");

  return {
    module: parsed.module?.[0] ?? "src/executable/check.ts",
    explicitModule: parsed.module !== undefined,
    subjects: [...new Set(parsed.subject ?? [])],
    only: [...new Set(parsed.only ?? [])],
    require: parsed.require?.[0] ?? null,
    run: parsed.run ?? false,
    json: parsed.json ?? false,
  };
}

/** The option values `parseArgs` reads with `CHECK_OPTIONS`. */
interface ICheckOptionValues {
  module?: string[] | undefined;
  subject?: string[] | undefined;
  only?: string[] | undefined;
  require?: string[] | undefined;
  run?: boolean | undefined;
  json?: boolean | undefined;
}

interface IReadCheckOptionsResult {
  module: string;
  explicitModule: boolean;
  subjects: string[];
  only: string[];
  require: string | null;
  run: boolean;
  json: boolean;
}
