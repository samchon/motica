import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
} from "@automovie/interface";

import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { prepareBaseNestle } from "../approach-placement/prepareBaseNestle";
import { admitExpectedHumanBase } from "../entry-support/expectHumanBase";

/**
 * Slide a lying body to a partner's region and follow it from contact.
 */
export function baseNestle<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.INestle<Instant>,
): ReturnType<typeof prepareBaseNestle<Instant>> {
  const admitted: ReturnType<typeof admitExpectedHumanBase> = admitExpectedHumanBase(context, "lying");
  if (!admitted.success) return admitted;
  return prepareBaseNestle(
    context,
    props,
    AutoMovieMotionHumanBase.entered(context, props),
  );
}
