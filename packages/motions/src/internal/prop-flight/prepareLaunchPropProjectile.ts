import {
  AutoMovieEngineAir,
  AutoMovieEngineGravity,
  AutoMovieEnginePhysicalProjectile,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieBallisticSolution,
  IAutoMovieMotionError,
  IAutoMovieMotionPropLaunch,
  IAutoMovieProjectile,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { aimHumanCustodyAngle } from "../prop-custody/aimHumanCustodyAngle";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Construct the flight state from the displayed prop origin at release. An
 * opt-in sphere flies by its centre. A world aim is resolved at the displayed
 * release, with the stated flight time, launch speed, or elevation.
 * Parameter launch: The published release request.
 * Parameter drag: The body's optional quadratic drag data.
 * Returns: The preparation from the displayed prop frame, or findings for
 * invalid sphere data and aim. Its result admits the projectile at release.
 */
export function prepareLaunchPropProjectile(
  launch: IAutoMovieMotionPropLaunch,
  drag: IAutoMovieProjectile.IDrag | undefined,
  filmTime?: number,
): IAutoMovieResult<
  (origin: IAutoMovieVector3, rotation: IAutoMovieQuaternion) => IAutoMovieResult<IAutoMovieProjectile, IAutoMovieMotionError, null>,
  IAutoMovieMotionError,
  null
> {
  const sphere: IAutoMovieMotionPropLaunch["sphere"] = launch.sphere;
  if (
    sphere !== undefined &&
    (sphere.radius <= 0 ||
      (sphere.tangentialFriction !== undefined &&
        sphere.tangentialFriction < 0) ||
      (launch.attitude !== undefined && launch.attitude.kind !== "fixed"))
  )
    return refuseHumanMotion({
      kind: "parameter",
      axis: "sphere",
      value: sphere,
      reason:
        "a spherical launch needs a local centre, positive radius, fixed attitude and nonnegative optional friction",
      fix: "declare the ball's spherical collider and a valid release attitude and friction",
    }, filmTime);
  const aim: IAutoMovieMotionPropLaunch["aim"] = launch.aim;
  if (
    aim !== undefined &&
    (drag !== undefined ||
      ("duration" in aim ? aim.duration <= 0 :
        aim.type === "speed" && aim.speed <= 0))
  )
    return refuseHumanMotion({
      kind: "parameter",
      axis: "aim",
      value: aim,
      reason:
        "an aimed launch needs a drag-free prop and a positive flight time or launch speed, when given",
      fix: "aim a drag-free prop or give an explicit release velocity",
    }, filmTime);

  function released(
    origin: IAutoMovieVector3,
    rotation: IAutoMovieQuaternion,
  ): IAutoMovieResult<IAutoMovieProjectile, IAutoMovieMotionError, null> {
    const centre: IAutoMovieVector3 =
      sphere === undefined
        ? origin
        : AutoMovieEngineVector3.add(
            origin,
            AutoMovieEngineQuaternion.rotateVector(rotation, sphere.centre),
          );
    const velocity: ReturnType<typeof releaseVelocity> = releaseVelocity(aim, launch.velocity, centre, filmTime);
    if (!velocity.success) return velocity;
    const projectile: IAutoMovieProjectile = {
      origin: centre,
      velocity: velocity.value,
      gravity: AutoMovieEngineGravity.DOWN,
      ...(drag === undefined ? {} : { drag }),
      attitude:
        launch.attitude === undefined
          ? { kind: "fixed", rotation }
          : launch.attitude.kind === "velocity"
            ? launch.attitude
            : { ...launch.attitude, rotation },
    };
    return { ...velocity, value: drag === undefined ? projectile : {
          ...projectile,
          flight: AutoMovieEnginePhysicalProjectile.dragFlight(projectile),
        } };
  }
  return { success: true, value: released };
}

/** Resolve an aimed projectile's velocity from its displayed origin. */
function releaseVelocity(
  aim: IAutoMovieMotionPropLaunch["aim"],
  velocity: IAutoMovieVector3,
  origin: IAutoMovieVector3,
  filmTime: number | undefined,
): IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null> {
  if (aim === undefined) return { success: true, value: velocity };
  if ("duration" in aim)
    return { success: true, value: AutoMovieEngineVector3.subtract(
      AutoMovieEngineVector3.scale(
        AutoMovieEngineVector3.subtract(aim.point, origin),
        1 / aim.duration,
      ),
      AutoMovieEngineVector3.scale(
        AutoMovieEngineGravity.DOWN,
        aim.duration / 2,
      ),
    ) };
  if (aim.type === "angle")
    return aimHumanCustodyAngle(origin, aim, filmTime);
  const solution: IAutoMovieBallisticSolution | null =
    AutoMovieEngineAir.prepareSolveBallisticLaunch(
      origin,
      aim.speed,
      AutoMovieEngineGravity.DOWN,
      aim.arc === "high" ? "high" : "direct",
    )(aim.point);
  if (solution === null)
    return refuseHumanMotion({
      kind: "reach",
      axis: "target",
      value: aim.point,
      reason:
        "the prop cannot reach this point from the displayed release at the stated speed",
      fix: "aim at a closer point or raise the release speed",
    }, filmTime, origin);
  return { success: true, value: solution.velocity };
}
