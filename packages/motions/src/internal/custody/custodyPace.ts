import type {
  IAutoMovieResult,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCustody,
  IAutoMovieMotionHumanCustodyPaced,
} from "@automovie/interface";

import { measureCustodyPace } from "../prop-custody/measureCustodyPace";

/**
 * Read the walking speed a carried load leaves the performer: the speed whose
 * metabolic rate equals the unloaded walk's.
 */
export function custodyPace(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanCustody.IPace,
): IAutoMovieResult<IAutoMovieMotionHumanCustodyPaced, IAutoMovieMotionError, null> {
  return measureCustodyPace(context.body.profile.mass, props, context, context.entry.posture.root);
}
