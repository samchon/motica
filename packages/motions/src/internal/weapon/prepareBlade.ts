import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanAuthoring,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { placeHumanActionResult } from "../action-preparation/placeHumanActionResult";
import { prepareHumanPlan } from "../action-preparation/prepareHumanPlan";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type { IStagedBladeLaw } from "./IStagedBladeLaw";

/** Plan a blade law once and stage its motion as one fixed phase. */
export function prepareBlade<P extends object>(
  context: IAutoMovieMotionHumanActionContext,
  law: IStagedBladeLaw<P>,
  params: P,
): IAutoMovieResult<IAutoMovieMotionHumanAuthoring.IPrepare, IAutoMovieMotionError, null> {
  const planned: ReturnType<IStagedBladeLaw<P>["plan"]> = law.plan({
    ...context,
    params,
  });
  if (!planned.success) return planned;
  const plan: IAutoMovieMotionHumanActionPlan = planned.value;
  const placed: ReturnType<typeof placeHumanActionResult> = placeHumanActionResult(planned, context);
  if (!placed.success) return { ...placed, value: null };
  const motion: typeof placed.value = placed.value;
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"staging">> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      { name: "staging", length: motion.end, fixed: true, event: false },
    ],
  });
  if (!clock.success) return withContactWarnings(clock, placed);
  const phases: typeof clock.value = clock.value;
  const yields: IAutoMovieMotionHumanActionPlan["yields"] =
    plan.yields ?? law.yields;
  const value: IAutoMovieMotionHumanAuthoring.IPrepare = {
    phases,
    base: prepareHumanPlan(motion),
    parts: [],
    family: law.family ?? law.name,
    interrupts: law.interrupts,
    ...(law.accepts === undefined ? {} : { accepts: law.accepts }),
    ...(law.overlay === undefined ? {} : { overlay: law.overlay }),
    ...(law.physical === undefined ? {} : { physical: law.physical }),
    ...(law.balance === undefined ? {} : { balance: law.balance }),
    ...(plan.physicalWindow === undefined
      ? {}
      : { physicalWindow: plan.physicalWindow }),
    ...(plan.contact === undefined ? {} : { decisive: plan.contact }),
    ...(yields === undefined ? {} : { yields }),
  };
  return withContactWarnings({ ...clock, value }, placed);
}
