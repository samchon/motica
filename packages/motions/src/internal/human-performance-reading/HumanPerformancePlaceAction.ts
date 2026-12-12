import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPerformanceState,
} from "@automovie/interface";

import {
  findHumanAnchor,
} from "../action-placement";
import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/**
 * An action's reader of the anchored actions placed before it
 * (`HumanPerformancePlace.place`). An anchored action a later part of an open
 * group holds is placed first (`IAutoMovieScheduleContext.demandAnchor`), as a
 * read of a person is.
 * Parameter self: The performance's state.
 * Parameter named: The parameter through which the reading action named an id.
 * Returns: The reader of an anchored action.
 */
export function HumanPerformancePlaceAction(
  self: IHumanPerformanceState,
  named: (id: string, otherwise: string) => string,
): IAutoMovieMotionHumanActionContext["action"] {
  return (anchor: string): ReturnType<IAutoMovieMotionHumanActionContext["action"]> => {
    let placed: IAutoMovieMotionHumanPerformanceState.IPlacedSubject | undefined =
      findHumanAnchor(self, anchor);
    const findings = (error: NonNullable<IAutoMovieMotionError["source"]>): IAutoMovieMotionError =>
      error.domain === "motion" ? error : toHumanMotionError({
        kind: "participant",
        axis: named(anchor, "anchor"),
        value: anchor,
        reason: error.reason,
        fix: error.fix,
        source: error,
      }, error.location?.filmTime, error.location?.point, error.severity);
    let warnings: readonly IAutoMovieMotionError[] | undefined;
    if (placed === undefined) {
      const demanded: ReturnType<NonNullable<IHumanPerformanceState["demandAnchor"]>> | undefined =
        self.demandAnchor?.(anchor);
      warnings = demanded?.warnings?.map(findings);
      if (demanded?.success === false)
        return { success: false, value: null, errors: demanded.errors.map(findings),
          ...(warnings === undefined ? {} : { warnings }),
        };
      if (demanded?.success === true && demanded.value === "placed")
        placed = findHumanAnchor(self, anchor);
    }
    if (placed === undefined)
      return { success: false, value: null, errors: [toHumanMotionError({
        kind: "participant",
        axis: named(anchor, "anchor"),
        value: anchor,
        feasible: {
          kind: "alternatives",
          values: self.anchors.map(({ id }): string => id),
        },
        reason: `the action anchored ${anchor} is not placed earlier in the composition`,
        fix: `give the answered action the anchor ${anchor} and compose it before this action`,
      })], ...(warnings === undefined ? {} : { warnings }) };
    return {
      success: true,
      ...(warnings === undefined ? {} : { warnings }),
      value: {
        subject: placed.subject,
        name: placed.name,
        family: placed.motion.family ?? placed.name,
        params: placed.params,
        motion: placed.motion,
        offset: placed.offset,
        entryTime: placed.entryTime,
        end: placed.end,
      },
    };
  };
}
