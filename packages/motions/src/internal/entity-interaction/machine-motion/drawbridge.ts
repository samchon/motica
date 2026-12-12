import type { IAutoMovieMotionProp } from "@automovie/interface";

import type { AutoMovieMotionMachine } from "../../../entity/AutoMovieMotionMachine";
import { announceStroke } from "./announceStroke";
import { stroke } from "./stroke";

/**
 * Move a drawbridge leaf and its counterweight between stops.
 *
 * @throws {Error} When the profile refuses the stroke's limits.
 */
export function drawbridge<Link extends string>(
  props: AutoMovieMotionMachine.IStroke<Link>,
): IAutoMovieMotionProp.IArticulateResult<Link> {
  return announceStroke(stroke(props));
}
