import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanReach,
} from "@automovie/interface";

import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import { prepareHumanReachMeet } from "../prepared-tracks/prepareHumanReachMeet";
import { measureHumanReachMargin as marginReach } from "../reach-placement/measureHumanReachMargin";

/**
 * Bring both hands to a shared site in front of the body.
 */
export function reachMeet<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanReach.IMeet<Instant>,
): ReturnType<typeof prepareHumanReachMeet<Instant>> {
  const margin: IAutoMovieMotionHumanDefault.INumbered =
    AutoMovieMotionHumanDefaults.number(context, { key: "reach.margin" });
  return prepareHumanReachMeet(
    context,
    props,
    marginReach(
      { type: "bend", least: margin.value },
      context.body.measure.upperArm,
      context.body.measure.forearm,
    ),
    margin.use,
  );
}
