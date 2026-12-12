import type { IAutoMovieEntity, IAutoMovieMotionEntityPlan, IAutoMovieMotionError, IAutoMovieResult, IAutoMovieRigidTransform } from "@automovie/interface";

import { holdEntityPlan } from "../../nonhuman-transport/holdEntityPlan";
import type { IFixtureFinding } from "./IFixtureFinding";

/** Report an authored refusal while retaining the installed or already prepared state. */
export function refuseFixture<Link extends string>(
  { entity, placement }: { entity: IAutoMovieEntity<Link>; placement: IAutoMovieRigidTransform },
  act: string,
  filmTime: number,
  findings: IFixtureFinding | readonly IFixtureFinding[],
  plan?: IAutoMovieMotionEntityPlan<Link>,
): IAutoMovieResult.IFailure<IAutoMovieMotionEntityPlan<Link>, IAutoMovieMotionError> {
  return {
    success: false,
    value: plan ?? holdEntityPlan(entity, placement, filmTime),
    errors: ("axis" in findings ? [findings] : findings).map(({ axis, value, feasible, reason, fix, source }) => ({
      domain: "motion", kind: "parameter", severity: "error", performer: entity.id, act, instance: 0,
      path: `$input.${axis}`, axis, value, feasible, reason, expected: fix, fix,
      ...(source === undefined ? {} : { source }),
      location: { subject: entity.id, filmTime, point: { ...placement.position } },
    })),
  };
}
