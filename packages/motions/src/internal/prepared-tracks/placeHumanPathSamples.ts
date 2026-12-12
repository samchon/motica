import type { IAutoMovieMotionError, IAutoMovieResult, IAutoMovieRigidTransform } from "@automovie/interface";

import { prepareHumanPathDeviation } from "../action-preparation/prepareHumanPathDeviation";
import type { HumanFittedKeyProbe } from "./HumanFittedKeyProbe";
import type { IHumanPathKey } from "./IHumanPathKey";
import type { IHumanFittedKeys } from "./IHumanFittedKeys";
import { placeHumanFittedKeys } from "./placeHumanFittedKeys";

/**
 * Refine a rigid path without discarding the pose and goal used to test it.
 * The curve only needs the frame, but the limb fitter needs the entire sample.
 */
export function placeHumanPathSamples<Key>(
  sample: (t: number) => IAutoMovieResult<Key, IAutoMovieMotionError, null>,
  frame: (key: Key) => IAutoMovieRigidTransform,
  stopped: ReadonlySet<number>,
  required: readonly number[],
): IAutoMovieResult<IHumanFittedKeys<Key>, IAutoMovieMotionError, IHumanFittedKeys<Key> | null> {
  return placeHumanFittedKeys<Key>({
    type: "checked",
    times: required,
    fitResult: sample,
    error(keys: readonly Key[], times: readonly number[]): HumanFittedKeyProbe<Key> {
      const deviation: ReturnType<typeof prepareHumanPathDeviation> = prepareHumanPathDeviation(
        keys.map((key: Key, i: number): IHumanPathKey => {
          const pose: IAutoMovieRigidTransform = frame(key);
          const time: number = times[i]!;
          return {
            type: i === 0 || i === times.length - 1 || stopped.has(time) ? "stop" : "pass",
            time,
            point: pose.position,
            rotation: pose.rotation,
          };
        }),
      );
      return (time: number): ReturnType<HumanFittedKeyProbe<Key>> => {
        const observed: ReturnType<typeof sample> = sample(time);
        if (!observed.success) return observed;
        const error: number = deviation(time, frame(observed.value));
        const key: Key = observed.value;
        return {
          ...observed,
          value: error <= 1 ? error : {
            error,
            fit: (): IAutoMovieResult.ISuccess<Key, never> => ({ success: true, value: key }),
          },
        };
      };
    },
  });
}
