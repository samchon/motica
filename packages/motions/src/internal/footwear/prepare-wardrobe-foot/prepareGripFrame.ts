import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanGrasp,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IWardrobePropParams } from "../../apparel/hands/IWardrobePropParams";
import { readWardrobeAffordance } from "../../apparel/hands/readWardrobeAffordance";
import { prepareHumanGraspTargetModel } from "../../grasp-target/HumanGraspTarget";
import { prepareHumanGraspHand } from "../../grasp-target/prepareHumanGraspHand";
import { prepareHumanGripPalmClear } from "../../grasp/prepareHumanGripPalmClear";
import { isHumanMotionAbort } from "../../human-refusal-diagnostics/humanMotionAbort";
import { toHumanMotionError } from "../../human-refusal-diagnostics/toHumanMotionError";
import { preparePickUpPostureShoulder } from "../../prop-handling/preparePickUpPostureShoulder";
import { ORIGIN } from "../../reference-frames/ORIGIN";
import type { IPreparedHeelGrip } from "./IPreparedHeelGrip";
import type { IWardrobeFootGripFrame } from "./IWardrobeFootGripFrame";

/**
 * At removal, take the heel counter's side as a pick up takes a handle
 * (`prepareHumanGraspHand` + `prepareHumanGripPalmClear`): the hand from the
 * grip's outer side, wrapped about its line with the palm cleared off the
 * upper wall, so taking off and putting on hold the footwear alike.
 *
 * Each heel handle is prepared once in the prop's own frame and composed onto
 * the queried shoe frame per read (RAI `0c7b94c`,
 * `src/KOMO/manipTools.cpp:ManipulationHelper::grasp_box`, MIT; mink v1.4.0,
 * `src/mink/limits/collision_avoidance_limit.py:CollisionAvoidanceLimit`,
 * Apache-2.0).
 */
export function prepareGripFrame(
  context: IAutoMovieMotionHumanActionContext<IWardrobePropParams>,
  prop: IAutoMovieMotionHumanPropReader["prop"],
  hand: AutoMovieHumanSide,
  site: IAutoMovieVector3,
): (shoe: IAutoMovieRigidTransform) => IAutoMovieResult<IWardrobeFootGripFrame, IAutoMovieMotionError, null> {
  const { body, entry }: typeof context = context;
  // Choose the heel counter side that faces the working shoulder.
  const toward: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    preparePickUpPostureShoulder(context, hand)(entry.posture),
    preparePickUpPostureShoulder(
      context,
      hand === "left" ? "right" : "left",
    )(entry.posture),
  );
  const grasp: ReturnType<typeof prepareHumanGraspHand> = prepareHumanGraspHand(
    body,
    hand,
  );
  function bindSide(id: "heelLeft" | "heelRight"): () => IAutoMovieResult<IPreparedHeelGrip, IAutoMovieMotionError, null> {
    const hold = readWardrobeAffordance(prop, id, "handle");
    if (!hold.success) return () => hold;
    const authored: ReturnType<typeof prepareHumanGraspTargetModel> = prepareHumanGraspTargetModel(prop, hold.value, context.offset);
    const warnings: IAutoMovieMotionError[] = [...(hold.warnings ?? []), ...(authored.warnings ?? [])];
    if (!authored.success) return () => ({ ...authored, warnings });
    try {
      const target: IAutoMovieMotionHumanGrasp.ITarget = authored.value.at(ORIGIN);
      const nominal: IAutoMovieMotionHumanHand.IWrist = grasp(target);
      const cleared: ReturnType<ReturnType<typeof prepareHumanGripPalmClear>> | undefined = target.grip === "precision"
        ? prepareHumanGripPalmClear(body, hand, target)(nominal, context.offset)
        : undefined;
      if (cleared !== undefined) warnings.push(...(cleared.warnings ?? []));
      if (cleared?.success === false) return () => ({ ...cleared, warnings });
      const wrist: IAutoMovieMotionHumanHand.IWrist = cleared?.value ?? nominal;
      const value: IPreparedHeelGrip = {
        localFrame: {
          position: AutoMovieEngineVector3.add(
            wrist.point,
            AutoMovieEngineQuaternion.rotateVector(wrist.rotation, site),
          ),
          rotation: wrist.rotation,
        },
        grip: target.grip,
      };
      return () => ({ success: true, value, warnings });
    } catch (error: unknown) {
      if (!isHumanMotionAbort(error) || error.structural) return () => { throw error; };
      const errors: readonly IAutoMovieMotionError[] = error.findings?.map(({ refusal, time, point }) =>
        toHumanMotionError(refusal, time, point),
      ) ?? [toHumanMotionError(error)];
      return () => ({ success: false, value: null, errors, warnings });
    }
  }
  const heelLeft = bindSide("heelLeft");
  const heelRight = bindSide("heelRight");
  return (shoe: IAutoMovieRigidTransform): IAutoMovieResult<IWardrobeFootGripFrame, IAutoMovieMotionError, null> => {
    const left: number = AutoMovieEngineVector3.dot(
      AutoMovieEngineQuaternion.rotateVector(shoe.rotation, {
        x: 1,
        y: 0,
        z: 0,
      }),
      toward,
    );
    const id: "heelLeft" | "heelRight" = left >= 0 ? "heelLeft" : "heelRight";
    const bound = (id === "heelLeft" ? heelLeft : heelRight)();
    if (!bound.success) return bound;
    const value: IWardrobeFootGripFrame = {
      frame: AutoMovieEngineRigidTransform.prepareCompose(shoe)(
        bound.value.localFrame,
      ),
      site: id,
      grip: bound.value.grip,
    };
    return { ...bound, value };
  };
}
