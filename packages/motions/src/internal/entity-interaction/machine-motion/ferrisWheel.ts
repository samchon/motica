import type { IAutoMovieMotionProp } from "@automovie/interface";

import type { AutoMovieMotionMachine } from "../../../entity/AutoMovieMotionMachine";
import { announceStroke } from "./announceStroke";
import { stroke } from "./stroke";

/**
 * Index a Ferris wheel to a boarding stop or run it through a turn.
 *
 * @throws {Error} When the profile refuses the stroke's limits.
 */
export function ferrisWheel<Link extends string>(
  props: AutoMovieMotionMachine.IStroke<Link>,
): IAutoMovieMotionProp.IArticulateResult<Link> {
  return announceStroke(stroke(props));
}
