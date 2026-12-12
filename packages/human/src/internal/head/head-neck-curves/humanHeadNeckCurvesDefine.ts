import {
  AutoMovieEngineIllinois,
  AutoMovieEngineViewSection,
  AutoMovieEngineViewSectionConic,
} from "@automovie/engine";
import type {
  IAutoMovieCurveLengthMeasurement64,
  IAutoMovieGeometryError,
  IAutoMovieHumanHeadNeckCurves,
  IAutoMovieResult,
  IAutoMovieViewSection,
} from "@automovie/interface";

import { humanResultFailure } from "../../result/humanResultFailure";

/**
 * Prepare only the independently determined normal band; lower-radius closure
 * is a separate request.
 */
export function humanHeadNeckCurvesDefine(
  input: IAutoMovieHumanHeadNeckCurves.IInputs,
  work?: IAutoMovieHumanHeadNeckCurves.IWork,
): IAutoMovieResult<IAutoMovieHumanHeadNeckCurves.IDefinition, IAutoMovieGeometryError, null> {
  const r: number = input.neck.radius;
  const m: number = input.neck.backSlope;
  const h: number = Math.hypot(1, m);
  const yc: number = input.neck.level;
  const back: number =
    input.neck.x + m * (input.base.cervicaleHeight - yc) - input.neck.back;
  if (back <= 0 || r <= 0)
    return humanResultFailure(
      "The neck mean origin has no positive posterior or lateral source support.",
      "neck",
      { back, lateral: r },
      "positive posterior and lateral supports at the original origin",
    );
  const metric: IAutoMovieViewSection.IAxisScale = { x: 1 / h, z: 1 };
  const trials: Map<number, IDefineTrialsEntry> = new Map();
  function normal(
    front: number,
  ): IAutoMovieResult<IDefineTrialsEntry, IAutoMovieGeometryError, null> {
    const previous = trials.get(front);
    if (previous !== undefined) return { success: true, value: previous };
    const extents: IAutoMovieHumanHeadNeckCurves.ISupportExtents = {
      front,
      left: r,
      back,
      right: r,
    };
    const source = section(extents, work);
    if (!source.success) return source;
    const started: number = performance.now();
    const measured = AutoMovieEngineViewSection.measure(source.value, metric);
    if (work !== undefined) {
      work.normalMetric += performance.now() - started;
      work.normalTrials++;
    }
    if (!measured.success) return measured;
    const value = { section: source.value, measured: measured.value };
    trials.set(front, value);
    return { success: true, value };
  }
  const frontLo: number = back;
  let frontHi: number = 2 * r;
  const normalTarget: number = 2 * Math.PI * r;
  let high = normal(frontHi);
  if (!high.success) return high;
  for (let i = 0; high.value.measured.lengthMm < normalTarget && i < 64; i++) {
    frontHi *= 2;
    high = normal(frontHi);
    if (!high.success) return high;
  }
  const low = normal(frontLo);
  if (!low.success) return low;
  if (
    Math.abs(frontHi) === Infinity ||
    low.value.measured.lengthMm > normalTarget ||
    high.value.measured.lengthMm < normalTarget
  )
    return humanResultFailure(
      "The native neck conic has no selected positive anterior-reach bracket.",
      "neck.radius",
      { target: normalTarget, low: low.value.measured.lengthMm, high: high.value.measured.lengthMm },
      "a native circumference bracketed by the admitted anterior supports",
    );
  const refusals: IAutoMovieResult.IFailure<null, IAutoMovieGeometryError>[] = [];
  const solved = AutoMovieEngineIllinois.search(
    (candidate: number): number | null => {
      const trial = normal(candidate);
      if (trial.success) return trial.value.measured.lengthMm - normalTarget;
      refusals.push(trial);
      return null;
    },
    frontLo,
    frontHi,
    128 * Number.EPSILON * normalTarget,
    64,
  );
  if (refusals[0] !== undefined) return refusals[0];
  if (!solved.success || Math.abs(solved.value) === Infinity)
    return humanResultFailure(
      "The native neck conic has no selected anterior-reach root.",
      "neck.radius",
      solved.value,
      "a representable positive anterior support for the measured circumference",
    );
  const front = solved.value;
  const selected = normal(front);
  if (!selected.success) return selected;
  const normalMeasured = selected.value.measured;
  const template = selected.value.section;
  const frontHeight = yc - (m * front) / (h * h);
  const backHeight = yc + (m * back) / (h * h);
  const lower: number = Math.min(frontHeight, backHeight);
  const upper: number = Math.max(frontHeight, backHeight);
  const first: number = Math.min(
    input.bottom - r,
    input.menton - input.spacing,
    input.base.suprasternaleHeight,
    input.base.sideNeckPointHeight,
    input.base.cervicaleHeight,
  );
  const x0: number = input.neck.x;
  if (
    r <= 0 ||
    lower > upper ||
    upper >= input.menton ||
    upper >= input.tragion ||
    input.tragion >= input.crown
  )
    return humanResultFailure(
      "The original neck conic has no usable band below menton.",
      "neck.level",
      { lower, upper, menton: input.menton, tragion: input.tragion, crown: input.crown },
      "a conic band supported below both menton and tragion",
    );
  if (
    Math.abs(normalMeasured.lengthMm - normalTarget) >
    128 * Number.EPSILON * Math.max(normalMeasured.lengthMm, normalTarget)
  )
    return humanResultFailure(
      "The selected original neck conic failed its circumference residual.",
      "neck.radius",
      { length: normalMeasured.lengthMm, target: normalTarget },
      "a native circumference within the original residual tolerance",
    );

  return {
    success: true,
    value: {
      input,
      template,
      bottom: first,
      band: [lower, upper],
      planeOrigin: [x0, yc, 0],
      planeNormal: [m / h, 1 / h, 0],
      lateral: r,
      extents: { front, left: r, back, right: r },
      normalMeasured,
      slope: m,
    },
  };
}

/** Prepare the actual native conic, including its shared-curvature ends. */
function section(
  supports: IAutoMovieHumanHeadNeckCurves.ISupportExtents,
  work?: IAutoMovieHumanHeadNeckCurves.IWork,
): IAutoMovieResult<IAutoMovieViewSection.ISection, IAutoMovieGeometryError, null> {
  const started: number = performance.now();
  const value: IAutoMovieViewSection.ISection =
    AutoMovieEngineViewSection.bare(
      { extents: [supports.front, supports.left, supports.back, supports.right] },
      [
        AutoMovieEngineViewSection.ELLIPSE,
        AutoMovieEngineViewSection.ELLIPSE,
        AutoMovieEngineViewSection.ELLIPSE,
        AutoMovieEngineViewSection.ELLIPSE,
      ],
    );
  const prepared: number = performance.now();
  const fault: string | null =
    AutoMovieEngineViewSectionConic.geometryFault(value);
  if (work !== undefined) {
    work.normalSection += prepared - started;
    work.normalAdmission += performance.now() - prepared;
  }
  return fault === null
    ? { success: true, value }
    : humanResultFailure(fault, "neck.extents", supports, "an admitted original conic section", "construction");
}

interface IDefineTrialsEntry {
  section: IAutoMovieViewSection.ISection;
  measured: IAutoMovieCurveLengthMeasurement64;
}
