import { AutoMovieEngineMotionAttitude, type AutoMovieEngineMotionProfile, type IAutoMovieEngineKernelError } from "@automovie/engine";
import type {
  IAutoMovieMotionEntityPlan,
  IAutoMovieMotionFrameSample,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieMotionSpacecraft } from "../../../entity/AutoMovieMotionSpacecraft";
import { bindEntityRootMotion } from "../bindEntityRootMotion";

/**
 * Turn a spacecraft in place between two attitudes at rest.
 *
 * @see AutoMovieEngineMotionAttitude.prepareSlew
 */
export function slew<Link extends string>(
  props: AutoMovieMotionSpacecraft.ISlew<Link>,
): IAutoMovieResult<IAutoMovieMotionEntityPlan<Link>, IAutoMovieEngineKernelError<AutoMovieEngineMotionProfile.ProfileRefusal>, null> {
  const position: IAutoMovieVector3 = { ...props.position };
  const turn: ReturnType<typeof AutoMovieEngineMotionAttitude.prepareSlew> = AutoMovieEngineMotionAttitude.prepareSlew(props.turn);
  if (!turn.success) return turn;
  const { start, end, at }: AutoMovieEngineMotionAttitude.ISlewPlan = turn.value;
  return bindEntityRootMotion(props.entity, {
    start,
    end,
    instants: [
      { label: "slewStart", time: start },
      { label: "slewEnd", time: end },
    ],
    at: (time: number): IAutoMovieMotionFrameSample => {
      const { rotation, angularVelocity }: AutoMovieEngineMotionAttitude.IState =
        at(time);
      return {
        transform: { position: { ...position }, rotation },
        angularVelocity,
        velocity: { x: 0, y: 0, z: 0 },
        acceleration: { x: 0, y: 0, z: 0 },
      };
    },
  });
}
