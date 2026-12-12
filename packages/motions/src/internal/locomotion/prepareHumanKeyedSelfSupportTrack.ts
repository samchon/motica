import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineMath,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMoviePose,
  IAutoMovieResolvedBones,
} from "@automovie/interface";

import type { IHumanLimbKey } from "../prepared-tracks/IHumanLimbKey";
import { prepareHumanCurve } from "../prepared-tracks/prepareHumanCurve";
import { prepareHumanLimbTrackResult } from "../prepared-tracks/prepareHumanLimbTrackResult";
import { ZERO } from "../reference-frames/ZERO";
import type { IHumanKeyedSelfSupport } from "./IHumanKeyedSelfSupport";
import type { IPrepareHumanKeyedSupportKey as IKey } from "./IPrepareHumanKeyedSupportKey";

/** Hold the admitted point in its live bone frame during playback. */
export function prepareHumanKeyedSelfSupportTrack(
  context: IAutoMovieMotionHumanActionContext,
  contact: IHumanKeyedSelfSupport,
  keys: readonly IKey[],
  pose: (key: IKey) => IAutoMoviePose,
  frames: (pose: IAutoMoviePose) => IAutoMovieResolvedBones,
): ReturnType<typeof prepareHumanLimbTrackResult> {
  const { limb, on, target, start, end } = contact;
  const hand = limb.endsWith("Arm");
  const side: AutoMovieHumanSide = limb.startsWith("left") ? "left" : "right";
  const joint = AutoMovieEngineBoneIndex[`${side}${hand ? "LowerArm" : "LowerLeg"}`];
  const pivot = target.point ?? ZERO;
  const track: ReturnType<typeof prepareHumanLimbTrackResult> = prepareHumanLimbTrackResult({
      body: context.body,
      limb,
      start,
      end,
      command: "AutoMovieMotionHumanBase.support",
      ...(context.work === undefined ? {} : { work: context.work }),
      position: () => prepareHumanCurve({
        type: "vector",
        keys: [{ type: "stop", time: start, value: target.goal }],
      }),
      keys: keys.map((key: IKey): IHumanLimbKey => {
        const posed = pose(key);
        const bones = frames(posed);
        const supporting = bones[AutoMovieEngineBoneIndex[on]]!;
        const effector = bones[AutoMovieEngineBoneIndex[target.bone]]!;
        const frame = {
          position: supporting.worldPosition,
          rotation: supporting.worldRotation,
        };
        const relative = AutoMovieEngineRigidTransform.prepareRelative(frame)({
          position: effector.worldPosition,
          rotation: effector.worldRotation,
        }).rotation;
        const normal = target.normal;
        const rotation = normal === undefined ? relative : AutoMovieEngineQuaternion.multiply(
          AutoMovieEngineMath.rotationBetween(
            AutoMovieEngineQuaternion.rotateVector(relative, normal.local),
            normal.world,
          ),
          relative,
        );
        return {
          type: key.type,
          time: key.time,
          pose: posed,
          frame,
          ...(hand ? { fixedWrist: true } : {}),
          goal: {
            point: AutoMovieEngineVector3.subtract(
              target.goal,
              AutoMovieEngineQuaternion.rotateVector(rotation, pivot),
            ),
            bend: AutoMovieEngineRigidTransform.prepareLocalPoint(frame)(bones[joint]!.worldPosition),
            rotation,
            reach: "exact",
            planted: true,
          },
        };
      }),
  });
  return track.success ? { ...track, value: { ...track.value, on, pivot } } : track;
}
