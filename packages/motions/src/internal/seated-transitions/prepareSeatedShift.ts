import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanShift,
  IAutoMovieResult,
} from "@automovie/interface";

import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { readHumanActionPlan } from "../action-preparation/readHumanActionPlan";
import { prepareHumanPlan } from "../action-preparation/prepareHumanPlan";
import { admitStationarySeat } from "../assisted-transitions/seat/admitStationarySeat";
import { admitExpectedHumanBase } from "../entry-support/expectHumanBase";
import { plan as shiftPlan } from "../foot-support/shift/plan";
import { SHIFT_INTERRUPTS } from "./prepare-seated-shift/SHIFT_INTERRUPTS";

/** Register a signed seat shift on the planner's own slide and hold clock. */
export function prepareSeatedShift(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanShift.IParams>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const entry: ReturnType<typeof admitExpectedHumanBase> = admitExpectedHumanBase(context, "seated");
  if (!entry.success) return entry;
  const planned: ReturnType<typeof shiftPlan> = shiftPlan(context);
  if (!planned.success) return planned;
  const plan: typeof planned.value = planned.value;
  const supports: ReturnType<typeof admitStationarySeat> = admitStationarySeat(context, plan.end);
  if (!supports.success) return withContactWarnings(supports, planned);
  const clock: IAutoMovieResult<IAutoMovieMotionHumanPhases<"start" | "shift" | "end">, IAutoMovieMotionError, null> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [{ name: "shift", length: plan.end, fixed: true, event: false }],
    });
  if (!clock.success) return withContactWarnings(clock, planned, supports);
  const phases: IAutoMovieMotionHumanPhases<"start" | "shift" | "end"> = clock.value;
  const placed: ReturnType<typeof readHumanActionPlan> = readHumanActionPlan(plan, context);
  if (!placed.success && placed.value === null)
    return withContactWarnings({ ...placed, value: null }, entry, planned, supports, clock);
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: { ...placed, value: prepareHumanPlan(placed.value!) },
    parts: [],
    family: "shift",
    ...(placed.success ? { decisive: "seatContact" } : {}),
    interrupts: SHIFT_INTERRUPTS,
  }), entry, planned, supports, clock);
}
