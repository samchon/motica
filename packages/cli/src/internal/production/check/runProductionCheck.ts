import type {
  IAutoMovieProductionCheck,
  IAutoMovieProductionCheckMeasurement,
  IAutoMovieProductionCheckValidation,
} from "@automovie/interface";
import * as fs from "node:fs/promises";
import * as path from "node:path";

import type { AutoMovieCliProduction } from "../../../production/AutoMovieCliProduction";
import { runCaptureCommand } from "../../capture/runCaptureCommand";
import { hashBytes } from "../../file/hashBytes";
import { hashFile } from "../../file/hashFile";
import { hashText } from "../../file/hashText";
import { readErrorCode } from "../../file/readErrorCode";
import { readProductionRevision } from "../readProductionRevision";
import { createProductionCheckInputScope } from "./createProductionCheckInputScope";
import { createProductionCheckMediaHash } from "./createProductionCheckMediaHash";
import { describeProductionValidation } from "./describeProductionValidation";
import { inspectProductionCheckCapture } from "./inspectProductionCheckCapture";
import { inspectProductionCheckDelivery } from "./inspectProductionCheckDelivery";
import { inspectProductionCheckReview } from "./inspectProductionCheckReview";
import { writeProductionCheckReceipt } from "./writeProductionCheckReceipt";

/** Verify selected production checks and write their receipt. */
export async function runProductionCheck(
  props: AutoMovieCliProduction.IRunCheckInput,
): Promise<IAutoMovieProductionCheck.IReport> {
  const { options, root }: typeof props = props;
  const targets: Map<string, IAutoMovieProductionCheck> = new Map();
  for (const target of props.targets) {
    if (target.id.trim() === "" || targets.has(target.id))
      throw new Error(
        `check needs a unique ID and a check list for each target: ${target.id}.`,
      );
    targets.set(target.id, target);
  }
  if (options.subjects.length === 0 && targets.size > 1)
    throw new Error(
      `Select --subject from: ${[...targets.keys()].join(", ")}.`,
    );
  const selected: readonly string[] =
    options.subjects.length === 0
      ? [...targets.keys()]
      : [...new Set(options.subjects)];
  if (options.require !== null && selected.length === 0)
    throw new Error(
      `Define a verification target before requiring ${options.require}.`,
    );
  const only: Set<string> = new Set(options.only);
  const found: Set<string> = new Set();
  const plans: IRunProductionCheckPlan[] = [];
  for (const id of selected) {
    const target: IAutoMovieProductionCheck | undefined = targets.get(id);
    if (target === undefined)
      throw new Error(`No verification target named ${id}.`);
    const requirements: readonly string[] | undefined =
      options.require === null ||
      !Object.hasOwn(target.required ?? {}, options.require)
        ? undefined
        : target.required?.[options.require];
    if (
      options.require !== null &&
      (requirements === undefined ||
        requirements.length === 0 ||
        requirements.some((name: string): boolean => name.trim() === ""))
    )
      throw new Error(
        `Target ${id} needs named requirements for verification stage ${options.require}.`,
      );
    const seen: Set<string> = new Set();
    for (const check of target.checks) {
      if (
        check.id.trim() === "" ||
        check.title.trim() === "" ||
        check.scope.trim() === "" ||
        seen.has(check.id)
      )
        throw new Error(
          `Target ${id} needs unique check IDs, titles and scopes: ${check.id}.`,
        );
      seen.add(check.id);
      if (only.has(check.id)) found.add(check.id);
    }
    plans.push({ target, requirements });
  }
  for (const id of only)
    if (!found.has(id))
      throw new Error(`No selected verification check named ${id}.`);

  const items: IAutoMovieProductionCheck.IResult[] = [];
  let revision: string | undefined;
  const inputScope: AutoMovieProductionCheckInputScope =
    createProductionCheckInputScope(root);
  const hashMedia: (file: string) => Promise<string> =
    createProductionCheckMediaHash();
  for (const { target, requirements } of plans) {
    const remaining: Set<string> = new Set(requirements);
    for (const check of target.checks) {
      const required: boolean = remaining.delete(check.id);
      const chosen: boolean = only.size === 0 || only.has(check.id);
      if (!chosen && !required) continue;
      const execute: boolean = options.run && chosen;
      let result: IOutcome;
      try {
        result =
          check.enabled === false
            ? {
                state: "disabled",
                message: "Enable the check to obtain current evidence.",
              }
            : await evaluate({
                root,
                env: props.env,
                target: target.id,
                check,
                execute,
                inputScope,
                measurementSources: props.measurementSources,
                hashMedia,
                readRevision: (): string =>
                  (revision ??= readProductionRevision(root)),
              });
      } catch (error) {
        result = {
          state: "unobserved",
          message: error instanceof Error ? error.message : String(error),
        };
      }
      items.push({
        target: target.id,
        id: check.id,
        title: check.title,
        scope: check.scope,
        required,
        ...result,
      });
    }
    for (const missing of remaining)
      items.push({
        target: target.id,
        id: missing,
        title: missing,
        scope: options.require ?? "",
        required: true,
        state: "not-run",
        message:
          "Restore the required check or record the changed requirement at its owner.",
      });
  }
  return {
    targets: selected,
    requiredStage: options.require,
    items,
    blocked: items.some(
      (item: IAutoMovieProductionCheck.IResult): boolean =>
        item.required && item.state !== "passed",
    ),
  };
}

const DAMAGED_JSON: unique symbol = Symbol("damaged verification JSON");

/** Receipt payloads that serialize the canonical SDK result. */
const VALIDATION_RECEIPT_FORMAT = "result-value" as const;

/**
 * Failed criterion admission: a blank unit, no bound or reversed bounds.
 */
const INVALID_MEASUREMENT_OUTCOME: IOutcome = {
  state: "failed",
  message:
    "Provide a unit and at least one bound, with the minimum not above the maximum.",
};

/**
 * A scoped result before its identity and stage membership are attached.
 */
type IOutcome = Pick<
  IAutoMovieProductionCheck.IResult,
  "state" | "message" | "evidence" | "validation"
>;

/**
 * A retained local run and its input identity.
 */
interface IReceipt {
  readonly signature: string;
  readonly outcome: IOutcome;
  readonly validationFormat?: typeof VALIDATION_RECEIPT_FORMAT;
  readonly measurement?: number;
  readonly recordSha256?: string;
}

/**
 * Lazily resolved boundaries for explicitly named production inputs.
 */
type AutoMovieProductionCheckInputScope = ReturnType<
  typeof createProductionCheckInputScope
>;

/**
 * Read a check's owning evidence or produce an explicit local or capture run.
 */
async function evaluate(props: IEvaluateProps): Promise<IOutcome> {
  const { root, check }: typeof props = props;
  if (check.kind === "delivery")
    return inspectProductionCheckDelivery(check, root, props.hashMedia);
  if (check.kind === "review")
    return inspectProductionCheckReview(check, root, props.hashMedia);
  if (check.kind !== "measure" && check.kind !== "capture" && check.kind !== "validate")
    throw new Error("Unknown verification check kind.");

  const file: string = path.join(
    root,
    ".cache",
    "automovie",
    "check",
    `${digest([props.target, check.id])}.json`,
  );
  const refresh: boolean =
    props.execute && (check.kind !== "capture" || check.capture !== undefined);
  const retained: IReceipt | undefined | typeof DAMAGED_JSON = refresh
    ? undefined
    : ((await readJson(file)) as IReceipt | undefined | typeof DAMAGED_JSON);
  if (retained === DAMAGED_JSON)
    return damaged(
      path.relative(root, file),
      "Run check --run for this check to rebuild its receipt.",
    );
  if (check.kind !== "capture") {
    const operation: "measurement" | "validation" =
      check.kind === "measure" ? "measurement" : "validation";
    const signature: string = await props.inputScope.identify(
      check,
      props.measurementSources,
    );
    if (!props.execute) {
      if (retained === undefined)
        return {
          state: "not-run",
          message: `Run this ${operation} with check --run.`,
        };
      if (
        check.kind === "validate" &&
        retained.validationFormat !== VALIDATION_RECEIPT_FORMAT
      )
        return {
          state: "stale",
          message: "The validation receipt format changed. Run the validation again.",
        };
      if (retained.signature !== signature)
        return {
          state: "stale",
          message: check.kind === "validate"
            ? "The criterion, inputs or AutoMovie SDK changed. Run the validation again."
            : "The criterion or input bytes changed. Run the measurement again.",
        };
      // A run without a measured quantity recorded why it failed.
      if (check.kind === "validate" || retained.measurement === undefined)
        return { ...retained.outcome, evidence: path.relative(root, file) };
      return {
        ...measured(check, retained.measurement),
        evidence: path.relative(root, file),
      };
    }
    let outcome: IOutcome = INVALID_MEASUREMENT_OUTCOME;
    let measurement: number | undefined;
    try {
      if (check.kind === "validate") {
        const validation: IAutoMovieProductionCheckValidation.IResult =
          await check.validate(root);
        outcome = {
          state: validation.success ? "passed" : "failed",
          message: describeProductionValidation(validation),
          validation,
        };
      } else if (validMeasurementCriterion(check)) {
        measurement = await check.measure(root);
        outcome = measured(check, measurement);
      }
    } catch (error) {
      outcome = {
        state: "failed",
        message: error instanceof Error ? error.message : String(error),
      };
    }
    if (
      (await props.inputScope.identify(check, props.measurementSources)) !==
      signature
    )
      return {
        state: "stale",
        message: check.kind === "validate"
          ? "Inputs or the AutoMovie SDK changed while validation ran. Run it again."
          : "Inputs changed while the measurement ran. Run it again.",
      };
    await writeReceipt(file, {
      signature,
      outcome,
      ...(check.kind === "validate"
        ? { validationFormat: VALIDATION_RECEIPT_FORMAT }
        : {}),
      ...(measurement === undefined ? {} : { measurement }),
    });
    return { ...outcome, evidence: path.relative(root, file) };
  }
  const recordPath: string = path.resolve(root, check.record);
  if (props.execute && check.capture !== undefined) {
    const signature: string = await props.inputScope.identify(check);
    let serializedRecord: string | undefined;
    try {
      await runCaptureCommand({
        root,
        env: props.env,
        args: check.capture,
        expectedRecord: recordPath,
        write: (): void => {},
        recorded: (_file: string, serialized: string): void => {
          serializedRecord = serialized;
        },
      });
    } catch (error) {
      return {
        state: "failed",
        message: error instanceof Error ? error.message : String(error),
      };
    }
    if (serializedRecord === undefined)
      return {
        state: "failed",
        message: `The configured capture did not complete ${check.record}.`,
      };
    if ((await props.inputScope.identify(check)) !== signature)
      return {
        state: "stale",
        message: "Inputs changed during capture. Run it again.",
        evidence: check.record,
      };
    const recordSha256: string = hashText(serializedRecord);
    const outcome: IOutcome = await inspectProductionCheckCapture(
      check,
      JSON.parse(serializedRecord) as unknown,
      root,
      props.hashMedia,
    );
    if ((await hashFile(recordPath)) !== recordSha256)
      return {
        state: "stale",
        message: "Another capture replaced the record. Refresh it again.",
        evidence: check.record,
      };
    await writeReceipt(file, { signature, outcome, recordSha256 });
    return outcome;
  }

  let recordBytes: Buffer;
  try {
    recordBytes = await fs.readFile(recordPath);
  } catch (error) {
    if (readErrorCode(error) !== "ENOENT") throw error;
    return {
      state: "not-run",
      message: "Capture the scoped subject to write its record.",
      evidence: check.record,
    };
  }
  const record: unknown = parseJson(recordBytes.toString("utf8"));
  if (record === DAMAGED_JSON)
    return damaged(check.record, "Restore its record or refresh this capture.");
  if (retained?.recordSha256 !== undefined) {
    if (
      retained.signature !== (await props.inputScope.identify(check)) ||
      retained.recordSha256 !== hashBytes(recordBytes)
    )
      return {
        state: "stale",
        message:
          "The check, input files or recorded bytes changed. Refresh the capture.",
        evidence: check.record,
      };
  } else {
    const recordedRevision: unknown = (record as { revision?: unknown } | null)
      ?.revision;
    if (
      check.inputs !== undefined ||
      typeof recordedRevision !== "string" ||
      !/^(?:[a-f\d]{40}|[a-f\d]{64})$/u.test(recordedRevision) ||
      (await props.inputScope.checkout()) !==
        (await props.inputScope.project()) ||
      recordedRevision !== props.readRevision()
    )
      return {
        state: "unobserved",
        message:
          "Capture input identity is unknown. Declare the scoped files and refresh through check --run.",
        evidence: check.record,
      };
  }
  return inspectProductionCheckCapture(check, record, root, props.hashMedia);
}

/** Require a reported unit and at least one ordered measurement bound. */
function validMeasurementCriterion(
  check: IAutoMovieProductionCheckMeasurement,
): boolean {
  const { minimum, maximum }: IAutoMovieProductionCheckMeasurement = check;
  return (
    check.unit.trim().length !== 0 &&
    (minimum !== undefined || maximum !== undefined) &&
    (minimum ?? -Infinity) <= (maximum ?? Infinity)
  );
}

/**
 * Derive the status of a measurement under inclusive limits.
 */
function measured(
  check: IAutoMovieProductionCheckMeasurement,
  value: number,
): IOutcome {
  if (!validMeasurementCriterion(check)) return INVALID_MEASUREMENT_OUTCOME;
  const { minimum, maximum }: IAutoMovieProductionCheckMeasurement = check;
  return {
    state:
      value < (minimum ?? -Infinity) || value > (maximum ?? Infinity)
        ? "failed"
        : "passed",
    message: `${value} ${check.unit}. Required ${minimum ?? "−∞"} through ${maximum ?? "∞"} ${check.unit}.`,
  };
}

/**
 * Compact deterministic identity of a serializable definition or receipt key.
 */
function digest(value: unknown): string {
  return hashText(JSON.stringify(value));
}

/**
 * Read a JSON observation, treating only a missing file as unavailable.
 */
async function readJson(file: string): Promise<unknown> {
  try {
    return parseJson(await fs.readFile(file, "utf8"));
  } catch (error) {
    if (readErrorCode(error) === "ENOENT") return undefined;
    throw error;
  }
}

/**
 * Publish the latest receipt and retain independent first-failure bytes.
 */
function parseJson(contents: string): unknown {
  try {
    return JSON.parse(contents) as unknown;
  } catch (error) {
    if (error instanceof SyntaxError) return DAMAGED_JSON;
    throw error;
  }
}

function damaged(evidence: string, recovery: string): IOutcome {
  return {
    state: "unobserved",
    message: `The JSON record is damaged. ${recovery}`,
    evidence,
  };
}

function writeReceipt(file: string, latest: IReceipt): Promise<void> {
  return writeProductionCheckReceipt(
    file,
    `${JSON.stringify(latest)}\n`,
    latest.outcome.state === "failed",
  );
}

interface IRunProductionCheckPlan {
  readonly target: IAutoMovieProductionCheck;
  readonly requirements: readonly string[] | undefined;
}

interface IEvaluateProps {
  readonly root: string;
  readonly env: Readonly<Record<string, string | undefined>>;
  readonly target: string;
  readonly check: IAutoMovieProductionCheck.ICheck;
  readonly execute: boolean;
  readonly inputScope: AutoMovieProductionCheckInputScope;
  readonly measurementSources?: (
    file: string | undefined,
  ) => ReadonlyMap<string, string>;
  readonly hashMedia: (file: string) => Promise<string>;
  readonly readRevision: () => string;
}
