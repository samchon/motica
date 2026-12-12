import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanRide,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanPhases } from "../../../authoring/AutoMovieMotionHumanPhases";
import type { IHumanPlan } from "../../action-preparation/IHumanPlan";
import { prepareHumanPlan } from "../../action-preparation/prepareHumanPlan";
import { readHumanActionPlan } from "../../action-preparation/readHumanActionPlan";
import { humanRideRide } from "./humanRideRide";

/**
 * Plan the seated ride once and lay its span on the action's clock.
 */
export function prepareBaseSeatedRide(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanRide.IParams,
): IAutoMovieResult<IAutoMovieMotionHumanBase.IPreparedSeatedRide, IAutoMovieMotionError, IAutoMovieMotionHumanBase.IPreparedSeatedRide | null> {
  const planned: ReturnType<typeof humanRideRide.plan> = humanRideRide.plan({ ...context, params: props });
  let ride: NonNullable<typeof planned.value>;
  if (planned.success) ride = planned.value;
  else {
    if (planned.value === null) return { ...planned, value: null };
    ride = planned.value;
  }
  const placed: ReturnType<typeof readHumanActionPlan> = readHumanActionPlan(ride, context);
  const errors: IAutoMovieMotionError[] = [
    ...(planned.success ? [] : planned.errors),
    ...(placed.success ? [] : placed.errors),
  ];
  const warnings: IAutoMovieMotionError[] = [...(planned.warnings ?? []), ...(placed.warnings ?? [])];
  const motion: IHumanPlan | null = placed.value;
  if (motion === null) return { success: false, value: null, errors, warnings };
  const timed: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"riding">> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      {
        name: "riding",
        length: { type: "at", time: motion.end },
        event: false,
      },
    ],
  });
  warnings.push(...(timed.warnings ?? []));
  const findings: Pick<IAutoMovieResult<unknown, IAutoMovieMotionError>, "warnings"> =
    warnings.length === 0 ? {} : { warnings };
  if (!timed.success)
    return {
      ...timed,
      errors: [...errors, ...timed.errors],
      ...findings,
    };
  const value: IAutoMovieMotionHumanBase.IPreparedSeatedRide = {
    phases: timed.value,
    base: prepareHumanPlan(motion),
  };
  return planned.success && placed.success
    ? { success: true, value, ...findings }
    : { success: false, value, errors, ...findings };
}
