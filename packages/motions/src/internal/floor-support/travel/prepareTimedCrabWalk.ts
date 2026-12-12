import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanCrabWalk,
  IAutoMovieResult,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanPhases,
} from "../../../authoring/AutoMovieMotionHumanPhases";
import {
  AutoMovieMotionHumanVariation,
} from "../../../authoring/AutoMovieMotionHumanVariation";
import { prepareHumanPlan } from "../../action-preparation/prepareHumanPlan";
import type { ICrabWalkRoute } from "./ICrabWalkRoute";
import { measureCrabWalkRoute } from "./measureCrabWalkRoute";
import { planHumanCrabWalk } from "./planHumanCrabWalk";

/** Apply a single duration draw across the whole strides of the measured route. */
export function prepareTimedCrabWalk(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanCrabWalk.IParams,
  timing: IAutoMovieMotionHumanBase.ICrabWalkTiming,
): IAutoMovieResult<IAutoMovieMotionHumanBase.IPreparedCrabWalk, IAutoMovieMotionError, null> {
  const route: ICrabWalkRoute = measureCrabWalkRoute(
    props.to,
    context.body.measure.stature,
  );
  const { value: cycle } = AutoMovieMotionHumanVariation.quantity(context, {
    range: timing.cycle,
  });
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"lowering" | "settled" | "arrived">> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "lowering", length: timing.settle, fixed: true, event: false },
        { name: "settled", length: cycle * route.cycles, fixed: true },
        { name: "arrived", length: 0 },
      ],
    });
  if (!clock.success) return clock;
  const phases: IAutoMovieMotionHumanBase.IPreparedCrabWalk["phases"] = clock.value;
  const plan: ReturnType<typeof planHumanCrabWalk> = planHumanCrabWalk(
    context, { ...props, phases, start: "start", settled: "settled", arrived: "arrived" }, route,
  );
  const result: ReturnType<typeof prepareTimedCrabWalk> = plan.success
    ? { ...plan, value: { phases, base: prepareHumanPlan(plan.value) } }
    : plan;
  return clock.warnings === undefined
    ? result
    : { ...result, warnings: [...clock.warnings, ...(result.warnings ?? [])] };
}
