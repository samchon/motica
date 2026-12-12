import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineDefaultHumanoidRom,
  AutoMovieEngineRomTolerance,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieAngleRange,
  IAutoMovieJointConstraint,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMoviePose,
  IAutoMovieResolvedBones,
  IAutoMovieSkeletonPoseResolution,
  IAutoMovieVector3,
} from "@automovie/interface";

import { RADIANS } from "../../angle-units/RADIANS";
import { HUMAN_BONES_SHOULDERS } from "../../body-kinematics/HUMAN_BONES_SHOULDERS";
import { prepareResolveHumanPosture } from "../../body-kinematics/prepareResolveHumanPosture";
import { ZERO_TUPLE } from "../../reference-frames/ZERO_TUPLE";
import type { FixedSeatAngles } from "./FixedSeatAngles";
import type { FixedSeatJoints } from "./FixedSeatJoints";
import type { FixedSeatPair } from "./FixedSeatPair";
import { prepareFixedSeatHarmonic } from "./prepareFixedSeatHarmonic";
import { prepareFixedSeatHarmonicBest } from "./prepareFixedSeatHarmonicBest";
import { AXES } from "./prepareFixedSeatTrunk-operations/AXES";
import type { Axis } from "./prepareFixedSeatTrunk-operations/Axis";
import type { ICandidate } from "./prepareFixedSeatTrunk-operations/ICandidate";
import type { IVariable } from "./prepareFixedSeatTrunk-operations/IVariable";
import { TRUNK_BONES } from "./prepareFixedSeatTrunk-operations/TRUNK_BONES";
import { maximum } from "./prepareFixedSeatTrunk-operations/maximum";
import { prepareTurn } from "./prepareFixedSeatTrunk-operations/prepareTurn";

/**
 * Prepare the asymmetric upper-body articulation for two fixed working sites.
 * Both shoulders and the torso move within the rig's independent clinical
 * intervals. The caller owns the pelvis and both foot goals, and admits the
 * resulting arm configuration with the ordinary contact and collision criteria.
 * The body fixes the articulated axes, each axis's harmonic readers and the
 * shoulders' ancestors; the posture fixes the entry rows and the root; the
 * sites fix the fit.
 */
export function prepareFixedSeatTrunk(
  body: IAutoMovieMotionHumanBody,
): (
  posture: IAutoMovieMotionHumanPosture,
) => (sites: Readonly<Record<AutoMovieHumanSide, IAutoMovieVector3>>) => readonly FixedSeatJoints[] {
  const variables: IVariable[] = [];
  const twists: IVariable[] = [];
  for (const bone of TRUNK_BONES) {
    const limit: IAutoMovieJointConstraint | undefined =
      body.bones[AutoMovieEngineBoneIndex[bone]]?.constraint ??
      AutoMovieEngineDefaultHumanoidRom[bone];
    if (
      !limit ||
      limit.swingTwist ||
      (limit.swingDeg !== undefined && limit.swingDeg !== null)
    )
      return (): (() => readonly FixedSeatJoints[]) => (): readonly FixedSeatJoints[] => [];
    for (let index: number = 0; index < AXES.length; ++index) {
      const axis: Axis = AXES[index]!;
      const range: IAutoMovieAngleRange | null | undefined = limit[axis];
      if (!range || range.max - range.min <= AutoMovieEngineRomTolerance)
        continue;
      if (range.max - range.min >= 360)
        return (): (() => readonly FixedSeatJoints[]) => (): readonly FixedSeatJoints[] => [];
      const half: number = ((range.max - range.min) * RADIANS) / 2;
      const variable: IVariable = {
        bone,
        range,
        middle: (range.min + range.max) / 2,
        turn: prepareTurn(bone, index),
        read: (joints: FixedSeatJoints): number => (joints[bone] ?? ZERO_TUPLE)[index]!,
        harmonic: prepareFixedSeatHarmonic(half),
        best: prepareFixedSeatHarmonicBest(half),
      };
      variables.push(variable);
      if ((bone === "spine" || bone === "chest") && axis === "twist")
        twists.push(variable);
    }
  }
  if (!variables.length)
    return (): (() => readonly FixedSeatJoints[]) => (): readonly FixedSeatJoints[] => [];
  // Shoulder origins read only their direct ancestors. Finger, wrist and leg
  // records never enter this planning workspace; all remain on the raw action.
  const ancestors: AutoMovieHumanoidBone[] = [];
  for (const shoulder of HUMAN_BONES_SHOULDERS) {
    let ancestor: AutoMovieHumanoidBone | null | undefined =
      body.bones[AutoMovieEngineBoneIndex[shoulder]]?.parent;
    while (ancestor) {
      ancestors.push(ancestor);
      ancestor = body.bones[AutoMovieEngineBoneIndex[ancestor]]?.parent;
    }
  }
  const read: ReturnType<IAutoMovieSkeletonPoseResolution.IRig["prepareTuples"]> =
    body.poseResolution.prepareTuples(HUMAN_BONES_SHOULDERS);
  const resolve: ReturnType<typeof prepareResolveHumanPosture> =
    prepareResolveHumanPosture(body);
  return (
    posture: IAutoMovieMotionHumanPosture,
  ): ((sites: Readonly<Record<AutoMovieHumanSide, IAutoMovieVector3>>) => readonly FixedSeatJoints[]) => {
    const entry: FixedSeatJoints = {};
    for (const ancestor of ancestors) {
      const row: FixedSeatAngles | undefined = posture.joints[ancestor];
      if (row !== undefined) entry[ancestor] = row;
    }
    const root: IAutoMoviePose = resolve({
      ...posture,
      limbs: {},
      joints: {},
    }).pose;
    return (sites: Readonly<Record<AutoMovieHumanSide, IAutoMovieVector3>>): readonly FixedSeatJoints[] => {
      function squared(joints: FixedSeatJoints): FixedSeatPair {
        const bones: IAutoMovieResolvedBones = read(joints)(root);
        const left: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
          bones[AutoMovieEngineBoneIndex.leftUpperArm]!.worldPosition,
          sites.left,
        );
        const right: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
          bones[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition,
          sites.right,
        );
        return [
          AutoMovieEngineVector3.dot(left, left),
          AutoMovieEngineVector3.dot(right, right),
        ];
      }
      const candidates: ICandidate[] = [];
      for (const initial of ["min", "entry", "max"] as const) {
        const joints: FixedSeatJoints = { ...entry };
        if (initial !== "entry")
          for (const variable of twists)
            variable.turn(joints, variable.range[initial]);
        let score: number = maximum(squared(joints));
        for (;;) {
          const previous: number = score;
          let moved: number = 0;
          for (const variable of variables) {
            const { min, max }: IAutoMovieAngleRange = variable.range;
            const before: number = variable.read(joints);
            variable.turn(joints, min);
            const low: FixedSeatPair = squared(joints);
            variable.turn(joints, variable.middle);
            const centre: FixedSeatPair = squared(joints);
            variable.turn(joints, max);
            const high: FixedSeatPair = squared(joints);
            const angle: number =
              variable.middle +
              variable.best(
                variable.harmonic(low[0], centre[0], high[0]),
                variable.harmonic(low[1], centre[1], high[1]),
                (before - variable.middle) * RADIANS,
              ) /
                RADIANS;
            moved = Math.max(moved, Math.abs(angle - before));
            variable.turn(joints, angle);
          }
          score = maximum(squared(joints));
          if (score >= previous || moved <= AutoMovieEngineRomTolerance) break;
        }
        candidates.push({ joints, squared: score });
      }
      return candidates
        .sort((a: ICandidate, b: ICandidate): number => a.squared - b.squared)
        .map((candidate: ICandidate): FixedSeatJoints => candidate.joints);
    };
  };
}
