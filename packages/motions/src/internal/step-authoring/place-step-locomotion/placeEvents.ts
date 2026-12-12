import type { IAutoMovieMotionEvent } from "@automovie/interface";

import { WALK_FOOT_EVENT } from "../../walk-step-schedule/WALK_FOOT_EVENT";
import type { IStepLocomotionStage as IPlaceStepLocomotionStepLocomotionStage } from "./IStepLocomotionStage";

/** Keep the foot's count across joins and name the final arrival once. */
export function placeEvents(
  stages: readonly IPlaceStepLocomotionStepLocomotionStage[],
  last: IPlaceStepLocomotionStepLocomotionStage,
  arrived: boolean,
): IAutoMovieMotionEvent[] {
  const count: Record<string, number> = {};
  return stages.flatMap((stage): IAutoMovieMotionEvent[] => {
    const { start, plan }: IPlaceStepLocomotionStepLocomotionStage = stage;
    const events: IAutoMovieMotionEvent[] = [];
    for (const event of plan.events) {
      const footfall: RegExpExecArray | null =
        WALK_FOOT_EVENT.exec(event.name);
      const time: number = start + event.time;
      if (footfall !== null) {
        const stem: string = footfall[1]! + footfall[2]!;
        const next: number = (count[stem] ?? 0) + 1;
        count[stem] = next;
        events.push({ ...event, name: `${stem}${next}`, time });
      } else if (stage === last && (arrived || event.name !== "arrive"))
        events.push({ ...event, time });
    }
    return events;
  });
}
