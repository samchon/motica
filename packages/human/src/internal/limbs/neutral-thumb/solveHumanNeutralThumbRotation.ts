import { humanCalibratedValue } from "../../result/humanCalibratedValue";
import {
  AutoMovieEngineSolidFoot,
  AutoMovieEngineSolidVector,
  AutoMovieEngineViewLoft,
} from "@automovie/engine";
import type {
  AutoMovieMatrix3Tuple,
  AutoMovieVector3Tuple,
  IAutoMovieSolidFoot,
  IAutoMovieSolidSurface,
  IAutoMovieViewLoft,
} from "@automovie/interface";

import { humanConicLoftSource } from "../../conic/conic-loft/humanConicLoftSource";
import { humanThumbAdductionLine } from "../../digit/thumb-adduction/humanThumbAdductionLine";
import { humanSegmentFrameMatrix } from "../../kinematics/segment-frame/humanSegmentFrameMatrix";
import { humanSegmentFrameMultiply } from "../../kinematics/segment-frame/humanSegmentFrameMultiply";
import { humanSegmentFrameMultiplyVector } from "../../kinematics/segment-frame/humanSegmentFrameMultiplyVector";
import { humanSegmentFrameTranspose } from "../../kinematics/segment-frame/humanSegmentFrameTranspose";
import { humanSegmentFrameUnit } from "../../kinematics/segment-frame/humanSegmentFrameUnit";
import type { IHumanNeutralThumbInput } from "./IHumanNeutralThumbInput";
import { humanMinimalArcRotation } from "./humanMinimalArcRotation";

/**
 * Solve the thumb carpometacarpal (CMC) Neutral-0 relative rotation
 * `A_hand^T * R_arc * A_thumb` from continuous thumb and hand conic-loft skins.
 *
 * Mathematical and anatomical basis (`Derived` geometry, `ESTIMATE` tolerances):
 * - Lofts the placed thumb and hand families once to continuous parametric
 *   sheets.
 * - Samples the thumb surface strictly past its metacarpophalangeal joint
 *   (excluding the proximal thenar region, which lies embedded in the hand's
 *   volume at every physiological CMC angle).
 * - For each candidate metacarpal direction scanned along the geodesic from
 *   the reference thumb axis toward the index metacarpal axis
 *   (`humanThumbAdductionLine`), rotates the sampled thumb skin rigidly about
 *   the CMC origin by the minimal roll-preserving turn (`humanMinimalArcRotation`)
 *   and tests every point for signed outward clearance `>= params.clearanceMm`
 *   at its stationary foot (`AutoMovieEngineSolidFoot.of`) on the hand sheet.
 * - Returns the exact relative rotation matrix `A_hand^T * R_arc * A_thumb`.
 *
 * Provisional limitation: clearance is evaluated under rigid-body surface
 * non-penetration without soft-tissue compression or CMC saddle-joint
 * physiological torque equilibrium.
 */
export function solveHumanNeutralThumbRotation(
  input: IHumanNeutralThumbInput,
): AutoMovieMatrix3Tuple {
  const {
    thumbFamily,
    handFamily,
    handFrame,
    thumbFrame,
    landmarks,
    layerPitchMm,
    params,
  }: IHumanNeutralThumbInput = input;

  if (layerPitchMm <= 0)
    throw new Error("neutral thumb solver requires positive layerPitchMm");
  if (params.footToleranceMm <= 0)
    throw new Error("neutral thumb solver requires positive footToleranceMm");
  if (params.clearanceMm < 0)
    throw new Error("neutral thumb solver requires non-negative clearanceMm");
  if (thumbFamily.centres.length < 2 || thumbFamily.knots.length < 2)
    throw new Error(
      "neutral thumb solver requires a thumb family with at least two centres and knots",
    );

  const thumbLoft: IAutoMovieViewLoft.IResult = AutoMovieEngineViewLoft.create(
    humanConicLoftSource(thumbFamily),
  );
  const handLoft: IAutoMovieViewLoft.IResult = AutoMovieEngineViewLoft.create(
    humanConicLoftSource(handFamily),
  );
  const thumbSheet: IAutoMovieSolidSurface | null = thumbLoft.surface;
  const handSheet: IAutoMovieSolidSurface | null = handLoft.surface;
  if (
    thumbSheet?.domain === undefined ||
    handSheet?.domain === undefined ||
    thumbLoft.chain === null ||
    handLoft.chain === null
  )
    throw new Error(
      "neutral thumb solver: thumb or hand family does not loft to a finite chart",
    );

  // Sample thumb skin strictly distal of its MCP joint and proximal of the tip pole.
  const mcpStation: number = Math.hypot(
    ...AutoMovieEngineSolidVector.sub(
      thumbFamily.centres[1]!,
      thumbFamily.centres[0]!,
    ),
  );
  const thumbEnd: number = thumbFamily.knots.at(-1)!;
  const skin: AutoMovieVector3Tuple[] = interiorStations(
    mcpStation,
    thumbEnd,
    layerPitchMm,
  ).flatMap((station: number): AutoMovieVector3Tuple[] =>
    sampleRing(thumbSheet, station, thumbLoft.chain!.samples),
  );

  // Sample hand rings to seed stationary feet and orient outward normals.
  const handPhases: number = handLoft.chain.samples;
  const handStations: number[] = interiorStations(
    handSheet.domain[0],
    handSheet.domain[1],
    layerPitchMm,
  );
  const handRings: AutoMovieVector3Tuple[][] = handStations.map(
    (station: number): AutoMovieVector3Tuple[] =>
      sampleRing(handSheet, station, handPhases),
  );
  const ringCentres: AutoMovieVector3Tuple[] = handRings.map(ringCentroid);

  function violatesClearance(q: AutoMovieVector3Tuple): boolean {
    let bestRing: number = 0;
    let bestPhase: number = 0;
    let leastSq: number = Infinity;
    for (let i: number = 0; i < handRings.length; ++i) {
      const ring: AutoMovieVector3Tuple[] = handRings[i]!;
      for (let j: number = 0; j < ring.length; ++j) {
        const diff: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.sub(
          ring[j]!,
          q,
        );
        const sq: number = AutoMovieEngineSolidVector.dot(diff, diff);
        if (sq < leastSq) {
          leastSq = sq;
          bestRing = i;
          bestPhase = j;
        }
      }
    }
    const foot: IAutoMovieSolidFoot.IFoot | null = AutoMovieEngineSolidFoot.of(
      handSheet!,
      q,
      [handStations[bestRing]!, (2 * Math.PI * bestPhase) / handPhases],
      params.footToleranceMm,
    );
    if (foot === null) return false;
    const jet: IAutoMovieSolidSurface.IJet = humanCalibratedValue(handSheet!.jet(foot.u, foot.v));
    const normal: AutoMovieVector3Tuple = humanSegmentFrameUnit(
      AutoMovieEngineSolidVector.cross(jet.u, jet.v),
    );
    const outward: number =
      AutoMovieEngineSolidVector.dot(
        AutoMovieEngineSolidVector.sub(jet.p, ringCentres[bestRing]!),
        normal,
      ) >= 0
        ? 1
        : -1;
    const signedGap: number =
      outward *
      AutoMovieEngineSolidVector.dot(
        AutoMovieEngineSolidVector.sub(q, jet.p),
        normal,
      );
    return signedGap < params.clearanceMm;
  }

  const joint: AutoMovieVector3Tuple = landmarks.cmcOrigin;
  const ownAxis: AutoMovieVector3Tuple = humanSegmentFrameUnit(
    AutoMovieEngineSolidVector.sub(landmarks.mcpOrigin, joint),
  );
  const indexAxis: AutoMovieVector3Tuple = humanSegmentFrameUnit(
    AutoMovieEngineSolidVector.sub(
      landmarks.indexMcpOrigin,
      landmarks.handOrigin,
    ),
  );

  const { along }: { readonly along: AutoMovieVector3Tuple } =
    humanThumbAdductionLine(
      ownAxis,
      indexAxis,
      (candidate: AutoMovieVector3Tuple): boolean => {
        const turn: AutoMovieMatrix3Tuple = humanMinimalArcRotation(
          ownAxis,
          candidate,
        );
        return skin.every((p: AutoMovieVector3Tuple): boolean => {
          const moved: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.add(
            joint,
            humanSegmentFrameMultiplyVector(
              turn,
              AutoMovieEngineSolidVector.sub(p, joint),
            ),
          );
          return !violatesClearance(moved);
        });
      },
    );

  return humanSegmentFrameMultiply(
    humanSegmentFrameTranspose(humanSegmentFrameMatrix(handFrame)),
    humanSegmentFrameMultiply(
      humanMinimalArcRotation(ownAxis, along),
      humanSegmentFrameMatrix(thumbFrame),
    ),
  );
}

/** Stations strictly inside `(from, to)` separated by at most `pitch`. */
function interiorStations(from: number, to: number, pitch: number): number[] {
  const count: number = Math.max(1, Math.ceil((to - from) / pitch) - 1);
  return Array.from(
    { length: count },
    (_: unknown, k: number): number =>
      from + ((to - from) * (k + 1)) / (count + 1),
  );
}

/** Sample a parametric surface ring uniformly in phase at one station. */
function sampleRing(
  sheet: IAutoMovieSolidSurface,
  station: number,
  phases: number,
): AutoMovieVector3Tuple[] {
  return Array.from(
    { length: phases },
    (_: unknown, m: number): AutoMovieVector3Tuple =>
      humanCalibratedValue(sheet.jet(station, (2 * Math.PI * m) / phases)).p,
  );
}

/** Arithmetic mean of a ring's sampled 3D points. */
function ringCentroid(
  points: readonly AutoMovieVector3Tuple[],
): AutoMovieVector3Tuple {
  return AutoMovieEngineSolidVector.scale(
    points.reduce(
      (
        sum: AutoMovieVector3Tuple,
        p: AutoMovieVector3Tuple,
      ): AutoMovieVector3Tuple => AutoMovieEngineSolidVector.add(sum, p),
      [0, 0, 0],
    ),
    1 / points.length,
  );
}
