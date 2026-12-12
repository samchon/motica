import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanReach,
} from "@automovie/interface";

import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import { prepareHumanReachWrap } from "../prepared-tracks/prepareHumanReachWrap";
import { measureHumanReachMargin as marginReach } from "../reach-placement/measureHumanReachMargin";

/**
 * Wrap one arm around a stationary partner from behind.
 */
export function reachWrap<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanReach.IWrap<Instant>,
): ReturnType<typeof prepareHumanReachWrap<Instant>> {
  const margin: IAutoMovieMotionHumanDefault.INumbered =
    AutoMovieMotionHumanDefaults.number(context, { key: "reach.margin" });
  return prepareHumanReachWrap(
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
