import { AutoMovieEngineGravity, AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBallSport,
  IAutoMovieMotionHumanCustody,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { readHumanValidation } from "../../human-refusal-diagnostics/readHumanValidation";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";
import { IDENTITY } from "../../reference-frames/IDENTITY";
import type { BallCourtInstant } from "../BallCourtInstant";
import type { IBallCourtSphere } from "../IBallCourtSphere";
import type { Kind } from "./Kind";
import { PHRASES } from "./PHRASES";

/**
 * Where the released ball goes. A pass, a shot or a throw passes the aim
 * point the phrase's flight seconds after the release (a bounce pass's centre
 * one radius above its floor point), exactly: the launch's tolerance is 0. A
 * dribble's push sends the ball straight down hard enough that its rebound
 * comes back to the hand: from e² (v² + 2 g d) = 2 g d over the held centre's
 * drop d to the floor, v = √(2 g d (1 / e² − 1)); a ball that declares no
 * restitution takes the provisional push of 1.3 √(g arm).
 */
export function aim(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanBallSport.IParams>,
  ball: IBallCourtSphere,
  kind: Kind,
  row: (typeof PHRASES)[Kind],
  target: IAutoMovieVector3 | undefined,
): IAutoMovieResult<IAutoMovieMotionHumanCustody.IAim<BallCourtInstant>, IAutoMovieMotionError, null> {
  if (kind === "dribbleRelease" || target === undefined) {
    const g: number = AutoMovieEngineGravity.STANDARD;
    const opening: ReturnType<typeof readHumanValidation<IAutoMovieRigidTransform>> =
      readHumanValidation(context, (): IAutoMovieRigidTransform => ball.reader.frame(context.offset));
    if (!opening.success) return opening;
    const centre: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      opening.value.position,
      AutoMovieEngineQuaternion.rotateVector(opening.value.rotation, ball.sphere.centre),
    );
    const drop: number = centre.y - ball.sphere.radius;
    if (drop < 0)
      return refuseHumanMotion({
        kind: "affordance",
        axis: "prop",
        value: ball.reader.prop.subject,
        reason: "the held ball starts below the rebound plane",
        fix: "lift the entire ball above the floor before dribbling",
      }, context.offset, centre);
    const restitution: number | undefined = ball.reader.prop.body?.restitution;
    const arm: number =
      context.body.measure.upperArm + context.body.measure.forearm;
    const push: number =
      restitution !== undefined && restitution > 0 && restitution < 1
        ? Math.sqrt(2 * g * drop * (1 / restitution ** 2 - 1))
        : 1.3 * Math.sqrt(g * arm);
    return { ...opening, value: { type: "velocity", velocity: { x: 0, y: -push, z: 0 } } };
  }
  return {
    success: true,
    value: {
      type: "target",
      target: {
        type: "world",
        transform: {
          position:
            kind === "bouncePass"
              ? { ...target, y: target.y + ball.sphere.radius }
              : target,
          rotation: IDENTITY,
        },
      },
      duration: context.params.flightDuration ?? row.flight,
      tolerance: 0,
    },
  };
}
