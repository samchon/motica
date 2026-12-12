import type {
  AutoMovieMotionHumanChannel,
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanIntercept,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { admitHumanEntryFreeHand } from "../action-entry/requireHumanEntryFreeHand";
import type { IHumanPlan } from "../action-preparation/IHumanPlan";
import { planHumanAction } from "../action-preparation/planHumanAction";
import { prepareHumanPlan } from "../action-preparation/prepareHumanPlan";
import { prepareStageCatch } from "../prop-interception/prepareStageCatch";
import { prepareHumanBeneathObservation } from "../reference-frames/prepareHumanBeneathObservation";
import { readAdmittedHumanPosture } from "../reference-frames/readAdmittedHumanPosture";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { readPreparedHumanPlan } from "../action-preparation/readPreparedHumanPlan";
import { withContactWarnings } from "../partner-contact/withContactWarnings";

/** Prepare a one-hand pocket capture over the displayed base. */
export function interceptTakeGloved<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanIntercept.IGloved<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, IAutoMovieMotionHumanPreparedPart | null> {
  const { phases, time, ball, partner, glove, side }: IAutoMovieMotionHumanIntercept.IGloved<Instant> = props;
  const contact: number = phases.time(time);
  const free: ReturnType<typeof admitHumanEntryFreeHand> = admitHumanEntryFreeHand(context, { side, axis: "side" });
  if (!free.success) return free;
  const observed: ReturnType<typeof prepareHumanBeneathObservation> = prepareHumanBeneathObservation(context, phases.end);
  const beneath: ReturnType<typeof readAdmittedHumanPosture> = readAdmittedHumanPosture(observed);
  const staged: ReturnType<typeof prepareStageCatch> = prepareStageCatch({
    ...context,
    params: { ball, partner, glove, hands: "one", hand: side },
  }, {
    time: contact,
    observe: (t: number): ReturnType<typeof observed> => observed(Math.min(t, phases.end)),
    posture: (t: number): IAutoMovieMotionHumanPosture => beneath(Math.min(t, phases.end)),
  });
  function preview(
    refused: IAutoMovieResult.IFailure<IAutoMovieMotionHumanActionPlan | null, IAutoMovieMotionError>,
  ): IAutoMovieResult.IFailure<IAutoMovieMotionHumanPreparedPart | null, IAutoMovieMotionError> {
    return {
      ...refused,
      value: refused.value === null ? null : prepareHumanPlan(planHumanAction(refused.value, true), {
        name: "intercept.glove",
        channels: [`${side}Arm`, `${side}Hand`],
        start: 0,
        end: refused.value.end,
      }),
    };
  }
  if (!staged.success) return preview(staged);
  const { plan }: typeof staged.value = staged.value;
  const secured: number = plan.events.find(({ name }: IAutoMovieMotionEvent): boolean => name === "secured")!.time;
  const end: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("phases.end", phases.end, {
    kind: "range", minimum: secured, maximum: null, unit: "s",
  });
  if (!end.success) return withContactWarnings(end, staged);
  const fitted: ReturnType<typeof readPreparedHumanPlan> = readPreparedHumanPlan(plan);
  if (!fitted.success) return preview(withContactWarnings(fitted, staged));
  const motion: IHumanPlan = planHumanAction({
    ...fitted.value,
    ...(plan.hands === undefined ? {} : { hands: plan.hands }),
    ...(plan.holds === undefined ? {} : { holds: plan.holds }),
  }, true);
  const scale: number = plan.end / phases.end;
  const hand: "leftHand" | "rightHand" = `${side}Hand`;
  const channels: AutoMovieMotionHumanChannel[] = [`${side}Arm`, hand];
  const value: IAutoMovieMotionHumanPreparedPart = prepareHumanPlan({
    ...motion,
    end: phases.end,
    events: motion.events.filter(({ time: t }) => t <= phases.end),
    contacts: motion.contacts.filter(({ part }) => part === hand).map((window) => ({
      ...window,
      start: window.start * scale,
      end: Math.min(1, window.end * scale),
    })),
    holds: (motion.holds ?? []).map((hold) => ({ ...hold, start: hold.start * scale })),
  }, {
    name: "intercept.glove", channels,
    start: plan.events[0]!.time, end: phases.end,
  });
  return withContactWarnings({ ...fitted, value }, staged);
}
