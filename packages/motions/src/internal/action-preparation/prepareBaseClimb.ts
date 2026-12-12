import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { posture as humanSupportCarryPosture } from "../carrier-support/human-support-carry/posture";
import { transformPosture } from "../carrier-support/human-support-carry/transformPosture";
import type { IBaseClimbCourse as IClimbPlan } from "../climbing/IBaseClimbCourse";
import type { IHumanClimbPrefix } from "../climbing/IHumanClimbPrefix";
import { readBaseClimbArrivals as arrivals } from "../climbing/readBaseClimbArrivals";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { retimeBasePhasePlan } from "../phase-clock/retimeBasePhasePlan";
import type { IHumanPlan } from "./IHumanPlan";
import { prepareBaseClimbCourse as prepareCourse } from "./prepareBaseClimbCourse";
import { prepareHumanPlan } from "./prepareHumanPlan";

/** Place the shared climb course on its authored window. */
export function prepareBaseClimb<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.IClimb<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, IHumanClimbPrefix | null> {
  const clock = readHumanValidation(context, () => ({ start: props.phases.time(props.start), end: props.phases.time(props.end) }));
  if (!clock.success) return clock;
  const { start, end } = clock.value;
  if (!(0 <= start && start < end && end <= props.phases.end))
    return refuseHumanMotion({
      kind: "parameter", axis: "end", value: end,
      reason: "the climb window must be ordered within the action",
      fix: "place the end after the start within the phases",
    });
  const horizon: number = props.phases.end - start;
  const prepared = prepareCourse(context, props, start, horizon);
  if (!prepared.success && prepared.value === null) return { ...prepared, value: null };
  const plan: IClimbPlan = prepared.value!;
  const short = end - start < plan.end - 1e-9
    ? refuseHumanMotion({
      kind: "parameter", axis: "end", value: end,
      feasible: { kind: "range", minimum: start + plan.end, maximum: props.phases.end, unit: "s" },
      reason: "the allotted seconds shorten the fitted course",
      fix: "end the climb at or after its measured duration",
    }) : undefined;

  const complete = prepared.success && short === undefined;
  const sourceEnd = complete ? plan.end : Math.min(end - start, plan.end);
  const filmEnd = complete ? end : start + sourceEnd;
  const scale: number = complete ? (end - start) / plan.end : 1;
  const events: readonly IAutoMovieMotionEvent[] = [
    ...plan.events,
    ...arrivals(plan).map(
      (time, i): IAutoMovieMotionEvent => ({ name: `move${i + 1}`, time }),
    ),
  ].filter(({ time }) => time <= sourceEnd)
    .map(({ name, time }): IAutoMovieMotionEvent => ({ name, time: placed(time) }));
  const { base: _base, ...prefix } = plan;
  const mapped: ReturnType<typeof retimeBasePhasePlan> = retimeBasePhasePlan(
    complete ? plan : { ...prefix,
      contacts: plan.contacts.filter(({ start }) => start * plan.end <= sourceEnd) },
    [
      { time: start, source: 0 },
      { time: filmEnd, source: sourceEnd },
    ],
    complete ? props.phases.end : filmEnd,
    events,
    context,
  );
  if (!mapped.success)
    return withContactWarnings({
      ...mapped,
      errors: [...(prepared.success ? [] : prepared.errors), ...(short?.errors ?? []), ...mapped.errors],
    }, prepared);
  const retimed: IHumanPlan = mapped.value;
  const part: IAutoMovieMotionHumanPreparedPart = prepareHumanPlan(
    plan.anchorVelocity === undefined
      ? retimed
      : carryCourse(retimed, plan.anchorVelocity),
  );
  if (!complete) return withContactWarnings({
    success: false,
    value: { ...part, end: filmEnd },
    errors: [...(prepared.success ? [] : prepared.errors), ...(short?.errors ?? [])],
  }, prepared, mapped);
  if (props.route.type !== "hands") return withContactWarnings({ ...mapped, value: part }, prepared);
  // The last transfer releases its outgoing grip at the course end. Only the
  // last grip continues through an authored tail after that transfer.
  const value: IAutoMovieMotionHumanPreparedPart = {
    ...part,
    contacts: plan.contacts.map(
      (contact, i): IAutoMovieMotionHumanPreparedContact => ({
        ...contact,
        start: i === 0 ? 0 : placed(contact.start * plan.end) / props.phases.end,
        end: i === plan.contacts.length - 1
          ? 1
          : placed(contact.end * plan.end) / props.phases.end,
      }),
    ),
  };
  return withContactWarnings({ ...mapped, value }, prepared);

  function placed(time: number): number {
    return time === sourceEnd ? filmEnd : start + time * scale;
  }
}

/** The bar follows film seconds, including both holds outside the course. */
function carryCourse(plan: IHumanPlan, velocity: IAutoMovieVector3): IHumanPlan {
  const { still: _still, legsStill: _legsStill, ...moving } = plan;
  const turn = AutoMovieEngineQuaternion.identity();
  return {
    ...moving,
    ...transformPosture(plan, (posture, t) => {
      const delta = AutoMovieEngineVector3.scale(velocity, t);
      return humanSupportCarryPosture({
        point: (point) => AutoMovieEngineVector3.add(point, delta),
        turn, yaw: 0,
      }, posture);
    }),
  };
}
