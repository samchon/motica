import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanSit,
} from "@automovie/interface";

import { seatedTransitionsSit } from "./seatedTransitionsSit";

/**
 * Mounts a high or astride seat, including a seat on a moving carrier.
 */
export function seatedTransitionsSitCarried(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSit.IParams>,
): ReturnType<typeof seatedTransitionsSit> {
  return seatedTransitionsSit(context);
}
