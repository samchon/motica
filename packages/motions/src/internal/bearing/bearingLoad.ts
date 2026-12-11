import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBearing,
  IAutoMovieResolveCenterOfMass,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanBeneathObservation } from "../reference-frames/prepareHumanBeneathObservation";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { prepareResolveHumanTrunk } from "../trunk-pose/prepareResolveHumanTrunk";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Measure the share of body weight assigned to the bearing contact. */
export function bearingLoad(
  context: IAutoMovieMotionHumanActionContext,
  load: IAutoMovieMotionHumanBearing.ILoad,
  time: number,
): IAutoMovieResult<number, IAutoMovieMotionError, null> {
  const model: IAutoMovieResolveCenterOfMass.IModel = context.body.massModel;
  if (load.type === "segments") {
    const share: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("load.share", load.share, {
      kind: "range", minimum: 0, maximum: 1, unit: "",
    });
    if (!share.success) return share;
    const mass: number = model.segments.reduce(
      (sum: number, segment: IAutoMovieResolveCenterOfMass.ISegment): number =>
        load.segments.includes(segment.bone) ? sum + segment.mass : sum,
      0,
    );
    if (mass === 0)
      return refuseHumanMotion({
        kind: "parameter",
        axis: "load.segments",
        value: load.segments,
        reason: "none of the named segments has mass in this body model",
        fix: "name one or more mass-bearing segments",
      }, context.offset + time);
    return { ...share, value: (mass / model.mass) * share.value };
  }
  const { body }: IAutoMovieMotionHumanActionContext = context;
  // VRM 1.0 allows either chest bone to be absent and requires the spine.
  const upper: AutoMovieHumanoidBone =
    body.bones[AutoMovieEngineBoneIndex.upperChest]?.bone ??
    body.bones[AutoMovieEngineBoneIndex.chest]?.bone ??
    "spine";
  const posture: ReturnType<ReturnType<typeof prepareHumanBeneathObservation>> =
    prepareHumanBeneathObservation(context)(time);
  if (!posture.success) return posture;
  const bones: IAutoMovieResolvedBones = prepareResolveHumanTrunk(body, [
    "hips",
    upper,
  ])(posture.value);
  const trunk: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    bones[AutoMovieEngineBoneIndex[upper]]!.worldPosition,
    bones[AutoMovieEngineBoneIndex.hips]!.worldPosition,
  );
  const upperMass: number = model.segments.reduce(
    (sum: number, segment: IAutoMovieResolveCenterOfMass.ISegment): number =>
      segment.bone.endsWith("Leg") ||
      segment.bone.endsWith("Foot") ||
      segment.bone.endsWith("Toes")
        ? sum
        : sum + segment.mass,
    0,
  );
  const share: number =
    trunk.y > 0
      ? ((upperMass / model.mass) * Math.hypot(trunk.x, trunk.z)) / trunk.y
      : Infinity;
  return withContactWarnings(admitHumanNumericRange("load", share, {
    kind: "range", minimum: 0, maximum: 1, unit: "",
  }), posture);
}
