import { humanCalibratedValue } from "../../result/humanCalibratedValue";
import { humanCalibratedSection } from "../../result/humanCalibratedSection";
import {
  AutoMovieEngineLoftViewFullSource,
  AutoMovieEngineMath,
} from "@automovie/engine";
import type {
  IAutoMovieLoftViewFullSource,
  IAutoMovieViewPart,
} from "@automovie/interface";

import { AutoMovieHumanNativeScaleProfile as Profile } from "../../../generation/AutoMovieHumanNativeScaleProfile";
import { AutoMovieHumanNativeSourceLaw } from "../../../generation/AutoMovieHumanNativeSourceLaw";
import type { IHumanThighSeparationParams } from "./IHumanThighSeparationParams";
import { humanSmoothPositiveJet } from "./humanSmoothPositiveJet";

/**
 * Translate opposing proximal thigh conic sections laterally in-plane so both
 * medial walls clear the bilateral median plane by at least `params.clearanceMm`.
 *
 * Mathematical and anatomical basis:
 * - Medial support at each proximal station is measured directly on the
 *   complete lofted surface (wall plus reliefs) by uniform angular sampling
 *   followed by bracketed 1D minimization (`Derived`).
 * - Required breadth-axis translation `(clearanceMm - medialZ) / |v_z|` is
 *   interpolated across stations by a C2 cubic spline and composed with the
 *   C2 quartic positive rectifier `humanSmoothPositiveJet` via the chain rule
 *   (`(f o g)' = f'(g) g'`, `(f o g)'' = f''(g) (g')^2 + f'(g) g''`).
 * - Pure in-plane section translation keeps each cross-section's width, depth,
 *   and perimeter invariant and leaves the placed femoral axis fixed (`Derived`).
 *
 * Provisional status: single-clearance rigid translation (`ESTIMATE` clearance
 * parameter) without deformable soft-tissue contact flattening.
 *
 * @param left Positive-side (+Z) leg loft source.
 * @param right Negative-side (-Z) mirrored leg loft source.
 * @param kneeStation Upper distal station bound (e.g., knee site), mm.
 * @param params Injectable clearance and C2 smoothing parameters.
 * @returns Separated `[left, right]` sources, or unchanged inputs when already clear.
 */
export function separateHumanThighSections(
  left: IAutoMovieViewPart,
  right: IAutoMovieViewPart,
  kneeStation: number,
  params: IHumanThighSeparationParams,
): [IAutoMovieViewPart, IAutoMovieViewPart] {
  if (params.clearanceMm <= 0)
    throw new Error("thigh separation clearance must be positive");
  if (params.smoothingRadiusMm <= 0)
    throw new Error("thigh separation smoothing radius must be positive");
  if (!Number.isInteger(params.angularSamples) || params.angularSamples < 8)
    throw new Error("thigh separation angularSamples must be an integer >= 8");
  if (params.refinementTolerance <= 0)
    throw new Error("thigh separation refinementTolerance must be positive");

  const read: IAutoMovieLoftViewFullSource.IReader =
    humanCalibratedValue(AutoMovieEngineLoftViewFullSource.create(left));
  const stations: number[] = left.side.positive.knots
    .map(({ station }: IAutoMovieViewPart.IKnot): number => station)
    .filter((s: number): boolean => s >= read.domain[0] && s <= kneeStation);
  if (stations.length < 2) return [left, right];

  const gaps: number[] = [];
  for (const s of stations) {
    const lateral: number = Math.abs(left.axis.at(s).v[2]);
    if (lateral === 0) return [left, right];
    gaps.push(
      (params.clearanceMm - measureMedialSupport(read, s, params)) / lateral,
    );
  }
  if (
    gaps.every((gap: number): boolean => gap <= 0) ||
    gaps.at(-1)! > -params.smoothingRadiusMm
  )
    return [left, right];

  const reach: Profile.ICentre = Profile.centre(
    stations,
    stations.map((): number => 0),
    gaps,
  );
  return [translateSide(left, 1), translateSide(right, -1)];

  function translateSide(
    part: IAutoMovieViewPart,
    side: 1 | -1,
  ): IAutoMovieViewPart {
    const sign: number = Math.sign(side * part.axis.at(stations[0]!).v[2]);
    return AutoMovieHumanNativeSourceLaw.translate(part, {
      breaks: reach.breaks,
      jet: (station: number): Profile.IJet => {
        if (station >= stations.at(-1)!)
          return { value: [0, 0], first: [0, 0], second: [0, 0] };
        const sample: Profile.IJet = reach.jet(station);
        const [offset, slope, bend]: [number, number, number] =
          humanSmoothPositiveJet(sample.value[1], params.smoothingRadiusMm);
        const first: number = sample.first[1];
        return {
          value: [0, sign * offset],
          first: [0, sign * slope * first],
          second: [
            0,
            sign * (bend * first * first + slope * sample.second[1]),
          ],
        };
      },
    });
  }
}

/** Locate the minimum world Z coordinate of a positive-side section ring. */
function measureMedialSupport(
  source: IAutoMovieLoftViewFullSource.IReader,
  station: number,
  params: IHumanThighSeparationParams,
): number {
  const count: number = params.angularSamples;
  const step: number = (2 * Math.PI) / count;
  const point: (phase: number) => readonly number[] = humanCalibratedSection(source.pointAt(station));
  function at(phase: number): number {
    return point(phase)[2]!;
  }
  let clock: number = 0;
  let low: number = at(0);
  for (let i: number = 1; i < count; ++i) {
    const z: number = at(i * step);
    if (z < low) [clock, low] = [i * step, z];
  }
  const refined: ReturnType<typeof AutoMovieEngineMath.bracketedMinimum> =
    AutoMovieEngineMath.bracketedMinimum(
      at,
      clock - step,
      clock + step,
      params.refinementTolerance,
    );
  return Math.min(low, refined.value);
}
