import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCrawl,
} from "@automovie/interface";

import { floorCrawl } from "./floorCrawl";

/**
 * Walk the hands out and the feet in, then rise to standing.
 */
export function floorInchworm(
  context: IAutoMovieMotionHumanActionContext<Omit<IAutoMovieMotionHumanCrawl.IParams, "kind">>,
): ReturnType<typeof floorCrawl> {
  return floorCrawl({
    ...context,
    params: { ...context.params, kind: "inchworm" },
  });
}
