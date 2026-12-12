import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCrawl,
} from "@automovie/interface";

import { floorCrawl } from "./floorCrawl";

/**
 * Crawl on the hands and feet with the knees held above the floor.
 */
export function floorBearCrawl(
  context: IAutoMovieMotionHumanActionContext<Omit<IAutoMovieMotionHumanCrawl.IParams, "kind">>,
): ReturnType<typeof floorCrawl> {
  return floorCrawl({
    ...context,
    params: { ...context.params, kind: "bear" },
  });
}
