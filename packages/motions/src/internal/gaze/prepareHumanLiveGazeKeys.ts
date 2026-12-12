import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineVector3,
  type AutoMovieEngineMotionKeyCurve,
} from "@automovie/engine";
import type { AutoMovieHumanoidBone, IAutoMovieMotionError, IAutoMovieResult, IAutoMovieVector3 } from "@automovie/interface";

import { prepareReadPreparedVector } from "../prepared-track-sampling/prepareReadPreparedVector";
import type { HumanFittedKeyProbe } from "../prepared-tracks/HumanFittedKeyProbe";
import type { IHumanFittedKeys } from "../prepared-tracks/IHumanFittedKeys";
import { placeHumanFittedKeys } from "../prepared-tracks/placeHumanFittedKeys";
import { prepareHumanCurve } from "../prepared-tracks/prepareHumanCurve";
import type { IHumanGazeFittedTrack } from "./IHumanGazeFittedTrack";

/** Refine the pursuit against the fitted targets on the underlying action. */
export function prepareHumanLiveGazeKeys<Key extends Pick<IHumanGazeFittedTrack, "time">>(
  bones: readonly AutoMovieHumanoidBone[],
  times: readonly number[],
  fit: (t: number) => IAutoMovieResult<Key, IAutoMovieMotionError, null>,
  value: (bone: AutoMovieHumanoidBone, key: Key) => IAutoMovieVector3,
  opening?: Key,
): ReturnType<typeof placeHumanFittedKeys<Key>> {
  if (times.length === 1) {
    const only: ReturnType<typeof fit> = opening === undefined
      ? fit(times[0]!)
      : { success: true, value: opening };
    if (!only.success) return only;
    const value: IHumanFittedKeys<Key> = { times: [...times], keys: [only.value] };
    return { ...only, value };
  }
  const bound: number = AutoMovieEngineFilmTolerance.REFINEMENT_ANGLE;
  return placeHumanFittedKeys({
    type: "checked",
    times,
    fitResult: fit,
    ...(opening === undefined ? {} : { opening: [opening] }),
    error(keys: readonly Key[]): HumanFittedKeyProbe<Key> {
      const reads: readonly ((t: number) => IAutoMovieVector3)[] = bones.map(
        (bone: AutoMovieHumanoidBone): (t: number) => IAutoMovieVector3 =>
          prepareReadPreparedVector(prepareHumanCurve({
            type: "vector",
            keys: keys.map((key: Key): AutoMovieEngineMotionKeyCurve.IVectorKey => ({
              type: "pass",
              time: key.time,
              value: value(bone, key),
            })),
          })),
      );
      return (t: number): ReturnType<HumanFittedKeyProbe<Key>> => {
        const sampled: ReturnType<typeof fit> = fit(t);
        if (!sampled.success) return sampled;
        const wanted: Key = sampled.value;
        let error: number = 0;
        for (const [i, bone] of bones.entries())
          error = Math.max(error, AutoMovieEngineVector3.distance(
            reads[i]!(t),
            value(bone, wanted),
          ));
        return { ...sampled, value: error <= bound ? error / bound : {
          error: error / bound,
          fit: (): ReturnType<typeof fit> => ({ success: true, value: wanted }),
        } };
      };
    },
  });
}
