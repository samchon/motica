import type { IAutoMovieMotionProp } from "@automovie/interface";

import type { AutoMovieMotionMachine } from "../../../entity/AutoMovieMotionMachine";
import { announceStroke } from "./announceStroke";
import { stroke } from "./stroke";

/**
 * Run a crank-slider engine or pump through an authored angular stroke.
 *
 * The rig follows MuJoCo `da8449a`, `model/slider_crank/slider_crank.xml`.
 *
 * @throws {Error} When the profile refuses the stroke's limits.
 */
export function crankSlider<Link extends string>(
  props: AutoMovieMotionMachine.IStroke<Link>,
): IAutoMovieMotionProp.IArticulateResult<Link> {
  return announceStroke(stroke(props));
}
