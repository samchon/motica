import { parseArgs } from "node:util";

import type { IAutoMovieCliCandidateRecord } from "../../candidate/IAutoMovieCliCandidateRecord";
import type { ICandidateCommand } from "./ICandidateCommand";

/**
 * Parse `pnpm run candidate` arguments.
 *
 * Every operation except `rate` accepts `--at` as an ISO 8601 UTC instant and
 * defaults to `now`.
 *
 * @param args The arguments after the script name.
 * @param now The current ISO 8601 UTC instant.
 * @returns The parsed command.
 * @throws For a missing or unknown operation, unknown options, missing or
 * repeated values or invalid arguments, each followed by the usage.
 */
export function readCandidateCommand(
  args: readonly string[],
  now: string,
): ICandidateCommand {
  const [name, ...rest]: readonly string[] = args;
  if (name === "rate") {
    const records: string[] = parseArgs({
      args: [...rest],
      options: {},
      allowPositionals: true,
      strict: true,
    }).positionals;
    if (records.length === 0) refuse("Name at least one record file.");
    return { type: "rate", records };
  }
  if (name === "open") {
    const values: IValues = read(rest, ["commission", "production"], now);
    return {
      type: "change",
      output: values.output,
      change: {
        type: "open",
        commission: oneOf(values, "commission", COMMISSIONS),
        production: oneOf(values, "production", PRODUCTIONS),
        at: values.at,
      },
    };
  }
  if (name === "present") {
    const values: IValues = read(
      rest,
      [
        "report",
        "file",
        "mode",
        "scope",
        "decision",
        "unresolved",
        "cost",
        "cost-unit",
      ],
      now,
    );
    const { report, file, cost }: Record<string, string | undefined> =
      values.single;
    const unit: string | undefined = values.single["cost-unit"];
    if ((report === undefined) === (file === undefined))
      refuse("Name the presented bytes with --report or --file.");
    if ((cost === undefined) !== (unit === undefined))
      refuse("Give --cost and --cost-unit together.");
    if (cost !== undefined && !/^\d+(?:\.\d+)?$/u.test(cost))
      refuse(`--cost must be a nonnegative decimal: ${cost}`);
    return {
      type: "present",
      output: values.output,
      source:
        report !== undefined
          ? { type: "report", report }
          : { type: "file", file: file! },
      observed: {
        mode: oneOf(values, "mode", MODES),
        scope: required(values, "scope"),
      },
      decision: required(values, "decision"),
      unresolved: values.unresolved,
      cost: cost === undefined ? null : { amount: Number(cost), unit: unit! },
      at: values.at,
    };
  }
  if (name === "request") {
    const values: IValues = read(rest, ["type", "note", "mark"], now);
    return {
      type: "change",
      output: values.output,
      change: {
        type: "request",
        request: {
          type: oneOf(values, "type", REQUESTS),
          note: required(values, "note"),
          at: values.at,
          mark: values.single.mark ?? null,
        },
      },
    };
  }
  if (name === "complete") {
    const values: IValues = read(rest, [], now);
    return {
      type: "change",
      output: values.output,
      change: { type: "complete", at: values.at },
    };
  }
  return refuse(
    name === undefined
      ? "candidate needs one of open, present, request, complete or rate."
      : `Unknown command: ${name}`,
  );
}

const USAGE: string = [
  "Usage:",
  "candidate open --output <name> --commission <kind> --production <independent|assisted>",
  "candidate present --output <name> (--report <path> | --file <path>) --mode <still|playback|listening|reading> --scope <text> --decision <text> [--unresolved <text>]... [--cost <amount> --cost-unit <unit>]",
  "candidate request --output <name> --type <correction|revision> --note <text> [--mark <path>]",
  "candidate complete --output <name>",
  "candidate rate <record>...",
  "Each command except rate takes --at <ISO 8601 UTC instant>.",
].join("\n");

const COMMISSIONS: readonly IAutoMovieCliCandidateRecord.Commission[] = [
  "screenplay",
  "motion-hint",
  "direct-film",
  "generated-film",
  "asset",
];

const PRODUCTIONS: readonly IAutoMovieCliCandidateRecord.Production[] = [
  "independent",
  "assisted",
];

const MODES: readonly IAutoMovieCliCandidateRecord.ObservationMode[] = [
  "still",
  "playback",
  "listening",
  "reading",
];

const REQUESTS: readonly IAutoMovieCliCandidateRecord.RequestType[] = [
  "correction",
  "revision",
];

/** The parsed option values of one record command. */
interface IValues {
  /** The admitted output name. */
  output: string;

  /** The step's instant, `now` when `--at` is absent. */
  at: string;

  /** Every `--unresolved` value in order. */
  unresolved: string[];

  /** The other options, each given at most once. */
  single: Record<string, string | undefined>;
}

/** A repeatable string option of `parseArgs`. */
interface IStringOption {
  type: "string";
  multiple: true;
}

/**
 * The raw result of `parseArgs` with every option declared as a repeatable
 * string, so each value is a string list.
 */
interface IParsed {
  values: Record<string, unknown>;
  positionals: string[];
}

/**
 * Parse one record command's options. `--output` and `--at` belong to every
 * record command, and only `--unresolved` may repeat. The output name becomes
 * a file name under `docs/acceptance/`, so it admits no path separator.
 */
function read(
  args: readonly string[],
  names: readonly string[],
  now: string,
): IValues {
  const parsed: IParsed = parseArgs({
    args: [...args],
    options: Object.fromEntries(
      ["output", "at", ...names].map(
        (option: string): [string, IStringOption] => [
          option,
          { type: "string", multiple: true },
        ],
      ),
    ),
    allowPositionals: true,
    strict: true,
  });
  if (parsed.positionals.length !== 0)
    refuse(`Unexpected argument: ${parsed.positionals[0]}`);
  const single: Record<string, string | undefined> = {};
  let unresolved: string[] = [];
  for (const [option, given] of Object.entries(parsed.values)) {
    const list: string[] = given as string[];
    if (option === "unresolved") unresolved = list;
    else if (list.length > 1) refuse(`--${option} takes one value.`);
    else single[option] = list[0];
  }
  const output: string | undefined = single.output;
  if (output === undefined || !/^[A-Za-z0-9][A-Za-z0-9._-]*$/u.test(output))
    refuse("--output must be a file-safe output name.");
  const at: string = single.at ?? now;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/u.test(at))
    refuse(`--at must be an ISO 8601 UTC instant: ${at}`);
  return { output, at, unresolved, single };
}

/** Read a required option. */
function required(values: IValues, option: string): string {
  const value: string | undefined = values.single[option];
  if (value === undefined || value.trim() === "")
    refuse(`--${option} is required.`);
  return value;
}

/** Read a required option from its closed set of values. */
function oneOf<T extends string>(
  values: IValues,
  option: string,
  allowed: readonly T[],
): T {
  const value: string = required(values, option);
  if (!(allowed as readonly string[]).includes(value))
    refuse(`--${option} must be one of ${allowed.join(", ")}: ${value}`);
  return value as T;
}

/** Refuse the arguments with the usage text. */
function refuse(message: string): never {
  throw new Error(`${message}\n${USAGE}`);
}
