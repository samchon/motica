import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanRitual,
} from "@automovie/interface";

import { everydayKneel } from "../everyday/everydayKneel";

/**
 * `AutoMovieMotionHumanRitual.genuflect`: the kneel's half kneel on the right
 * knee at the kneel's own placement, held no time and risen from.
 *
 * @param context The occurrence and its manner.
 * @returns The prepared kneel and rise.
 */
export function standingTransitionsGenuflect(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanRitual.IGenuflect>,
): ReturnType<typeof everydayKneel> {
  return everydayKneel({
    ...context,
    params: {
      ...(context.params.manner === undefined
        ? {}
        : { manner: context.params.manner }),
      kind: "one",
      knee: "right",
      hold: 0,
      rise: true,
    },
  });
}
