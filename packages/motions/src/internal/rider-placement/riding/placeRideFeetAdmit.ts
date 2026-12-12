import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieHumanoidSurfaces,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanRide,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IHumanPoseBones } from "../../body-kinematics/IHumanPoseBones";
import { preparePoseBones } from "../../body-kinematics/preparePoseBones";
import { prepareResolveHumanPosture } from "../../body-kinematics/prepareResolveHumanPosture";
import { HUMAN_FOOT_BEARING } from "../../foot-support/HUMAN_FOOT_BEARING";
import type { IPlaceRideFeetRideFoot } from "./IPlaceRideFeetRideFoot";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Refuse an exact-support request when the displayed sole cannot meet its
 * named surface.
 */
export function placeRideFeetAdmit(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanRide.IParams>,
  feet: readonly IPlaceRideFeetRideFoot[],
  posture: (t: number) => IAutoMovieMotionHumanPosture,
  start: number,
): IAutoMovieResult<null, IAutoMovieMotionError, null> {
  const supports = feet.map((foot: IPlaceRideFeetRideFoot) => {
    const socket: IAutoMovieHumanoidSurfaces.IFrame = context.body.surfaces.sockets[
      foot.side === "left" ? "ballLeft" : "ballRight"
    ];
    return { foot, socket, bone: AutoMovieEngineBoneIndex[socket.bone] };
  });
  // Each foot has its own side and so its own socket bone: none repeats.
  const bones: IHumanPoseBones = preparePoseBones(
    context.body,
    supports.map(({ socket }): AutoMovieHumanoidBone => socket.bone),
  );
  const length: number = context.params.duration - start;
  const resolve = prepareResolveHumanPosture(context.body);
  const sampleCount: number = Math.max(1, Math.ceil(length * 24));
  for (let index: number = 0; index <= sampleCount; ++index) {
    const t: number = start + (length * index) / sampleCount;
    const placed: IAutoMovieResolvedBones = bones(resolve(posture(t)).pose);
    const filmT: number = context.offset + t;
    for (const { foot, socket, bone: index } of supports) {
      const bone: IAutoMovieResolvedBone = placed[index]!;
      const shown: IAutoMovieVector3 = AutoMovieEngineVector3.add(
        bone.worldPosition,
        AutoMovieEngineQuaternion.rotateVector(
          bone.worldRotation,
          socket.point,
        ),
      );
      const gap: number = AutoMovieEngineVector3.distance(
        shown,
        foot.at(filmT).point,
      );
      if (gap > HUMAN_FOOT_BEARING)
        return refuseHumanMotion({
          kind: "reach",
          axis: "feet",
          value: foot.id,
          feasible: {
            kind: "range",
            minimum: 0,
            maximum: HUMAN_FOOT_BEARING,
            unit: "m",
          },
          reason:
            foot.side +
            " sole misses " +
            foot.id +
            " by " +
            (1000 * gap).toFixed(1) +
            " mm at " +
            t.toFixed(2) +
            " s",
          fix: "use a seat and foot support within the performer's seated reach",
        }, filmT, shown);
    }
  }
  return { success: true, value: null };
}
