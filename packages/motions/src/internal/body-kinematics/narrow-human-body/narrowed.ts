import type {
  IAutoMovieAngleRange,
  IAutoMovieJointConstraint,
  IAutoMovieMotionHumanLimits,
} from "@automovie/interface";

/**
 * A joint constraint narrowed to clinical ranges: each present axis
 * intersected with the range, a swing-twist limit's twist likewise, and a
 * flexed abduction's cap held under the abduction's maximum. An absent axis
 * stays locked.
 */
export function narrowed(
  own: IAutoMovieJointConstraint,
  joint: IAutoMovieMotionHumanLimits.IJoint,
): IAutoMovieJointConstraint {
  const cut = (
    interval: IAutoMovieAngleRange,
    range: IAutoMovieMotionHumanLimits.IRange,
  ): IAutoMovieAngleRange => ({
    min: Math.max(interval.min, range.minimum),
    max: Math.min(interval.max, range.maximum),
  });
  return {
    ...own,
    flexion: own.flexion === null ? null : cut(own.flexion, joint.flexion),
    abduction:
      own.abduction === null ? null : cut(own.abduction, joint.abduction),
    twist: own.twist === null ? null : cut(own.twist, joint.twist),
    ...(own.swingTwist === undefined || own.swingTwist === null
      ? {}
      : {
          swingTwist: {
            ...own.swingTwist,
            twist: cut(own.swingTwist.twist, joint.twist),
          },
        }),
    ...(own.abductionFlexed === undefined || own.abductionFlexed === null
      ? {}
      : {
          abductionFlexed: {
            ...own.abductionFlexed,
            max: Math.min(own.abductionFlexed.max, joint.abduction.maximum),
          },
        }),
    ...(own.twistFlexed === undefined || own.twistFlexed === null
      ? {}
      : {
          twistFlexed: {
            ...own.twistFlexed,
            max: Math.min(own.twistFlexed.max, joint.twist.maximum),
          },
        }),
  };
}
