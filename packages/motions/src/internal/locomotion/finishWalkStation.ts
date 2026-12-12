import type {
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieResult,
} from "@automovie/interface";

import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { prepareWalkClockPosture } from "../walk-tempo/prepareWalkClockPosture";

type Plan = IAutoMovieResult<IAutoMovieMotionHumanActionPlan, IAutoMovieMotionError, IAutoMovieMotionHumanActionPlan | null>;

/** Keep walking only while the failed formation still supplies a slot. */
export function finishWalkStation(
  station: IAutoMovieResult<unknown, IAutoMovieMotionError, unknown>,
  duration: number | undefined,
  planned: Plan,
): Plan {
  const result: Plan = withContactWarnings(planned, station);
  if (station.success) return result;
  const plan: IAutoMovieMotionHumanActionPlan | null = planned.value;
  const end: number = Math.min(duration ?? 0, plan?.end ?? 0);
  const errors: readonly IAutoMovieMotionError[] = planned.success
    ? station.errors
    : [...station.errors, ...planned.errors];
  if (plan === null || end <= 0)
    return { ...result, success: false, value: null, errors };
  const scale: number = plan.end / end;
  const events: IAutoMovieMotionEvent[] = plan.events.filter(
    (event: IAutoMovieMotionEvent): boolean => event.name !== "arrive" && event.time <= end,
  );
  const contacts: IAutoMovieMotionHumanContactWindow[] = [];
  for (const contact of plan.contacts)
    if (contact.start * scale < 1)
      contacts.push({
        ...contact,
        start: contact.start * scale,
        end: Math.min(1, contact.end * scale),
      });
  return {
    ...result,
    success: false,
    errors,
    value: {
      ...plan,
      end,
      events,
      contacts,
      ...prepareWalkClockPosture(plan, (t: number): number => Math.min(t, end)),
    },
  };
}
