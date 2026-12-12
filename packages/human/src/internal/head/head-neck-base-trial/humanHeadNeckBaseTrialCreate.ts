import {
  AutoMovieEngineCurve,
  AutoMovieEngineNativeCoordinate,
  AutoMovieEngineViewOutline,
  AutoMovieEngineViewOutlineRead,
  AutoMovieEngineViewSection,
} from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieGeometryError,
  IAutoMovieHumanHeadNeckBaseTrial,
  IAutoMovieHumanHeadNeckCurves,
  IAutoMovieHumanHeadNeckScalars,
  IAutoMovieMeasureCurveLength64,
  IAutoMovieResult,
  IAutoMovieViewOutline,
  IAutoMovieViewPart,
  IAutoMovieViewSection,
} from "@automovie/interface";

import { humanHeadNeckScalarsHeight } from "../head-neck-scalars/humanHeadNeckScalarsHeight";
import { humanHeadNeckBaseTrialPrepareNative } from "./humanHeadNeckBaseTrialPrepareNative";
import { humanResultFailure } from "../../result/humanResultFailure";

/**
 * ISO 8559-1 3.1.7 identifies an anterior trapezius border, not a fixed
 * polar angle. IEEE's 2021 Landmarking for Product Development report,
 * Table 5 and section 4.21, uses an AP-depth quarter as a manual starting
 * location together with greatest width and the neck/shoulder inflection.
 * Here the posterior quarter-depth plane is a declared caliper proxy;
 * its posterior orientation is an authoring choice, not the report's
 * specified direction or a measured clinical landmark. Actual greatest
 * width, ridge anatomy and whole path still require observation.
 * The plane intersects this same native family at the public side height.
 * No f1 tape residual, reference coordinate or finished curve chooses it.
 *
 * @evidence contracts/common.md#principled-implementation Intersects a declared AP plane with the same original native section, authors that trial's height spans, and measures their full physical derivative through the existing engine GL8 owner.
 * @evidence contracts/common.md#clear-and-simple-design One trial returns its radius, shared centre, height, actual named points and integral; no emitted geometry or second neck source supplies them.
 * @evidence contracts/common.md#prohibited-implementation-shortcuts Retains native inverse/admission, actual scalar jets and original parameters without a reference fit, finite difference, forced phase, altered target or failed-source fallback.
 * @evidence contracts/common.md#meaningful-documentation Separates the report's starting-location guidance, the chosen posterior orientation and unverified clinical width/inflection correspondence; numerical readings are not tape-contact certificates.
 * @evidence contracts/performance.md#efficient-algorithms One bounded native inverse and at most60 preimage steps per crossed scalar knot precede fixed engine K/2K quadrature on actual native-piece, height-span and radius-preimage boundaries.
 * @evidence contracts/performance.md#reuse-equivalent-work Reuses the caller's admitted template and prepared invariant centre, preparing radius and height once for this trial; only exact-theta native data on unchanged fixed intervals can be reused, while varying phase/height/world data never crosses radius trials.
 * @evidence contracts/performance.md#bound-retention-and-release-resources Preparations and callbacks end with the synchronous measurement; only numeric declarations, four points and small integral metadata return.
 */
export function humanHeadNeckBaseTrialCreate(
  input: IAutoMovieHumanHeadNeckCurves.IInputs,
  family: IAutoMovieHumanHeadNeckScalars.IOutput,
  template: IAutoMovieViewSection.ISection,
  extents: IAutoMovieHumanHeadNeckCurves.ISupportExtents,
  base: number,
  work?: IAutoMovieHumanHeadNeckCurves.IWork,
  sharedPolar?: IAutoMovieHumanHeadNeckBaseTrial.IPolar,
): IAutoMovieResult<IAutoMovieHumanHeadNeckBaseTrial.IOutput, IAutoMovieGeometryError, null> {
  const radius: IAutoMovieViewPart.IOutline = family.radius(base);
  const centre: IAutoMovieViewPart.IOutline = family.centre;
  const preparedRadius = AutoMovieEngineViewOutline.create(radius);
  if (!preparedRadius.success) return preparedRadius;
  const radial = preparedRadius.value;
  const axis: IAutoMovieViewOutline.IOutline = family.preparedCentre;
  const r: number = input.neck.radius;
  const frontY: number = input.base.suprasternaleHeight;
  const backY: number = input.base.cervicaleHeight;
  const sideY: number = input.base.sideNeckPointHeight;
  const frontCentre = read(axis, frontY);
  if (!frontCentre.success) return frontCentre;
  const frontRadius = read(radial, frontY);
  if (!frontRadius.success) return frontRadius;
  const backCentre = read(axis, backY);
  if (!backCentre.success) return backCentre;
  const backRadius = read(radial, backY);
  if (!backRadius.success) return backRadius;
  const frontX: number = frontCentre.value.value + (frontRadius.value.value * extents.front) / r;
  const backX: number = backCentre.value.value - (backRadius.value.value * extents.back) / r;
  const sideX: number = backX + (frontX - backX) / 4;
  const sideRadius = read(radial, sideY);
  if (!sideRadius.success) return sideRadius;
  const sideCentre = read(axis, sideY);
  if (!sideCentre.success) return sideCentre;
  const q: number = sideRadius.value.value / r;
  const located =
    AutoMovieEngineNativeCoordinate.locate(
      {
        extents: [
          q * extents.front,
          q * extents.left,
          q * extents.back,
          q * extents.right,
        ],
        shoulders: [
          AutoMovieEngineViewSection.ELLIPSE,
          AutoMovieEngineViewSection.ELLIPSE,
          AutoMovieEngineViewSection.ELLIPSE,
          AutoMovieEngineViewSection.ELLIPSE,
        ],
      },
      0,
      1,
      sideX - sideCentre.value.value,
    );
  if (!located.success) return { ...located, value: null };
  const height: IAutoMovieViewPart.IOutline =
    humanHeadNeckScalarsHeight(input, located.value.phase);
  const preparedHeight = AutoMovieEngineViewOutline.create(height);
  if (!preparedHeight.success) return preparedHeight;
  const native: IAutoMovieHumanHeadNeckBaseTrial.IPolar =
    sharedPolar ?? humanHeadNeckBaseTrialPrepareNative(template, work);

  // Only actual rational-piece joins belong to the source partition.
  // The template's observation knots refine inspection/native quadrature;
  // they neither define this polar path nor replace its K4/K8 check.
  const fixed: Set<number> = new Set(
    native.boundaries.map(
      (angle: number): number => family.clock * (angle / (2 * Math.PI)),
    ),
  );
  const cuts: number[] = height.knots.map(
    (knot: IAutoMovieViewPart.IKnot): number => knot.station,
  );
  cuts.push(...fixed);

  // Each trial has different height spans. Split at the actual radius-knot
  // numerical preimages, not a previous radius's quadrature population.
  for (let i: number = 0; i + 1 < height.knots.length; i++) {
    const a: IAutoMovieViewPart.IKnot = height.knots[i]!;
    const b: IAutoMovieViewPart.IKnot = height.knots[i + 1]!;
    for (const knot of radius.knots) {
      const y: number = knot.station;
      if (y <= Math.min(a.value, b.value) || y >= Math.max(a.value, b.value))
        continue;
      let lo: number = a.station;
      let hi: number = b.station;
      for (let k: number = 0; k < 60; k++) {
        const middle: number = (lo + hi) / 2;
        if (middle === lo || middle === hi) break;
        const heightAt = read(preparedHeight.value, middle);
        if (!heightAt.success) return heightAt;
        if (heightAt.value.value < y === a.value < b.value)
          lo = middle;
        else hi = middle;
      }
      cuts.push((lo + hi) / 2);
    }
  }
  const partition: number[] = [...new Set(cuts)].sort(
    (a: number, b: number): number => a - b,
  );
  const turn: number = (2 * Math.PI) / family.clock;
  if (work !== undefined) work.baseMeasurements++;
  const measured = AutoMovieEngineCurve.measureCurveLength64(
      partition
        .slice(1)
        .map(
          (
            end: number,
            i: number,
          ): IAutoMovieMeasureCurveLength64.ICheckedPiece<IAutoMovieGeometryError> => ({
            domain: { start: partition[i]!, end },
            derivative(s: number): IAutoMovieResult<AutoMovieVector3Tuple, IAutoMovieGeometryError, null> {
              if (work !== undefined) {
                work.baseFixedQueries++;
                work.baseRadiusQueries++;
              }
              const heightAt = read(preparedHeight.value, s);
              if (!heightAt.success) return heightAt;
              const y = heightAt.value;
              const radius = read(radial, y.value);
              if (!radius.success) return radius;
              const radiusAt = radius.value;
              const centre = read(axis, y.value);
              if (!centre.success) return centre;
              const origin = centre.value;
              const theta: number = (2 * Math.PI * s) / family.clock;
              const polar: IAutoMovieHumanHeadNeckBaseTrial.IPolarReading =
                native.at(theta, fixed.has(partition[i]!) && fixed.has(end));
              const jet: IAutoMovieHumanHeadNeckBaseTrial.IPolarReading["jet"] =
                polar.jet;
              const u: number = jet[0] * polar.cos;
              const v: number = jet[0] * polar.sin;
              const du: number = jet[1] * polar.cos - jet[0] * polar.sin;
              const dv: number = jet[1] * polar.sin + jet[0] * polar.cos;
              const dy: number = y.stationJet![0];
              const q: number = radiusAt.value / r;
              const dq: number = (radiusAt.stationJet![0] * dy) / r;
              return {
                success: true,
                value: [
                  origin.stationJet![0] * dy + dq * u + q * du * turn,
                  dy,
                  dq * v + q * dv * turn,
                ],
              };
            },
          }),
        ),
      4,
      true,
    );
  if (!measured.success) return measured;
  const points: AutoMovieVector3Tuple[] = [];
  for (const knot of height.knots.slice(0, 4)) {
    const theta: number = (2 * Math.PI * knot.station) / family.clock;
    const radius = read(radial, knot.value);
    if (!radius.success) return radius;
    const centre = read(axis, knot.value);
    if (!centre.success) return centre;
    const rho: number = (radius.value.value / r) *
      AutoMovieEngineViewSection.radius(template, theta)[0];
    points.push([
      centre.value.value + rho * Math.cos(theta),
      knot.value,
      rho * Math.sin(theta),
    ]);
  }
  const polygon: number = points.reduce(
    (sum: number, point: AutoMovieVector3Tuple, i: number): number =>
      sum +
      Math.hypot(
        ...point.map(
          (value: number, k: number): number =>
            value - points[(i + 1) % points.length]![k]!,
        ),
      ),
    0,
  );
  return {
    success: true,
    value: {
      radius,
      centre,
      height,
      sidePhase: located.value.phase,
      measured: measured.value,
      points,
      polygon,
    },
  };
}

/**
 * Read the actual regular physical/clock jet, including a valid zero derivative.
 */
function read(
  outline: IAutoMovieViewOutline.IOutline,
  station: number,
): IAutoMovieResult<IAutoMovieViewOutline.IReading, IAutoMovieGeometryError, null> {
  const outcome = AutoMovieEngineViewOutlineRead.at(outline, station);
  if (!outcome.success) return outcome;
  if (outcome.value.stationJet === null)
    return humanResultFailure(
      "The original neck path has no regular physical derivative.",
      "station",
      station,
      "a station admitting regular physical derivatives",
    );
  return outcome;
}
