import type { IAutoMovieMotionError, IAutoMovieResult, IAutoMovieRigidTransform } from "@automovie/interface";

import { prepareHumanPathDeviation } from "../action-preparation/prepareHumanPathDeviation";
import type { IHumanPathKey } from "./IHumanPathKey";
import type { IHumanFittedKeys } from "./IHumanFittedKeys";
import { placeHumanFittedKeys } from "./placeHumanFittedKeys";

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
  type Sample = IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null>;
  const stopped: ReadonlySet<number> = new Set(stops);
  function sample(t: number): Sample {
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
  type Probe = IAutoMovieResult<number, IAutoMovieMotionError, null>;
  const placed: ReturnType<typeof placeHumanFittedKeys<IAutoMovieRigidTransform>> =
    placeHumanFittedKeys<IAutoMovieRigidTransform>({
      type: "checked",
      times: required,
      fitResult: sample,
      error(frames: readonly IAutoMovieRigidTransform[], times: readonly number[]): (t: number) => Probe {
        const deviation: ReturnType<typeof prepareHumanPathDeviation> = prepareHumanPathDeviation(keys(frames, times));
        return (t: number): Probe => {
          const observed: Sample = sample(t);
          return observed.success ? { ...observed, value: deviation(t, observed.value) } : observed;
        };
      },
    });
  if (!placed.success && placed.value === null) return { ...placed, value: null };
  const fitted: IHumanFittedKeys<IAutoMovieRigidTransform> = placed.value!;
  return { ...placed, value: keys(fitted.keys, fitted.times) };
}
