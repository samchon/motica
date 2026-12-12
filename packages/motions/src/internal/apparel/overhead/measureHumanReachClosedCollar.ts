import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieMotionError, IAutoMovieMotionHumanActionContext, IAutoMovieResult } from "@automovie/interface";

import { HUMAN_TIMING_PAUSES } from "../../authored-motion-timing/HUMAN_TIMING_PAUSES";
import { humanTimingTransport } from "../../partner-contact/humanTimingTransport";
import { prepareHumanClosedCollarCourse as course } from "../hands/prepareHumanClosedCollarCourse";
import type { HumanThreadInput } from "./HumanThreadInput";
import type { IHumanThreadMeasure } from "./IHumanThreadMeasure";

/** Measure a level held collar's approach and straight head passage. */
export function measureHumanReachClosedCollar(
  context: IAutoMovieMotionHumanActionContext,
  props: HumanThreadInput,
): IAutoMovieResult<IHumanThreadMeasure, IAutoMovieMotionError, null> {
  const fitted = course(context, props, "measure");
  if (!fitted.success) return fitted;
  const { entry, opening, clear } = fitted.value;
  const first: number = humanTimingTransport(
    AutoMovieEngineVector3.distance(entry.position, opening.position),
  );
  const last: number = first + humanTimingTransport(
    AutoMovieEngineVector3.distance(opening.position, clear.position),
  );
  return { ...fitted, value: {
    opening: first,
    clear: last,
    end: last + HUMAN_TIMING_PAUSES.brief,
  } };
}
