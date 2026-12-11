import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieResult,
} from "@automovie/interface";

import type { AutoMovieMotionHumanCrossing } from "../../authoring/AutoMovieMotionHumanCrossing";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { prepareHumanBeneath } from "../reference-frames/prepareHumanBeneath";
import { prepareCrossingClearance } from "./prepareCrossingClearance";

/** Check an uncontacted crossing on the action's displayed posture. */
export function checkHumanCrossing(
  context: IAutoMovieMotionHumanActionContext,
  props: AutoMovieMotionHumanCrossing.ICrossingAdmission,
): IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
  const prepared: ReturnType<typeof prepareCrossingClearance> =
    prepareCrossingClearance(context, props.obstacles);
  if (!prepared.success) return prepared;
  return withContactWarnings(prepared.value({
    end: props.end,
    contacts: [],
    events: [],
    posture: prepareHumanBeneath(context, props.end),
  }), prepared);
}
