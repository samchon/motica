import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCustody,
  IAutoMovieMotionPropLaunchAimAngle,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { aimHumanCustodyAngle } from "../prop-custody/aimHumanCustodyAngle";
import type { IPlannedAim } from "./IPlannedAim";
import { ballistic } from "./ballistic";

/** Solve target, angle and velocity aims for either a release or an impact. */
export function prepareAimed(
  context: IAutoMovieMotionHumanActionContext,
  aim: Exclude<IAutoMovieMotionHumanCustody.IStrikeAim, { type: "deflect" }>,
): (
  t: number,
  point: IAutoMovieVector3,
  shift?: IAutoMovieVector3,
) => IAutoMovieResult<IPlannedAim, IAutoMovieMotionError, null> {
  switch (aim.type) {
    case "velocity":
      return (): IAutoMovieResult<IPlannedAim, IAutoMovieMotionError, null> => ({
        success: true,
        value: { velocity: { ...aim.velocity } },
      });
    case "target": {
      const target: ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt> =
        AutoMovieMotionHumanFrame.prepareAt(context, { target: aim.target });
      return (
        t: number,
        point: IAutoMovieVector3,
        shift?: IAutoMovieVector3,
      ): IAutoMovieResult<IPlannedAim, IAutoMovieMotionError, null> => {
        const frame: ReturnType<typeof target> = target(t + aim.duration);
        if (!frame.success) return frame;
        const arrival: IAutoMovieVector3 = frame.value.position;
        const goal: IAutoMovieVector3 = shift === undefined
          ? arrival
          : AutoMovieEngineVector3.add(arrival, shift);
        return {
          ...frame,
          value: {
            velocity: ballistic(point, goal, aim.duration),
            aim: { point: goal, duration: aim.duration },
          },
        };
      };
    }
    case "angle": {
      const aimed: ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt> =
        AutoMovieMotionHumanFrame.prepareAt(context, { target: aim.target });
      return (
        t: number,
        point: IAutoMovieVector3,
        shift?: IAutoMovieVector3,
      ): IAutoMovieResult<IPlannedAim, IAutoMovieMotionError, null> => {
        const frame: ReturnType<typeof aimed> = aimed(t);
        if (!frame.success) return frame;
        const target: IAutoMovieVector3 = frame.value.position;
        const angle: IAutoMovieMotionPropLaunchAimAngle = {
          type: "angle",
          point: target,
          elevation: aim.elevation,
          ...(shift === undefined ? {} : { scattered: AutoMovieEngineVector3.add(target, shift) }),
        };
        const velocity: ReturnType<typeof aimHumanCustodyAngle> =
          aimHumanCustodyAngle(point, angle, context.offset + t);
        return withContactWarnings(velocity.success
          ? { ...velocity, value: { velocity: velocity.value, aim: angle } }
          : velocity, frame);
      };
    }
  }
}
