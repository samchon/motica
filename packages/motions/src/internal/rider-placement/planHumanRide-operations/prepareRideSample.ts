import { AutoMovieEngineMotionFrame } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionFrameSample,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IHumanFrameReader } from "../../reference-frames/IHumanFrameReader";
import { ZERO_RATE } from "./ZERO_RATE";

/**
 * Prepare the carrier inputs the ride kernel uses.
 *
 * Balance needs horizontal acceleration only when it has a nonzero share.
 * Differentiate the prepared frame, including averaged and two-foot sites,
 * in chronological order with the current transform shared by placement.
 */
export function prepareRideSample(
  carrier: IHumanFrameReader["at"],
  share: number,
  opening: IAutoMovieRigidTransform,
): (time: number) => IAutoMovieResult<IAutoMovieMotionFrameSample, IAutoMovieMotionError, IAutoMovieMotionFrameSample | null> {
  const h: number = AutoMovieEngineMotionFrame.STEP;
  const perAcceleration: number = 1 / (h * h);
  function at(t: number): ReturnType<typeof carrier> {
    return t === 0 ? { success: true, value: opening } : carrier(t);
  }
  return (time: number): IAutoMovieResult<IAutoMovieMotionFrameSample, IAutoMovieMotionError, IAutoMovieMotionFrameSample | null> => {
    const before: ReturnType<typeof at> | undefined = share === 0 ? undefined : at(time - h);
    const now: ReturnType<typeof at> = at(time);
    const after: ReturnType<typeof at> | undefined = share === 0 ? undefined : at(time + h);
    const warnings: IAutoMovieMotionError[] = [
      ...(before?.warnings ?? []), ...(now.warnings ?? []), ...(after?.warnings ?? []),
    ];
    const errors: IAutoMovieMotionError[] = [
      ...(before?.success === false ? before.errors : []),
      ...(now.success ? [] : now.errors),
      ...(after?.success === false ? after.errors : []),
    ];
    if (!now.success) return { success: false, value: null, errors, warnings };
    const { x, z }: IAutoMovieVector3 = now.value.position;
    // Without both neighbours the root can still follow the measured
    // carrier, but the displayed fallback must not add an inferred lean.
    const value: IAutoMovieMotionFrameSample = {
      transform: now.value,
      velocity: ZERO_RATE,
      angularVelocity: ZERO_RATE,
      acceleration: before?.success && after?.success
        ? {
            x: (after.value.position.x - x + (before.value.position.x - x)) * perAcceleration,
            y: 0,
            z: (after.value.position.z - z + (before.value.position.z - z)) * perAcceleration,
          }
        : ZERO_RATE,
    };
    return errors.length === 0
      ? { success: true, value, warnings }
      : { success: false, value, errors, warnings };
  };
}
