import type {
  IAutoMovieIntent,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedPosture,
  IAutoMovieMotionHumanPreparedTrack,
} from "@automovie/interface";

import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";
import type { Read } from "./Read";
import { readHumanPerformanceWhere } from "./index";
import { runLocatedHumanRefusal } from "../human-refusal-diagnostics/runLocatedHumanRefusal";
import type { IHumanMotionAbortPlace } from "../human-refusal-diagnostics/IHumanMotionAbortPlace";

/**
 * A placed motion whose refusal at a read names its act: its posture tracks,
 * and the readers they give once a contact stops them, located where the intent
 * is placed.
 */
export function prepareLocate(
  self: IHumanPerformanceState,
  intent: IAutoMovieIntent,
): () => (
  motion: IAutoMovieMotionHumanPrepared,
) => IAutoMovieMotionHumanPrepared {
  return () => {
    const where: IHumanMotionAbortPlace =
      readHumanPerformanceWhere(self, intent);
    function located(read: Read): Read {
      return (...args: Parameters<Read>): IAutoMovieMotionHumanPosture =>
        runLocatedHumanRefusal(
          where,
          (): IAutoMovieMotionHumanPosture => read(...args),
        );
    }
    function locatedReads(
      { read, prepareRead }: IAutoMovieMotionHumanPreparedPosture.IReads,
    ): IAutoMovieMotionHumanPreparedPosture.IReads {
      return {
        read: located(read),
        ...(prepareRead === undefined
          ? {}
          : {
              prepareRead: (...args: Parameters<typeof prepareRead>): Read =>
                runLocatedHumanRefusal(where, () =>
                  located(prepareRead(...args)),
                ),
            }),
      };
    }
    return (motion) => ({
      ...motion,
      tracks: motion.tracks.map(
        (
          track: IAutoMovieMotionHumanPreparedTrack,
        ): IAutoMovieMotionHumanPreparedTrack => {
          if (track.type !== "posture") return track;
          const { stop, preparePlaced }: IAutoMovieMotionHumanPreparedPosture =
            track;
          return {
            ...track,
            ...locatedReads(track),
            ...(preparePlaced === undefined
              ? {}
              : {
                  preparePlaced: (...args: Parameters<typeof preparePlaced>): ReturnType<typeof preparePlaced> => {
                    const placement: ReturnType<typeof preparePlaced> = runLocatedHumanRefusal(
                      where,
                      () => preparePlaced(...args),
                    );
                    return !placement.success || placement.value?.read === undefined
                      ? placement
                      : { ...placement, value: { ...placement.value, read: located(placement.value.read) } };
                  },
                }),
            ...(stop === undefined
              ? {}
              : {
                  stop: (
                    ...args: Parameters<typeof stop>
                  ): IAutoMovieMotionHumanPreparedPosture.IReads =>
                    runLocatedHumanRefusal(where, () =>
                      locatedReads(stop(...args)),
                    ),
                }),
          };
        },
      ),
    });
  };
}
