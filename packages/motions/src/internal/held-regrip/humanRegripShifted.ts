import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanProp,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanGraspTargetModel } from "../grasp-target/HumanGraspTarget";
import { prepareHumanGraspHand } from "../grasp-target/prepareHumanGraspHand";

/** Locate the admitted shifted grip on the prop's rigid geometry. */
export function prepareHumanRegripShift(
  context: IAutoMovieMotionHumanActionContext,
  side: AutoMovieHumanSide,
  prop: IAutoMovieMotionHumanProp,
  frame: IAutoMovieRigidTransform,
  site: IAutoMovieAffordance,
  socket: IAutoMovieVector3,
  filmTime: number = context.offset,
): IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null> {
  const grasp: ReturnType<typeof prepareHumanGraspTargetModel> = prepareHumanGraspTargetModel(prop, site, filmTime);
  if (!grasp.success) return grasp;
  const wrist: IAutoMovieMotionHumanHand.IWrist = prepareHumanGraspHand(
    context.body,
    side,
  )(grasp.value.at(frame));
  const back: IAutoMovieQuaternion = AutoMovieEngineQuaternion.inverse(
    wrist.rotation,
  );
  const value: IAutoMovieRigidTransform = {
    position: AutoMovieEngineVector3.subtract(
      AutoMovieEngineQuaternion.rotateVector(
        back,
        AutoMovieEngineVector3.subtract(frame.position, wrist.point),
      ),
      socket,
    ),
    rotation: AutoMovieEngineQuaternion.multiply(back, frame.rotation),
  };
  return { ...grasp, value };
}
