import type { IAutoMovieMotionError, IAutoMovieResult, IAutoMovieRigidTransform } from "@automovie/interface";

import type { IHumanPathKey } from "./IHumanPathKey";
import type { IHumanFittedKeys } from "./IHumanFittedKeys";
import { placeHumanPathSamples } from "./placeHumanPathSamples";

/**
 * Refine a rigid path from its sorted stop and required pass seconds.
 *
 * Use the evaluator's stop tangents when testing its combined curves.
 */
export function prepareHumanPathKeys(
  path: (t: number) => IAutoMovieRigidTransform | IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null>,
  stops: readonly number[],
  required: readonly number[] = stops,
): IAutoMovieResult<IHumanPathKey[], IAutoMovieMotionError, IHumanPathKey[] | null> {
  type ISample = IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null>;
  const stopped: ReadonlySet<number> = new Set(stops);
  function sample(t: number): ISample {
    const read: ReturnType<typeof path> = path(t);
    return "success" in read ? read : { success: true, value: read };
  }
  function keys(frames: readonly IAutoMovieRigidTransform[], times: readonly number[]): IHumanPathKey[] {
    return frames.map((frame: IAutoMovieRigidTransform, i: number): IHumanPathKey => ({
      type: i === 0 || i === times.length - 1 || stopped.has(times[i]!) ? "stop" : "pass",
      time: times[i]!,
      point: frame.position,
      rotation: frame.rotation,
    }));
  }
  const placed: ReturnType<typeof placeHumanPathSamples<IAutoMovieRigidTransform>> =
    placeHumanPathSamples(sample, (frame: IAutoMovieRigidTransform): IAutoMovieRigidTransform => frame, stopped, required);
  if (!placed.success && placed.value === null) return { ...placed, value: null };
  const fitted: IHumanFittedKeys<IAutoMovieRigidTransform> = placed.value!;
  return { ...placed, value: keys(fitted.keys, fitted.times) };
}
