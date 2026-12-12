import {
  AutoMovieEngineAir,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanWaterPolo,
  IAutoMovieMotionPropLaunch,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { LEVEL } from "./readGoals-operations/LEVEL";
import { invalidGoal } from "./readGoals-operations/invalidGoal";

/** The direct goals of one placed ball, in flight order. */
export function readGoals(
  props: IAutoMovieMotionHumanWaterPolo.IGoal,
): IAutoMovieResult<readonly IAutoMovieMotionHumanWaterPolo.ICue[], IAutoMovieMotionError, null> {
  const { film, ball, goal }: IAutoMovieMotionHumanWaterPolo.IGoal = props;
  const mouth: IAutoMovieAffordance | undefined = goal.affordances?.find(
    (contact) => contact.id === "mouth" && contact.kind === "aperture",
  );
  if (
    goal.fixed !== true ||
    goal.motion !== undefined ||
    mouth?.width === undefined ||
    mouth.height === undefined ||
    mouth.width <= 0 ||
    mouth.height <= 0
  )
    return invalidGoal(goal);
  const frame: IAutoMovieRigidTransform = film.prop(goal.subject)(0);
  const position: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    frame.position,
    AutoMovieEngineQuaternion.rotateVector(
      frame.rotation,
      mouth.frame.translation,
    ),
  );
  const rotation: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
    frame.rotation,
    mouth.frame.rotation,
  );

  // The scoring plane must stand vertical with the waterline as its sill,
  // so a level mouth frame is required within rounding of a unit vector.
  const up: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    rotation,
    {
      x: 0,
      y: 1,
      z: 0,
    },
  );
  if (Math.abs(up.x) > LEVEL || Math.abs(up.z) > LEVEL || up.y < 1 - LEVEL)
    return invalidGoal(goal);
  const inverse: IAutoMovieQuaternion =
    AutoMovieEngineQuaternion.inverse(rotation);
  function local(point: IAutoMovieVector3): IAutoMovieVector3 {
    return AutoMovieEngineQuaternion.rotateVector(
      inverse,
      AutoMovieEngineVector3.subtract(point, position),
    );
  }
  const cues: IAutoMovieMotionHumanWaterPolo.ICue[] = [];
  for (const flight of film.flights(ball)) {
    // A spherical launch's projectile is the ball's physical centre, so the
    // whole ball has crossed once that centre is one radius behind the plane.
    const sphere: IAutoMovieMotionPropLaunch["sphere"] =
      flight.published.sphere;
    if (sphere === undefined || flight.projectile.drag !== undefined) continue;
    const origin: IAutoMovieVector3 = local(flight.projectile.origin);
    const velocity: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      inverse,
      flight.projectile.velocity,
    );
    if (origin.z < sphere.radius || velocity.z >= 0) continue;
    const travel: number = (-sphere.radius - origin.z) / velocity.z;
    const t: number = flight.launch + travel;
    if (
      t > film.end ||
      t >= flight.end ||
      t >= (flight.supersededAt ?? Infinity) ||
      t >= (flight.capturedAt ?? Infinity)
    )
      continue;
    const center: IAutoMovieVector3 = AutoMovieEngineAir.prepareProjectile(
      flight.projectile,
    )(travel).position;
    const at: IAutoMovieVector3 = local(center);
    if (
      Math.abs(at.x) + sphere.radius <= mouth.width / 2 &&
      at.y >= sphere.radius &&
      at.y + sphere.radius <= mouth.height
    )
      cues.push({
        kind: "goal",
        ball,
        goal: goal.subject,
        scorer: flight.source.subject,
        time: t,
        center,
      });
  }
  return { success: true, value: cues };
}
