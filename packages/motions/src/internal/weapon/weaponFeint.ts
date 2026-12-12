import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanWeapon,
} from "@automovie/interface";

import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import type { FeintInstant } from "./FeintInstant";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * A strike's delivery re-timed as a feint: the delivery shown to a share,
 * then returned in the same time.
 */
export function weaponFeint(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanWeapon.IFeint,
): IAutoMovieResult<IAutoMovieMotionHumanPhases<FeintInstant>, IAutoMovieMotionError, null> {
  if (props.share <= 0 || props.share >= 1)
    return refuseHumanMotion({
      performer: context.subject,
      kind: "parameter",
      axis: "share",
      value: props.share,
      feasible: {
        kind: "range",
        minimum: 0,
        maximum: 1,
        unit: "",
        open: "both",
      },
      reason: "a feint shows part of a delivery, neither none nor all of it",
      fix: "give a share between 0 and 1",
    }, context.offset);
  const shown: number = props.share * props.delivery;
  return AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      { name: "delivery", length: shown, fixed: true },
      { name: "shown", length: shown, fixed: true },
    ],
  });
}
