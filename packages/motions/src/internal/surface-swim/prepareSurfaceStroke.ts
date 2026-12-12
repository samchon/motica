import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanSwim,
  IAutoMovieMotionManner,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IHumanPlan } from "../action-preparation/IHumanPlan";
import { placeHumanActionResult } from "../action-preparation/placeHumanActionResult";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import type { IHumanMotionAbortProps } from "../human-refusal-diagnostics/IHumanMotionAbortProps";
import { createHumanRangeRefusal } from "../human-refusal-diagnostics/createHumanRangeRefusal";
import { noHumanMotionValue } from "../human-refusal-diagnostics/noHumanMotionValue";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { readMotionManner } from "../phase-clock/readMotionManner";
import { SURFACE_SWIM_CYCLE_CLEAR } from "./SURFACE_SWIM_CYCLE_CLEAR";
import { planSurfaceSwimCycle } from "./planSurfaceSwimCycle";
import { planSwimSurfacePaddle } from "./planSwimSurfacePaddle";
import { prepareSurfaceSwimTransfer } from "./prepareSurfaceSwimTransfer";
import { plan as swimStrokePlan } from "./swim-stroke/plan";

/**
 * Prepare the surface stroke from the displayed entry and water plane. The
 * surface action and pool race use their authored travel. The in-place base
 * supplies its already admitted cycle count instead.
 */
export function prepareSurfaceStroke(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSwim.IParams>,
  inPlace?: { cycles: number },
): IAutoMovieResult<IHumanPlan, IAutoMovieMotionError, IHumanPlan | null> {
  const { body, params } = context;
  const { kind, count, turn, manner }: IAutoMovieMotionHumanSwim.IParams =
    params;
  const stationary: boolean = inPlace !== undefined;
  const requested: number = count ?? (kind === "falter" ? 1 : 3);
  const cycles: number = inPlace?.cycles ?? Math.round(requested);
  if (!Number.isInteger(cycles) || cycles < 1)
    return createHumanRangeRefusal("count", requested, {
      kind: "range", minimum: 1, maximum: null, whole: true, unit: "",
    }, (finding: IHumanMotionAbortProps): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> =>
      refuseHumanMotion({ ...finding, performer: context.subject }, context.offset, context.entry.posture.root),
    );
  if (!stationary && kind === "falter") {
    const single: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("count", cycles, {
      kind: "range", minimum: 1, maximum: 1, unit: "",
    });
    if (!single.success) return single;
  }
  const turned: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("turn", turn ?? 0, {
    kind: "range",
    minimum: kind === "dogPaddle" ? -90 : 0,
    maximum: kind === "dogPaddle" ? 90 : 0,
    unit: "deg",
  });
  if (!turned.success) return turned;
  const styled: ReturnType<typeof readMotionManner> = readMotionManner(context, manner);
  if (!styled.success) return styled;
  const modifiers: IAutoMovieMotionManner.IModifiers = styled.value;
  const { entry, connect } = prepareSurfaceSwimTransfer(
    context,
    modifiers.tempo,
  );
  const water: number = params.water ?? entry.root.y + body.measure.chestHeight;
  let plan: IAutoMovieResult<IAutoMovieMotionHumanActionPlan, IAutoMovieMotionError, IAutoMovieMotionHumanActionPlan | null>;
  if (kind === "dogPaddle" || kind === "falter")
    plan = { success: true, value: planSwimSurfacePaddle({
      body,
      entry,
      water,
      cycles,
      tempo: modifiers.tempo,
      turn: turned.value,
      falter: kind === "falter",
      stationary,
    }) };
  else if (kind === "treadWater" || kind === "frontCrawl")
    plan = planSurfaceSwimCycle(context, {
      entry,
      water,
      prone: kind === "frontCrawl",
      stationary,
      cycles,
      modifiers,
    });
  else
    plan = swimStrokePlan(
      {
        body,
        entry,
        stroke: kind,
        water,
        cycles,
        tempo: modifiers.tempo,
        stationary,
      },
      SURFACE_SWIM_CYCLE_CLEAR,
    );
  const value: IAutoMovieMotionHumanActionPlan | null = plan.value;
  const result: ReturnType<typeof prepareSurfaceStroke> = value === null
    ? noHumanMotionValue(plan)
    : placeHumanActionResult({ ...plan, value: connect(value) }, context);
  const warnings: IAutoMovieMotionError[] = [...(styled.warnings ?? []), ...(result.warnings ?? [])];
  return warnings.length === 0 ? result : { ...result, warnings };
}
