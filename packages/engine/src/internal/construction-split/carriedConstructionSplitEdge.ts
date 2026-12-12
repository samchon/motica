import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type {
  IAutoMovieResult,
  AutoMovieVector3Tuple,
  IAutoMovieConstructionBandEdge,
  IAutoMovieConstructionPortField,
  IAutoMovieConstructionSkinCut,
  IAutoMovieSolidSurface,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { AutoMovieEngineSolidVector } from "../../geometry/AutoMovieEngineSolidVector";
import { periodicConstructionPortField } from "../construction-port/periodicConstructionPortField";
import { invertConstructionRailPhase } from "../solid-construction/invertConstructionRailPhase";
import { carrySurfaceConstructionSplitEdge } from "./carrySurfaceConstructionSplitEdge";

export function carriedConstructionSplitEdge(
  strip: IAutoMovieSolidSurface,
  length: number,
  child: IAutoMovieSolidSurface,
  rail: IAutoMovieConstructionSkinCut.ICut["at"],
  childPhases: readonly number[],
  start?: IAutoMovieConstructionBandEdge.Loop,
): IAutoMovieResult<IAutoMovieConstructionBandEdge, IAutoMovieGeometryError, null> {
  const n: number = childPhases.length;
  const turn: number = 2 * Math.PI;
  const sense: number = Math.sign(childPhases[n - 1]! - childPhases[0]!);
  const delta: IAutoMovieConstructionPortField.IField = periodicConstructionPortField(
    childPhases.map(
      (phase: number, k: number): number => phase - (sense * turn * k) / n,
    ),
  );
  if (
    !(
      sense !== 0 &&
      (sense > 0 ? 1 + delta.slopes[0] > 0 : 1 - delta.slopes[1] > 0)
    )
  )
    return refuseGeometry("construction", "the child's phase between the band's columns does not advance with its clock");

  /** Read the child's rail point at a band clock with two derivatives. */
  function edge(c: number): ReturnType<IAutoMovieConstructionBandEdge.Loop> {
    const [phaseCorrection, correctionFirst, correctionSecond] = delta.at(c);
    const chi: number = sense * c + phaseCorrection;
    const chi1: number = sense + correctionFirst;
    const chi2: number = correctionSecond;
    const root = rail(chi);
    if (!root.success) return root;
    const { station: r, first: r1, second: r2 } = root.value;
    const sampled = child.jet(r, chi);
    if (!sampled.success) return sampled;
    const j: IAutoMovieSolidSurface.IJet = sampled.value;
    const along: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.combine([
      [r1, j.u],
      [1, j.v],
    ]);
    const bend: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.combine([
      [r1 * r1, j.uu],
      [2 * r1, j.uv],
      [1, j.vv],
      [r2, j.u],
    ]);
    return { ...sampled, value: {
      p: j.p,
      d1: AutoMovieEngineSolidVector.combine([[chi1, along]]),
      d2: AutoMovieEngineSolidVector.combine([
        [chi1 * chi1, bend],
        [chi2, along],
      ]),
    } };
  }
  function phaseValue(c: number): number {
    return sense * c + delta.at(c)[0];
  }
  const value: IAutoMovieConstructionBandEdge = {
    surface: carrySurfaceConstructionSplitEdge(strip, length, edge, start),
    rail(c: number): ReturnType<IAutoMovieConstructionBandEdge["rail"]> {
      const chi: number = phaseValue(c);
      const root = rail(chi);
      return root.success ? { ...root, value: { u: root.value.station, v: chi } } : root;
    },
    clock: (target: number): number =>
      invertConstructionRailPhase(phaseValue, sense, turn, target),
  };
  return { success: true, value };
}
