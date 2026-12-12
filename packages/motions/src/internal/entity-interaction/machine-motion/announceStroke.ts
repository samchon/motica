import type { IAutoMovieMotionProp } from "@automovie/interface";

/** Publish a bounded actuator's departure and arrival. */
export function announceStroke<Link extends string>(
  result: IAutoMovieMotionProp.IArticulateResult<Link>,
): IAutoMovieMotionProp.IArticulateResult<Link> {
  if (!result.success) return result;
  const { value: plan } = result;
  return {
    ...result,
    value: {
      ...plan,
      instants: [
        { name: "depart", time: plan.start },
        { name: "arrive", time: plan.end },
      ],
    },
  };
}
