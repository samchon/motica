import type { AutoMovieEngineMotionFlight } from "@automovie/engine";
import type { IAutoMovieEntity, IAutoMovieMotionPose } from "@automovie/interface";

import type { AutoMovieMotionAircraft } from "../../../entity/AutoMovieMotionAircraft";
import { bindEntityRootMotion } from "../bindEntityRootMotion";
import { readPropeller } from "./readPropeller";

/** Bind the attempted course and attach diagnostics to its authored inputs. */
export function bindFlight<Link extends string>(
  entity: IAutoMovieEntity<Link>,
  course: AutoMovieEngineMotionFlight.IResult,
  propeller: Link | undefined,
  prepareTurn: (plan: AutoMovieEngineMotionFlight.IPlan) => (t: number) => number,
  coursePath: "$input" | "$input.course",
): AutoMovieMotionAircraft.IResult<Link> {
  const sign = propeller === undefined ? 0 : readPropeller(entity, propeller);
  const value = bindEntityRootMotion(
    entity,
    course.value,
    propeller === undefined || typeof sign !== "number"
      ? undefined
      : jointTravel(propeller, sign, prepareTurn(course.value)),
  ).value;
  const warnings = course.warnings?.map((error) => ({
    ...error,
    path: coursePath + error.path.slice("$input".length),
  }));
  const advice = warnings === undefined ? {} : { warnings };
  if (course.success && typeof sign === "number")
    return { success: true, value, ...advice };
  return {
    success: false,
    value,
    errors: [
      ...(course.success ? [] : course.errors.map((error) => ({
        ...error,
        path: coursePath + error.path.slice("$input".length),
      }))),
      ...(typeof sign === "number" ? [] : [sign]),
    ],
    ...advice,
  };
}

function jointTravel<Link extends string>(
  propeller: Link,
  sign: number,
  turn: (t: number) => number,
): (t: number) => IAutoMovieMotionPose<Link>["travels"] {
  return (t: number): IAutoMovieMotionPose<Link>["travels"] => {
    const travels: IAutoMovieMotionPose<Link>["travels"] = {};
    travels[propeller] = sign * turn(t);
    return travels;
  };
}
