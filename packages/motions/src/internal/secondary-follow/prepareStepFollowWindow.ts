import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { prepareStepFollowSource } from "../prepared-track-sampling/prepareStepFollowSource";
import type { IFollowSource } from "./IFollowSource";
import type { IFollowWindow } from "./IFollowWindow";

/** Read a grounded partner's complete schedule with a follower lag. */
export function prepareStepFollowWindow(
  context: IAutoMovieMotionHumanActionContext,
  props: IFollowWindow,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const partner: string = props.partner;
  if (partner === context.subject)
    return refuseHumanMotion({
      kind: "participant",
      axis: "partner",
      value: partner,
      reason: `${partner} cannot act with itself`,
      fix: "set partner to another performer",
    });
  const anchor: string | undefined = props.anchor;
  if (anchor === undefined)
    return refuseHumanMotion({
      kind: "participant",
      axis: "anchor",
      value: null,
      reason: `the subject ${partner} alone supplies no placed support schedule`,
      fix: "name the partner's earlier placed action in anchor",
    });
  const placed: IAutoMovieResult<IFollowSource, IAutoMovieMotionError, null> = props.source === undefined
    ? context.action(anchor)
    : { success: true, value: props.source };
  if (!placed.success) return placed;
  const prepared: ReturnType<typeof prepareStepFollowSource> = prepareStepFollowSource(
    context, { ...props, anchor }, placed.value, partner, () => context.performer(partner).body,
  );
  return prepared.success
    ? withContactWarnings(prepared.value.place(), placed, prepared)
    : withContactWarnings(prepared, placed);
}
