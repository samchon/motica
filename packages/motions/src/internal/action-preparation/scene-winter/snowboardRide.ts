import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanScene,
} from "@automovie/interface";

import { HUMAN_SURFACE_AT_END } from "../../ground-contact/surface-motion/HUMAN_SURFACE_AT_END";
import { HUMAN_SURFACE_YIELDS } from "../../ground-contact/surface-motion/HUMAN_SURFACE_YIELDS";
import { humanSurfaceBoardRide } from "../../ground-contact/surface-motion/humanSurfaceBoardRide";
import { admitBindings } from "./admitBindings";
import { admitEdge } from "./admitEdge";
import { prepareWinterPlan } from "./prepareWinterPlan";
import { admitHumanNumericRange } from "../../human-refusal-diagnostics/admitHumanNumericRange";
import { humanValidationFailure } from "../../human-refusal-diagnostics/humanValidationFailure";
import { readHumanFrameProp } from "../../reference-frames/readHumanFrameProp";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";

/**
 * A board ride admitted with each foot on its binding and one chosen edge on
 * the snow at `edgeAt`. It publishes `edge` at that second.
 */
export function snowboardRide(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanScene.ISnowboardRide>,
): ReturnType<typeof prepareWinterPlan> {
  const { on, edgeAt, duration }: IAutoMovieMotionHumanScene.ISnowboardRide = context.params;
  const length: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("duration", duration, {
    kind: "range", minimum: 0, maximum: null, open: "minimum", unit: "s",
  });
  if (!length.success) return length;
  if (edgeAt <= 0 || edgeAt >= duration)
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "edgeAt",
      value: edgeAt,
      feasible: { kind: "range", minimum: 0, maximum: duration, open: "both", unit: "s" },
      reason: "the edge change falls inside the ride",
      fix: "set the edge between the ride's start and end",
    }]);
  const board: IAutoMovieMotionHumanPropReader | undefined = readHumanFrameProp(context, on);
  if (board === undefined)
    return humanValidationFailure(context, [{
      kind: "affordance",
      axis: "on",
      value: on,
      reason: "the named board is absent from the performance",
      fix: "name the board that carries the rider",
    }]);
  const bindings: ReturnType<typeof admitBindings> = admitBindings(context, board);
  const edge: ReturnType<typeof admitEdge> = admitEdge(context, board);
  if (!bindings.success || !edge.success)
    return withContactWarnings({
      success: false,
      value: null,
      errors: [...(bindings.success ? [] : bindings.errors), ...(edge.success ? [] : edge.errors)],
    }, bindings, edge);
  const plan: ReturnType<typeof humanSurfaceBoardRide> = humanSurfaceBoardRide(context, board);
  if (!plan.success) return withContactWarnings(plan, bindings, edge);
  return withContactWarnings(prepareWinterPlan(context, {
    interrupts: HUMAN_SURFACE_AT_END,
    ...(HUMAN_SURFACE_YIELDS === undefined ? {} : { yields: HUMAN_SURFACE_YIELDS }),
  }, plan.value, {
    name: "edge",
    time: edgeAt,
  }), bindings, edge, plan);
}
