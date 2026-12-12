import { AutoMovieEngineRigidTransform, AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanCarrier } from "../../carrier/AutoMovieMotionHumanCarrier";

/**
 * Push a cart or trolley ahead and stop on its handles.
 */
export function carrierPushCart(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanCarrier.IPushCart>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const { carrier, arrival, to }: AutoMovieMotionHumanCarrier.IPushCart = context.params;
  function destination(): IAutoMovieVector3 {
    const feet: IAutoMovieVector3 = AutoMovieEngineVector3.scale(AutoMovieEngineVector3.add(
      context.entry.feet.left.ankle,
      context.entry.feet.right.ankle,
    ), 0.5);
    const from: IAutoMovieRigidTransform = context.prop(carrier).frame(context.offset);
    const local: IAutoMovieVector3 = AutoMovieEngineRigidTransform.prepareLocalPoint(from)({ ...feet, y: 0 });
    return AutoMovieEngineRigidTransform.preparePoint(arrival)(local);
  }
  return AutoMovieMotionHumanCarrier.push({
    ...context,
    params: { ...context.params, to: to ?? destination(), direction: "push" },
  });
}
