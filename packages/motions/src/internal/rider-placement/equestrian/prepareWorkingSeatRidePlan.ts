import type {
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
} from "@automovie/interface";

import type { Frame } from "./Frame";
import type { IWorkingSeatRideFixed } from "./IWorkingSeatRideFixed";
import type { IWorkingSeatRidePlanPlan } from "./IWorkingSeatRidePlanPlan";
import type { IWorkingSeatRidePlanWritten } from "./IWorkingSeatRidePlanWritten";
import type { WorkingSeatRideDesign } from "./WorkingSeatRideDesign";
import { prepareWorkingSeatRideSelect } from "./prepareWorkingSeatRideSelect";

/**
 * The native working-seat ride. It proposes torso articulation only when
 * keeping the original feet requires it. A complete actual pair judgement and
 * both actual sole positions admit a candidate.
 *
 * The plan keeps the original ride's end, events, contacts, holds and base.
 * Its posture reader hands out the selected candidate's immutable posture
 * record — a caller that changes it copies on write, as every posture read
 * is — so a posture whose goals carry a family's readers (functions a deep
 * clone cannot carry) serves, and `postureWithFrame` reads the same posture
 * with the carrier frame that placed it. From `fixedStart`, both read the
 * one sample prepared there.
 */
export function prepareWorkingSeatRidePlan(
  plan: IAutoMovieMotionHumanActionPlan,
  body: IAutoMovieMotionHumanBody,
  design: WorkingSeatRideDesign,
  frame: Frame,
  fixedStart: number | undefined,
): IWorkingSeatRidePlanPlan {
  const select: (
    written: IWorkingSeatRidePlanWritten,
  ) => IWorkingSeatRidePlanWritten = prepareWorkingSeatRideSelect(body, design);
  const fixed: IWorkingSeatRideFixed | undefined =
    fixedStart === undefined
      ? undefined
      : { start: fixedStart, sample: select(frame(fixedStart)) };
  const sample = (t: number): IWorkingSeatRidePlanWritten =>
    fixed !== undefined && t >= fixed.start ? fixed.sample : select(frame(t));
  return {
    end: plan.end,
    events: plan.events,
    contacts: plan.contacts,
    ...(plan.holds !== undefined ? { holds: plan.holds } : {}),
    base: plan.base,
    posture: (t: number): IAutoMovieMotionHumanPosture => sample(t).posture,
    postureWithFrame: (t: number): IWorkingSeatRidePlanWritten => {
      const read: IWorkingSeatRidePlanWritten = sample(t);
      return { posture: read.posture, frame: read.frame };
    },
  };
}
