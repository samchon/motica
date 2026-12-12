import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineRigidTransform,
} from "@automovie/engine";
import type {
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanLayer,
  IAutoMovieMotionHumanPreparedLimb,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionPropWear,
  IAutoMovieMotionPropWearLink,
  IAutoMoviePose,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { prepareHumanPart } from "../../action-preparation/prepareHumanPart";
import type { IHumanPerformanceState } from "../../performance-state/IHumanPerformanceState";
import type { IPreparedLimbGoal } from "../../prepared-track-sampling/IPreparedLimbGoal";
import { prepareReadPosedLimb } from "../../prepared-track-sampling/prepareReadPosedLimb";
import { prepareHumanCurve } from "../../prepared-tracks/prepareHumanCurve";
import { prepareHumanPerformanceBones } from "../prepareHumanPerformanceBones";
import { prepareHumanPerformancePose } from "../prepareHumanPerformancePose";
import type { IBound } from "./IBound";
import type { Limb } from "./Limb";
import { carrier } from "./carrier";
import { bone } from "./bone";
import { prepareDrawn } from "./prepareDrawn";

/**
 * A binding as a layer: each bound limb closed on one fixed place in a live
 * frame from when it went on, in the configuration it was bound in. Two limbs
 * of one body are kept in the frame of the bone they hang from, the chest for
 * arms and the hips for any leg, drawn together to the slack; a limb bound to a
 * target is kept at its offset from it, at most the slack long.
 */
export function layer(
  self: IHumanPerformanceState,
  wearer: string,
  wear: IAutoMovieMotionPropWear,
  link: IAutoMovieMotionPropWearLink,
  limbs: readonly IBound[],
  start: number,
  target: IAutoMovieMotionFrameTarget,
  external: IAutoMovieRigidTransform | undefined,
): IAutoMovieMotionHumanLayer {
  const name: string = `bond:${wear.prop}`;
  return {
    name,
    channels: limbs.map((bound: IBound): Limb => bound.limb),
    prepare: (
      context: IAutoMovieMotionHumanLayer.IContext,
      window: IAutoMovieMotionHumanLayer.IWindow,
    ): IAutoMovieMotionHumanPreparedPart => {
      const bones: IAutoMovieResolvedBones =
        prepareHumanPerformanceBones(self, wearer)(start);
      const pose: IAutoMoviePose = prepareHumanPerformancePose(
        self,
        wearer,
      )(start);
      const goals: readonly IPreparedLimbGoal[] = limbs.map(
        (bound: IBound): IPreparedLimbGoal =>
          prepareReadPosedLimb(context.body, bound.limb)(
            bone(bones[
              AutoMovieEngineBoneIndex[
                context.body.chains[bound.limb]!.parent!
              ]
            ]!),
            pose,
          ),
      );
      const frame: IAutoMovieRigidTransform = external ?? bone(bones[AutoMovieEngineBoneIndex[carrier(limbs)]]!);
      const local: ReturnType<typeof AutoMovieEngineRigidTransform.prepareCompose> =
        AutoMovieEngineRigidTransform.prepareCompose(
          AutoMovieEngineRigidTransform.inverse(frame),
        );
      return prepareHumanPart({
        inputs: [
          {
            name,
            target,
          },
        ],
        tracks: prepareDrawn(link.slack)(
          goals.map(
            (goal: IPreparedLimbGoal): IAutoMovieRigidTransform =>
              local({ position: goal.position, rotation: goal.rotation }),
          ),
        ).map(
          (
            place: IAutoMovieRigidTransform,
            index: number,
          ): IAutoMovieMotionHumanPreparedLimb => ({
            type: "limb",
            start: window.start,
            end: window.end,
            limb: limbs[index]!.limb,
            input: name,
            position: prepareHumanCurve({
              type: "vector",
              keys: [{ type: "stop", time: 0, value: place.position }],
            }),
            rotation: prepareHumanCurve({
              type: "rotation",
              keys: [{ type: "stop", time: 0, value: place.rotation }],
            }),
            swivel: prepareHumanCurve({
              type: "scalar",
              keys: [{ type: "stop", time: 0, value: goals[index]!.swivel }],
            }),
            twist: prepareHumanCurve({
              type: "scalar",
              keys: [{ type: "stop", time: 0, value: goals[index]!.twist }],
            }),
          }),
        ),
      });
    },
  };
}
