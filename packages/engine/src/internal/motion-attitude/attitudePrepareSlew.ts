import type {
  IAutoMovieMotionProfile,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieEngineQuaternion } from "../../math/AutoMovieEngineQuaternion";
import { AutoMovieEngineVector3 } from "../../math/AutoMovieEngineVector3";
import type { AutoMovieEngineMotionAttitude } from "../../motion/AutoMovieEngineMotionAttitude";
import { AutoMovieEngineMotionProfile } from "../../motion/AutoMovieEngineMotionProfile";
import type { IAutoMovieEngineKernelError } from "../../motion/IAutoMovieEngineKernelError";

/**
 * Turns a body between two attitudes about one fixed axis, from rest to rest
 * and within its limits.
 */
export function attitudePrepareSlew(
  props: AutoMovieEngineMotionAttitude.ISlew,
): IAutoMovieResult<AutoMovieEngineMotionAttitude.ISlewPlan, IAutoMovieEngineKernelError<AutoMovieEngineMotionProfile.ProfileRefusal>, null> {
  const start: IAutoMovieQuaternion = AutoMovieEngineQuaternion.normalize(
    props.from,
  );
  const turn: IAutoMovieQuaternion = AutoMovieEngineQuaternion.normalize(
    AutoMovieEngineQuaternion.multiply(
      props.to,
      AutoMovieEngineQuaternion.inverse(start),
    ),
  );
  const sign: number = turn.w < 0 ? -1 : 1;
  const sine: number = Math.hypot(turn.x, turn.y, turn.z);
  const axis: IAutoMovieVector3 =
    sine === 0
      ? { x: 0, y: 1, z: 0 }
      : AutoMovieEngineVector3.scale(turn, sign / sine);
  const angle: number =
    (2 * Math.atan2(sine, sign * turn.w)) / AutoMovieEngineQuaternion.DEG2RAD;
  const about: (angleDeg: number) => IAutoMovieQuaternion =
    AutoMovieEngineQuaternion.prepareAxisAngle(axis);
  const planned: ReturnType<typeof AutoMovieEngineMotionProfile.prepare> =
    AutoMovieEngineMotionProfile.prepare({
      type: "jerk-limited",
      from: 0,
      to: angle,
      start: props.start,
      rate: props.rate,
      acceleration: props.acceleration,
      jerk: props.jerk,
    });
  if (!planned.success) return planned;
  const profile: IAutoMovieMotionProfile.IPlan = planned.value;
  return { ...planned, value: {
    start: profile.start,
    end: profile.end,
    angle,
    at: (t: number): AutoMovieEngineMotionAttitude.IState => {
      const state: IAutoMovieMotionProfile.IState = profile.at(t);
      return {
        rotation: AutoMovieEngineQuaternion.normalize(
          AutoMovieEngineQuaternion.multiply(about(state.value), start),
        ),
        angularVelocity: AutoMovieEngineVector3.scale(
          axis,
          state.rate * AutoMovieEngineQuaternion.DEG2RAD,
        ),
      };
    },
  } };
}
