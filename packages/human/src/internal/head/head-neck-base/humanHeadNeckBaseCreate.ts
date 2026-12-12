import {
  AutoMovieEngineIllinois,
  AutoMovieEngineViewOutlineRead,
} from "@automovie/engine";
import type {
  IAutoMovieCurveDomain,
  IAutoMovieGeometryError,
  IAutoMovieHumanHeadNeckBase,
  IAutoMovieHumanHeadNeckBaseTrial,
  IAutoMovieHumanHeadNeckCurves,
  IAutoMovieHumanHeadNeckScalars,
  IAutoMovieResult,
  IAutoMovieViewSection,
} from "@automovie/interface";

import { humanHeadNeckBaseTrialCreate } from "../head-neck-base-trial/humanHeadNeckBaseTrialCreate";
import { humanHeadNeckBaseTrialPrepareNative } from "../head-neck-base-trial/humanHeadNeckBaseTrialPrepareNative";
import { humanHeadNeckScalarsAxis } from "../head-neck-scalars/humanHeadNeckScalarsAxis";
import { humanHeadNeckScalarsCreate } from "../head-neck-scalars/humanHeadNeckScalarsCreate";
import { humanResultFailure } from "../../result/humanResultFailure";

/**
 * Each trial owns its actual side phase, height partition and complete
 * original GL8 K/2K integral. This family has no asserted convexity or
 * monotonicity in radius. A bounded interior search selects an observed
 * finite sign bracket; Illinois then retains that bracket. Failure to find
 * one is a search refusal, not a proof that no admissible root exists. The
 * selected numeric declarations must meet the original 128eps residual.
 *
 * @evidence contracts/common.md#principled-implementation Selects a positive original-radius branch using exact scalar-basis reach inequalities, actual full trial integrals and the existing bracketed Illinois owner; no convexity of the changed path is assumed.
 * @evidence contracts/common.md#clear-and-simple-design Scalar definitions, complete trial evaluation and bounded branch selection have separate owners; the output is the selected actual numeric source.
 * @evidence contracts/common.md#prohibited-implementation-shortcuts Does not move public heights/tapes, choose a phase from the tape residual, clamp values, fit samples or replace refusal with a prior source.
 * @evidence contracts/common.md#meaningful-documentation Distinguishes finite search exhaustion, positive native reach, computed residual and named-polygon necessity from anatomical validity or global root absence.
 * @evidence contracts/performance.md#efficient-algorithms One initial trial, at most128 additional interior samples and64 Illinois iterations request bounded engine quadrature; domain inequalities read a fixed number of original scalar values.
 * @evidence contracts/performance.md#reuse-equivalent-work Shares immutable scalar bases/centre and exact-theta native data on unchanged fixed intervals; the trial Map reuses only the identical radius's complete numeric phase/partition result.
 * @evidence contracts/performance.md#bound-retention-and-release-resources The bounded call-local Map retains small numeric declarations and measurements, never quadrature populations, callbacks, meshes or global resources.
 */
export function humanHeadNeckBaseCreate(
  input: IAutoMovieHumanHeadNeckCurves.IInputs,
  template: IAutoMovieViewSection.ISection,
  extents: IAutoMovieHumanHeadNeckCurves.ISupportExtents,
  first: number,
  lower: number,
  upper: number,
  work?: IAutoMovieHumanHeadNeckCurves.IWork,
): IAutoMovieResult<IAutoMovieHumanHeadNeckBase.IOutput, IAutoMovieGeometryError, null> {
  const family: IAutoMovieHumanHeadNeckScalars.IOutput =
    humanHeadNeckScalarsCreate(input, first, lower, upper);
  const target: number = family.clock;
  const polar: IAutoMovieHumanHeadNeckBaseTrial.IPolar =
    humanHeadNeckBaseTrialPrepareNative(template, work);
  const named: number[] = [
    input.base.suprasternaleHeight,
    input.base.sideNeckPointHeight,
    input.base.cervicaleHeight,
  ];
  const necessary: number = 2 * (Math.max(...named) - Math.min(...named));
  if (
    necessary - target > 128 * Number.EPSILON * Math.max(necessary, target)
  )
    return humanResultFailure(
      "The neck base tape is shorter than its named heights require.",
      "base.girth",
      { target, necessary, named },
      "a tape at least as long as the named-height lower bound",
    );
  const range = admissible(input, family, extents);
  if (!range.success) return range;
  const domain = range.value;
  const prior: number = input.neck.radius;
  const start: number =
    prior > domain.start && prior < domain.end
      ? prior
      : domain.end !== Infinity
        ? (domain.start + domain.end) / 2
        : domain.start + prior;
  const retained: Map<number, IAutoMovieHumanHeadNeckBaseTrial.IOutput> =
    new Map();

  /**
   * Reuse only the identical radius and all its actual dependent
   * declarations.
   */
  function at(base: number): IAutoMovieResult<IAutoMovieHumanHeadNeckBaseTrial.IOutput, IAutoMovieGeometryError, null> {
    if (base <= domain.start || base >= domain.end)
      return humanResultFailure(
        "The neck base trial is outside the native-side domain.",
        "base.radius",
        base,
        "a radius inside the open positive native-side domain",
      );
    const previous: IAutoMovieHumanHeadNeckBaseTrial.IOutput | undefined =
      retained.get(base);
    if (previous !== undefined) return { success: true, value: previous };
    const trial = humanHeadNeckBaseTrialCreate(
      input,
      family,
      template,
      extents,
      base,
      work,
      polar,
    );
    if (trial.success) retained.set(base, trial.value);
    return trial;
  }
  const allowance: number = 128 * Number.EPSILON * target;
  const started = at(start);
  if (!started.success) return started;
  let selected: number | null =
    Math.abs(started.value.measured.lengthMm - target) <= allowance ? start : null;
  let bracket: IAutoMovieCurveDomain | null = null;
  for (
    let step: number = 1;
    selected === null && bracket === null && step <= 64;
    step++
  ) {
    const fraction: number = 2 ** -step;
    const candidates: number[] = [
      domain.start + (start - domain.start) * fraction,
      domain.end !== Infinity
        ? domain.end - (domain.end - start) * fraction
        : start * 2 ** step,
    ];
    for (const candidate of candidates) {
      if (
        candidate <= domain.start || candidate >= domain.end ||
        retained.has(candidate)
      )
        continue;
      const trial = at(candidate);
      if (!trial.success) return trial;
      const residual = trial.value.measured.lengthMm - target;
      if (Math.abs(residual) <= allowance) {
        selected = candidate;
        break;
      }
      const radii: number[] = [...retained.keys()].sort(
        (a: number, b: number): number => a - b,
      );
      const index: number = radii.indexOf(candidate);
      for (const other of [radii[index - 1], radii[index + 1]]) {
        if (
          other !== undefined &&
          Math.sign(retained.get(other)!.measured.lengthMm - target) !==
            Math.sign(residual)
        ) {
          bracket = { start: Math.min(candidate, other), end: Math.max(candidate, other) };
          break;
        }
      }
      if (bracket !== null) break;
    }
  }
  if (selected === null && bracket !== null) {
    const refused: IAutoMovieResult.IFailure<null, IAutoMovieGeometryError>[] = [];
    const search = AutoMovieEngineIllinois.search(
      (radius: number): number | null => {
        const trial = at(radius);
        if (trial.success) return trial.value.measured.lengthMm - target;
        refused.push(trial);
        return null;
      },
      bracket.start,
      bracket.end,
      allowance,
      64,
    );
    if (refused[0] !== undefined) return refused[0];
    if (search.success) selected = search.value;
  }
  if (selected === null)
    return humanResultFailure(
      "No sampled positive-radius bracket was selected.",
      "base.girth",
      {
        target,
        domain,
        samples: [...retained].map(([base, trial]) => ({
          base,
          phase: trial.sidePhase,
          length: trial.measured.lengthMm,
        })),
      },
      "a tape bracketed by admitted positive-radius measurements",
    );
  const found = at(selected);
  if (!found.success) return found;
  const trial = found.value;
  const admitted: number =
    128 * Number.EPSILON * Math.max(target, trial.measured.lengthMm);
  const residual = trial.measured.lengthMm - target;
  if (Math.abs(residual) > admitted)
    return humanResultFailure(
      "The selected radius did not meet the neck base tape residual allowance.",
      "base.radius",
      { radius: selected, residual, allowance: admitted },
      "a radius whose original tape measurement meets the residual allowance",
    );
  if (trial.polygon - target > admitted)
    return humanResultFailure(
      "The selected named-point polygon is longer than the tape.",
      "base.girth",
      { polygon: trial.polygon, target, allowance: admitted },
      "a tape that reaches around the selected named points",
    );
  return {
    success: true,
    value: {
      radius: trial.radius,
      centre: trial.centre,
      height: trial.height,
      baseClock: target,
      baseRadius: selected,
      measured: trial.measured,
      baseLandmarkPolygon: {
        fixed: null,
        selected: trial.polygon,
        frontBack:
          2 *
          Math.hypot(
            ...trial.points[0]!.map(
              (value: number, i: number): number =>
                value - trial.points[2]![i]!,
            ),
          ),
        points: trial.points,
      },
    },
  };
}

/**
 * Exact scalar-basis inequalities keep the side AP target strictly inside the
 * positive native half. They restrict numerical trial admission, not a tape's
 * value or anatomical validity. Actual native admission still runs.
 */
function admissible(
  input: IAutoMovieHumanHeadNeckCurves.IInputs,
  family: IAutoMovieHumanHeadNeckScalars.IOutput,
  extents: IAutoMovieHumanHeadNeckCurves.ISupportExtents,
): IAutoMovieResult<IAutoMovieCurveDomain, IAutoMovieGeometryError, null> {
  const r: number = input.neck.radius;
  const axis: IAutoMovieHumanHeadNeckScalars.IAxis =
    humanHeadNeckScalarsAxis(input.neck);
  const front: number = input.base.suprasternaleHeight;
  const back: number = input.base.cervicaleHeight;
  const side: number = input.base.sideNeckPointHeight;
  const backConstant = AutoMovieEngineViewOutlineRead.value(family.constant, back);
  if (!backConstant.success) return backConstant;
  const frontConstant = AutoMovieEngineViewOutlineRead.value(family.constant, front);
  if (!frontConstant.success) return frontConstant;
  const backBasis = AutoMovieEngineViewOutlineRead.value(family.basis, back);
  if (!backBasis.success) return backBasis;
  const frontBasis = AutoMovieEngineViewOutlineRead.value(family.basis, front);
  if (!frontBasis.success) return frontBasis;
  const sideConstant = AutoMovieEngineViewOutlineRead.value(family.constant, side);
  if (!sideConstant.success) return sideConstant;
  const sideBasis = AutoMovieEngineViewOutlineRead.value(family.basis, side);
  if (!sideBasis.success) return sideBasis;
  const t0: number =
    0.75 *
      (axis.point(back)[0] -
        (extents.back * backConstant.value) / r) +
    0.25 *
      (axis.point(front)[0] +
        (extents.front * frontConstant.value) / r) -
    axis.point(side)[0];
  const t1: number =
    (-0.75 * extents.back * backBasis.value +
      0.25 * extents.front * frontBasis.value) /
    r;
  const c = sideConstant.value;
  const b = sideBasis.value;
  let lo: number = 0;
  let hi: number = Infinity;
  for (const { constant, coefficient } of [
    { constant: c, coefficient: b },
    { constant: t0 + (extents.back * c) / r, coefficient: t1 + (extents.back * b) / r },
    { constant: (extents.front * c) / r - t0, coefficient: (extents.front * b) / r - t1 },
  ]) {
    if (coefficient > 0) lo = Math.max(lo, -constant / coefficient);
    else if (coefficient < 0) hi = Math.min(hi, -constant / coefficient);
    else if (constant <= 0)
      return humanResultFailure(
        "The neck side plane has no positive native reach.",
        "base.sideNeckPointHeight",
        side,
        "a side height whose AP plane reaches the positive native half",
      );
  }
  return Math.abs(lo) === Infinity || hi <= lo
    ? humanResultFailure(
        "The neck side plane has no open positive-radius domain.",
        "base.radius",
        { start: lo, end: hi },
        "an open positive-radius domain for the native support",
      )
    : { success: true, value: { start: lo, end: hi } };
}
