import type { IAutoMovieMotionError, IAutoMovieMotionHumanActionContext, IAutoMovieResult } from "@automovie/interface";

import { readHumanAffordanceSpan } from "../object-affordances/readHumanAffordanceSpan";

/**
 * Read a signed distance in metres along an affordance's declared length.
 */
export function frameAffordanceDistance(
  context: Pick<IAutoMovieMotionHumanActionContext, "prop">,
  subject: string,
  site: string,
  share: number,
): IAutoMovieResult<number, IAutoMovieMotionError, null> {
  const span: ReturnType<typeof readHumanAffordanceSpan> = readHumanAffordanceSpan(context, subject, site, share);
  return span.success ? { ...span, value: span.value.distance } : span;
}
