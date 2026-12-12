import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCrawl,
} from "@automovie/interface";

import { floorCrawl } from "../../../floor/floorCrawl";

/** Prepare the complete crawl base and its contact events. */
export function prepare(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanCrawl.IParams>,
): ReturnType<typeof floorCrawl> {
  return floorCrawl(context);
}
