import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineGravity,
  AutoMovieEngineMath,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type { IAutoMovieResult, IAutoMovieTrajectoryIntegrationError } from "@automovie/interface";

import type { IDescent } from "./IDescent";
import type { IState } from "./IState";
import { crossingLimit } from "./crossingLimit";
import { prepareDragInterval } from "./prepareDragInterval";
import { prepareVertical } from "./prepareVertical";

/** A constant drag leg to a plane the given drop below its origin. */
export function prepareDescent(
  launch: IState,
  k: number,
  drop: number,
): IAutoMovieResult<IDescent, IAutoMovieTrajectoryIntegrationError> {
  if (launch.velocity.x === 0 && launch.velocity.z === 0)
    return { success: true, value: prepareVertical(launch, k, drop) };
  const upper: number = crossingLimit(launch, k, k, drop);
  const integrated: ReturnType<typeof prepareDragInterval> = prepareDragInterval(
    launch,
    upper,
    (): number => k,
  );
  const { end: through, at }: IDescent = integrated.value;
  if (!integrated.success && at(through).position.y > launch.position.y - drop)
    return integrated;
  // The flight can have an apex, but starts above this plane and crosses it
  // only once. Budget the crossing as distance divided by a speed bound.
  const fastest: number = Math.max(
    AutoMovieEngineVector3.length(launch.velocity),
    Math.sqrt(AutoMovieEngineGravity.STANDARD / k),
  );
  const end: number = AutoMovieEngineMath.bracketedRoot(
    (t: number): number => (at(t).position.y - launch.position.y) + drop,
    0,
    through,
    AutoMovieEngineFilmTolerance.REFINEMENT / (10 * fastest),
  );
  return { success: true, value: { end, at }, ...(integrated.warnings === undefined ? {} : { warnings: integrated.warnings }) };
}
