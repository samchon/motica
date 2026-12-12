import {
  IAutoMovieChannel,
  IAutoMovieDrivenDriver,
  type IAutoMovieConstraintError,
  type IAutoMovieSampledChannel,
} from "@automovie/interface";

import { channelKey } from "./channelKey";
import { drivenCurveFindings, prepareEvaluateDrivenCurve } from "./prepareEvaluateDrivenCurve";
import { setChannel } from "./setChannel";

export function prepareApplyDriven(
  d: IAutoMovieDrivenDriver,
): (sampled: Map<string, IAutoMovieSampledChannel>) => void {
  const input = channelKey(d.source);
  const output = channelKey(d.output);
  const evaluate = d.curve !== null && d.curve !== undefined
    ? prepareEvaluateDrivenCurve(d.curve)
    : prepareRemapDriven(d);
  return (sampled): void => {
    validateDrivenOutputChannel(d.output, output, sampled);
    const src = sampled.get(input);
    const source = src === undefined
      ? undefined
      : readDrivenSourceValue(src.value);
    setChannel(sampled, output, d.output, [evaluate(source)]);
  };
}

/** Validate a driven descriptor at its authored profile address. */
export function drivenDriverFindings(
  driver: IAutoMovieDrivenDriver,
  path: string,
): IAutoMovieConstraintError[] {
  const errors: IAutoMovieConstraintError[] = [];
  const output = drivenOutputFinding(driver.output, `${path}.output`);
  if (output !== null) errors.push(output);
  if (driver.curve !== null && driver.curve !== undefined)
    errors.push(...drivenCurveFindings(driver.curve, `${path}.curve`));
  else {
    if (driver.inRange === undefined) errors.push(missingDrivenRange(`${path}.inRange`));
    if (driver.outRange === undefined) errors.push(missingDrivenRange(`${path}.outRange`));
  }
  return errors;
}

/**
 * A driven driver computes ONE scalar (the interface contract: "one scalar
 * channel computed from another"), so its output must be a scalar-width
 * channel. Node TRS channels are rejected outright: composing `[y]` into world
 * matrices downstream is silent NaN poisoning with no violation (#1055). Node
 * `weights` is variable-width, so it is judged by the width actually in play
 * (#1100): an already-sampled multi-morph array must not be narrowed to `[y]`,
 * while a width-1 array (or an unsampled channel, where the driver CREATES the
 * scalar weights exactly as a width-1 clip track would) is the classic
 * single-morph corrective driver and folds into `resolveFrame`'s weights. (A
 * scalar JSON pointer is NOT a remedy for in-engine consumers: pointer channels
 * never fold into node outputs.) Mirrors the width gate `readDrivenSourceValue`
 * applies to the source.
 */
function validateDrivenOutputChannel(
  output: IAutoMovieChannel,
  key: string,
  sampled: Map<string, IAutoMovieSampledChannel>,
): void {
  const finding = drivenOutputFinding(output, "$input.output");
  if (finding !== null) throw new Error(finding.reason);
  if (output.kind === "node") {
    const existing: IAutoMovieSampledChannel | undefined = sampled.get(key);
    if (existing !== undefined && existing.value.length !== 1)
      throw new Error(
        `driven driver output "node:${output.node}:weights" must stay scalar-width, but the sampled weights carry ${existing.value.length} morph targets: a scalar write would silently narrow them`,
      );
  }
}

function drivenOutputFinding(
  output: IAutoMovieChannel,
  path: string,
): IAutoMovieConstraintError | null {
  const reason: string | null = output.kind === "node"
    ? output.path === "weights" ? null
      : `driven driver output must be a scalar channel, but addressed node "${output.node}" ${output.path}; a width-1 write into a TRS channel would NaN-poison the composed world matrices`
    : output.valueType === "scalar" ? null
      : `driven driver output must be a scalar channel, but pointer "${output.pointer}" has valueType "${output.valueType}"`;
  return reason === null ? null : {
    domain: "constraint",
    kind: "type",
    severity: "error",
    path,
    value: output,
    expected: "An output channel carrying one scalar.",
    reason,
    fix: "Wire the driver to scalar weights or a scalar pointer.",
  };
}

function missingDrivenRange(path: string): IAutoMovieConstraintError {
  return {
    domain: "constraint",
    kind: "type",
    severity: "error",
    path,
    value: undefined,
    expected: "A declared pair of range endpoints.",
    reason: "driven driver without a curve requires inRange and outRange",
    fix: "Supply both remap ranges or use a curve.",
  };
}

function readDrivenSourceValue(value: number[]): number {
  validateDrivenSourceValue(value);
  return value[0]!;
}

function validateDrivenSourceValue(value: number[]): void {
  if (value.length !== 1)
    throw new Error(
      `driven driver source value must contain exactly 1 entry, but had ${value.length}`,
    );
}

function prepareRemapDriven(
  d: IAutoMovieDrivenDriver,
): (source: number | undefined) => number {
  const { inRange, outRange }: IAutoMovieDrivenDriver = d;
  if (inRange === undefined || outRange === undefined)
    return (): never => {
      throw new Error(
        missingDrivenRange(inRange === undefined ? "$input.inRange" : "$input.outRange").reason,
      );
    };
  const start = inRange.from;
  const span = inRange.to - start;
  const constant = inRange.to === start;
  const output = outRange.from;
  const change = outRange.to - output;
  const clamp = d.clamp ?? false;
  return (source) => {
    const t = constant ? 0 : ((source ?? start) - start) / span;
    const tc = clamp ? Math.min(1, Math.max(0, t)) : t;
    return output + change * tc;
  };
}
