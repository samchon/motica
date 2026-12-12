import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanAuthoring,
  IAutoMovieMotionHumanHand,
} from "@automovie/interface";

import type { AutoMovieMotionHumanCustody } from "../../authoring/AutoMovieMotionHumanCustody";
import { AutoMovieMotionHumanHand } from "../../authoring/AutoMovieMotionHumanHand";
import { withContactWarnings } from "../partner-contact/withContactWarnings";

/** Publish a launch only when the fingers can release it on the same clock. */
export function prepareReleaseHand<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanHand.IShaping<Instant>,
  launch: ReturnType<typeof AutoMovieMotionHumanCustody.prepareLaunch> | undefined,
): IAutoMovieMotionHumanAuthoring.IPartOutcome[] {
  if (launch?.success === false) return [launch];
  const fingers: ReturnType<typeof AutoMovieMotionHumanHand.shape<Instant>> =
    AutoMovieMotionHumanHand.shape(context, props);
  if (launch === undefined) return [fingers];
  if (!fingers.success) return [withContactWarnings(fingers, launch)];
  return [launch, fingers];
}
