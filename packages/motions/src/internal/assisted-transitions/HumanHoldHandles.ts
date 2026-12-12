import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanHoldHandles,
  IAutoMovieMotionHumanPhases,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanGrip } from "../../authoring/AutoMovieMotionHumanGrip";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import type { HandlesInstant } from "./HandlesInstant";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/**
 * Keep both of a walker's hands on a moving implement's two handles, as a
 * ploughman holds a walking plough.
 *
 * An overlay on the walk underneath (`Base.entered`), which keeps the steps
 * and the trunk. Each hand grips its handle where the implement has it at
 * every second (`AutoMovieMotionHumanGrip.on`, the arm's one planned
 * trajectory onto the moving site, the digits closing on its solid), from the
 * start until `handlesOn`, holds it, opens at `handlesOff` and is back on the
 * walk's arm swing by the end. The reach and the release take `transition`
 * seconds each, the hold the rest of `duration`.
 *
 * Refused: `parameter` on `transition` when the reach and the release do not
 * leave a hold (`transition` not above 0, or twice it not below `duration`);
 * `base` on `carrier` with no walk underneath; and `Grip.on`'s refusals for a
 * handle the implement does not declare or the arm cannot reach.
 */
export function HumanHoldHandles(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanHoldHandles>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const {
    on,
    left = "leftHandle",
    right = "rightHandle",
    duration,
    transition,
  } = context.params;
  if (transition <= 0 || 2 * transition >= duration)
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "transition",
      value: transition,
      feasible: {
        kind: "range",
        minimum: 0,
        maximum: duration / 2,
        unit: "s",
        open: "both",
      },
      reason: "the reach and the release leave no hold between them",
      fix: "give a transition above 0 and shorter than half the duration",
    }]);
  if (context.carrier === undefined)
    return humanValidationFailure(context, [{
      kind: "base",
      axis: "carrier",
      value: context.entry.base.kind,
      reason: "the handles are held over a walk that owns the steps",
      fix: "put holdHandles over an authored walk",
    }], 0, context.entry.posture.root);
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"reach" | "held" | "letGo", "handlesOn" | "handlesOff">> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "reach", length: transition, fixed: true },
        { name: "held", length: duration - 2 * transition, still: true },
        { name: "letGo", length: transition, fixed: true },
      ],
      names: { held: "handlesOn", letGo: "handlesOff" },
    });
  if (!clock.success) return clock;
  const phases: IAutoMovieMotionHumanPhases<HandlesInstant> = clock.value;
  return AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    overlay: true,
    base: { ...clock, value: AutoMovieMotionHumanBase.entered(context, { phases }) },
    parts: (["left", "right"] as const).map(
      (side: AutoMovieHumanSide) =>
        AutoMovieMotionHumanGrip.on(context, {
          phases,
          target: {
            type: "site",
            entity: on,
            site: side === "left" ? left : right,
          },
          side,
          time: "held",
          release: "letGo",
          back: "end",
        }),
    ),
  });
}
