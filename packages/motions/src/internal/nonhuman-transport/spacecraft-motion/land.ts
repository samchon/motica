import { AutoMovieEngineMotionOrbit } from "@automovie/engine";

import type { AutoMovieMotionSpacecraft } from "../../../entity/AutoMovieMotionSpacecraft";
import { bindSpacecraftCourse } from "./bindSpacecraftCourse";

/**
 * Stage a powered descent to an authored landing pad.
 *
 * @see AutoMovieEngineMotionOrbit.land
 */
export function land<Link extends string>(props: AutoMovieMotionSpacecraft.ILanding<Link>): AutoMovieMotionSpacecraft.IResult<Link> {
  const course: ReturnType<typeof AutoMovieEngineMotionOrbit.land> =
    AutoMovieEngineMotionOrbit.land(props.course);
  return bindSpacecraftCourse(props.entity, course, { point: props.course.from.position, filmTime: props.course.start });
}
