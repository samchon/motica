import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanShift,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { planHumanAction } from "../action-preparation/planHumanAction";
import { prepareHumanPlan } from "../action-preparation/prepareHumanPlan";
import { admitStationarySeat } from "../assisted-transitions/seat/admitStationarySeat";
import { admitExpectedHumanBase } from "../entry-support/expectHumanBase";
import { plan as shiftPlan } from "../foot-support/shift/plan";
import { SHIFT_INTERRUPTS } from "./prepare-seated-shift/SHIFT_INTERRUPTS";

/** Register a signed seat shift on the planner's own slide and hold clock. */
export function prepareSeatedShift(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanShift.IParams>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, null> {
  const entry: ReturnType<typeof admitExpectedHumanBase> = admitExpectedHumanBase(context, "seated");
  if (!entry.success) return entry;
  const planned = shiftPlan(context);
  if (!planned.success) return planned;
  const plan = planned.value;
  const supports = admitStationarySeat(context, plan.end);
  if (!supports.success) return supports;
  const value = AutoMovieMotionHumanAuthoring.prepare(context, {
    phases: AutoMovieMotionHumanPhases.sequence(context, {
      phases: [{ name: "shift", length: plan.end, fixed: true, event: false }],
    }),
    base: prepareHumanPlan(planHumanAction(plan, context)),
    parts: [],
    family: "shift",
    decisive: "seatContact",
    interrupts: SHIFT_INTERRUPTS,
  });
  return { ...planned, value };
}
