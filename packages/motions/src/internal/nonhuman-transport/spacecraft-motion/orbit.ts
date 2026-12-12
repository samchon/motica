import { AutoMovieEngineMotionOrbit } from "@automovie/engine";

import type { AutoMovieMotionSpacecraft } from "../../../entity/AutoMovieMotionSpacecraft";
import { bindSpacecraftCourse } from "./bindSpacecraftCourse";

/**
 * Stage a craft coasting in a central-body orbit.
 *
 * @see AutoMovieEngineMotionOrbit.prepare
 */
export function orbit<Link extends string>(props: AutoMovieMotionSpacecraft.IOrbit<Link>): AutoMovieMotionSpacecraft.IResult<Link> {
  const course: ReturnType<typeof AutoMovieEngineMotionOrbit.prepare> =
    AutoMovieEngineMotionOrbit.prepare(props.course);
  return bindSpacecraftCourse(props.entity, course, { filmTime: props.course.epoch });
}
