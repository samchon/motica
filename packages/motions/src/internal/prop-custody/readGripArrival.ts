import {
  AutoMovieEngineMotionFrame,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { refuseMovingGrip } from "../grasp/refuseMovingGrip";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { prepareHumanFrame } from "../reference-frames/prepareHumanFrame";

/** Read the translating site's incoming velocity before custody changes. */
export function readGripArrival(
  context: IAutoMovieMotionHumanActionContext,
  target: IAutoMovieMotionFrameTarget,
  closed: number,
): IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null> {
  // Preparing the placed action can already see its own grip on the
  // outgoing side. Keep all three frame samples strictly on the incoming
  // side, including after the grip time's conversion to the film clock.
  const margin: number =
    4 * Number.EPSILON * Math.max(1, Math.abs(context.offset + closed));
  const lookBack: number = AutoMovieEngineMotionFrame.STEP + margin;
  const reader: ReturnType<ReturnType<typeof prepareHumanFrame>> = prepareHumanFrame(context, target)();
  const sample: ReturnType<typeof reader.sample> = reader.sample(closed - lookBack);
  if (!sample.success) return sample;
  // Advance the central derivative to closure with its acceleration. This
  // gives the three-point endpoint derivative for a quadratic path.
  const velocity: IAutoMovieVector3 = AutoMovieEngineVector3.addScaled(
    sample.value.velocity,
    sample.value.acceleration,
    lookBack,
  );
  if (
    AutoMovieEngineVector3.length(sample.value.angularVelocity) > 1e-9 ||
    AutoMovieEngineVector3.length(velocity) <= 1e-9
  )
    return withContactWarnings(refuseMovingGrip(context, closed, "the closing site must translate without turning"), sample);
  return { ...sample, value: velocity };
}
