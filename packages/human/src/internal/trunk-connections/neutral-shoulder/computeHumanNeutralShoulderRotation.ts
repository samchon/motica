import { humanCalibratedSection } from "../../result/humanCalibratedSection";
import {
  AutoMovieEngineLoftPoint,
  AutoMovieEngineSolidVector,
} from "@automovie/engine";
import type {
  AutoMovieMatrix3Tuple,
  AutoMovieVector3Tuple,
  IAutoMovieHumanConicLoft,
  IAutoMovieHumanSegmentFrame,
  IAutoMovieViewLoft,
} from "@automovie/interface";

import { humanConicLoftCreate } from "../../conic/conic-loft/humanConicLoftCreate";
import { humanSegmentFrameAbout } from "../../kinematics/segment-frame/humanSegmentFrameAbout";
import { humanSegmentFrameMatrix } from "../../kinematics/segment-frame/humanSegmentFrameMatrix";
import { humanSegmentFrameMultiply } from "../../kinematics/segment-frame/humanSegmentFrameMultiply";
import { humanSegmentFrameMultiplyVector } from "../../kinematics/segment-frame/humanSegmentFrameMultiplyVector";
import { humanSegmentFrameToLocal } from "../../kinematics/segment-frame/humanSegmentFrameToLocal";
import { humanSegmentFrameToLocalDirection } from "../../kinematics/segment-frame/humanSegmentFrameToLocalDirection";
import { humanSegmentFrameTranspose } from "../../kinematics/segment-frame/humanSegmentFrameTranspose";
import type { IHumanClearanceSample } from "./IHumanClearanceSample";
import type { IHumanNeutralShoulderAssembly } from "./IHumanNeutralShoulderAssembly";
import type { IHumanNeutralShoulderParams } from "./IHumanNeutralShoulderParams";
import { solveHumanShoulderClearanceAngle } from "./solveHumanShoulderClearanceAngle";

/**
 * Compute the humerus's resting neutral abduction rotation matrix in the
 * thorax frame from continuous lofted arm, trunk, and leg skins.
 *
 * Mathematical and anatomical basis (`Derived` rigid clearance geometry with
 * `ESTIMATE` skin gap `params.clearanceGapMm`):
 * - Samples ipsilateral (+Z) surface rings of the distal arm (below elbow),
 *   trunk, and neutral-hip-rotated leg, then solves the minimum coronal
 *   abduction angle via `solveHumanShoulderClearanceAngle`.
 *
 * @param placed Assembly built with the arm hanging below its shoulder.
 * @param hip Neutral hip rotation on the pelvis.
 * @param layerMm Station pitch of sampled rings, mm (must be positive).
 * @param params Injectable clearance and spatial bin parameters.
 * @returns Abduction rotation matrix in thorax axes.
 */
export function computeHumanNeutralShoulderRotation(
  placed: IHumanNeutralShoulderAssembly,
  hip: AutoMovieMatrix3Tuple,
  layerMm: number,
  params: IHumanNeutralShoulderParams,
): AutoMovieMatrix3Tuple {
  if (layerMm <= 0)
    throw new Error("neutral shoulder layer spacing must be positive");
  if (!Number.isInteger(params.ringPhases) || params.ringPhases < 8)
    throw new Error("neutral shoulder ringPhases must be an integer >= 8");

  const humerus: IAutoMovieHumanSegmentFrame = placed.frames.get("humerus")!;
  const thorax: IAutoMovieHumanSegmentFrame = placed.frames.get("thorax")!;
  const femur: IAutoMovieHumanSegmentFrame = placed.frames.get("femur")!;
  const turn: AutoMovieMatrix3Tuple = humanSegmentFrameMultiply(
    humanSegmentFrameMatrix(placed.frames.get("pelvis")!),
    humanSegmentFrameMultiply(
      hip,
      humanSegmentFrameTranspose(humanSegmentFrameMatrix(femur)),
    ),
  );
  function turned(p: AutoMovieVector3Tuple): AutoMovieVector3Tuple {
    return AutoMovieEngineSolidVector.add(
      femur.origin,
      humanSegmentFrameMultiplyVector(
        turn,
        AutoMovieEngineSolidVector.sub(p, femur.origin),
      ),
    );
  }

  const arms: IAutoMovieHumanConicLoft.IFamily[] = [
    placed.body.arm,
    placed.body.hand,
    ...placed.digits
      .filter(
        ({ limb }: IHumanNeutralShoulderAssembly["digits"][number]): boolean =>
          limb === "arm",
      )
      .map(
        ({
          family,
        }: IHumanNeutralShoulderAssembly["digits"][number]): IAutoMovieHumanConicLoft.IFamily =>
          family,
      ),
  ];
  const elbow: number = -humanSegmentFrameToLocal(
    humerus,
    placed.frames.get("forearm")!.origin,
  )[1];

  const armSamples: IHumanClearanceSample[] = [];
  for (const family of arms)
    for (const p of samplePositiveSkin(family, layerMm, params.ringPhases)) {
      const [x, y, z]: AutoMovieVector3Tuple = humanSegmentFrameToLocal(
        humerus,
        p,
      );
      if (-y < elbow) continue;
      armSamples.push({ depthMm: -y, forwardMm: x, reachMm: -z });
    }

  const bodySamples: IHumanClearanceSample[] = [];
  function pushBody(p: AutoMovieVector3Tuple): void {
    const [x, y, z]: AutoMovieVector3Tuple = humanSegmentFrameToLocalDirection(
      thorax,
      AutoMovieEngineSolidVector.sub(p, humerus.origin),
    );
    if (-y > 0) bodySamples.push({ depthMm: -y, forwardMm: x, reachMm: z });
  }
  samplePositiveSkin(placed.body.trunk, layerMm, params.ringPhases).forEach(
    pushBody,
  );
  samplePositiveSkin(placed.body.leg, layerMm, params.ringPhases)
    .map(turned)
    .forEach(pushBody);

  const abductionRad: number = solveHumanShoulderClearanceAngle(
    armSamples,
    bodySamples,
    params,
  );
  return humanSegmentFrameAbout(0, -abductionRad);
}

/** Sample a family's positive-side (+Z) skin along uniform station rings. */
function samplePositiveSkin(
  family: IAutoMovieHumanConicLoft.IFamily,
  layerMm: number,
  ringPhases: number,
): AutoMovieVector3Tuple[] {
  const from: number = family.knots[0]!;
  const last: number = family.knots.at(-1)!;
  const to: number = family.tips?.[1]?.from ?? last;
  const count: number = Math.ceil((to - from) / layerMm);
  const stations: number[] = Array.from(
    { length: count + 1 },
    (_: unknown, k: number): number =>
      k === count ? to : from + ((to - from) * k) / count,
  );
  const loft: IAutoMovieViewLoft.IResult = humanConicLoftCreate(
    { ...family, tips: undefined },
    stations,
  );
  if (loft.chain === null)
    throw new Error("neutral shoulder: " + family.name + " does not loft");
  const chain: NonNullable<IAutoMovieViewLoft.IResult["chain"]> = loft.chain;
  return stations.flatMap((s: number): AutoMovieVector3Tuple[] => {
    const point: (phase: number) => AutoMovieVector3Tuple =
      humanCalibratedSection(AutoMovieEngineLoftPoint.sampler(chain, s));
    return Array.from(
      { length: ringPhases },
      (_: unknown, k: number): AutoMovieVector3Tuple =>
        point((2 * Math.PI * k) / ringPhases),
    ).filter((p: AutoMovieVector3Tuple): boolean => p[2] > 0);
  });
}
