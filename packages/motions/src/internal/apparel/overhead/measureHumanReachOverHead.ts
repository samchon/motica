import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieMotionError, IAutoMovieMotionHumanActionContext, IAutoMovieResult } from "@automovie/interface";

import { HUMAN_TIMING_PAUSES } from "../../authored-motion-timing/HUMAN_TIMING_PAUSES";
import { humanTimingTransport } from "../../partner-contact/humanTimingTransport";
import type { HumanOverHeadInput } from "./HumanOverHeadInput";
import type { IHumanOverHeadMeasure } from "./IHumanOverHeadMeasure";
import { measureHumanReachNeckLoop } from "./measureHumanReachNeckLoop";
import { measureHumanReachRemoveHelmet } from "./measureHumanReachRemoveHelmet";
import { prepareHumanOverHeadRoute as prepareRoute } from "./prepareHumanOverHeadRoute";

/** Size the overhead route before laying out the action phases. */
export function measureHumanReachOverHead(
  context: IAutoMovieMotionHumanActionContext,
  props: HumanOverHeadInput,
): IAutoMovieResult<IHumanOverHeadMeasure, IAutoMovieMotionError, null> {
  if ("type" in props) return measureHumanReachNeckLoop(context, props);
  if (props.direction === "off") return measureHumanReachRemoveHelmet(context, props);
  const prepared = prepareRoute(context, props);
  if (!prepared.success) return prepared;
  const { entry, lifted, placed } = prepared.value;
  const raised: number = humanTimingTransport(
    AutoMovieEngineVector3.distance(entry.position, lifted.position),
  );
  const landed: number = raised + humanTimingTransport(
    AutoMovieEngineVector3.distance(lifted.position, placed.position),
  );
  return { success: true, value: {
    lifted: raised,
    placed: landed,
    release: landed + HUMAN_TIMING_PAUSES.brief,
  } };
}
