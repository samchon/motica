import { AutoMovieEngineMotionOrbit } from "@automovie/engine";

import type { AutoMovieMotionSpacecraft } from "../../../entity/AutoMovieMotionSpacecraft";
import { bindSpacecraftCourse } from "./bindSpacecraftCourse";

/**
 * Stage a local docking approach to a station's port.
 *
 * @see AutoMovieEngineMotionOrbit.dock
 */
export function dock<Link extends string>(props: AutoMovieMotionSpacecraft.IDock<Link>): AutoMovieMotionSpacecraft.IResult<Link> {
  const course: ReturnType<typeof AutoMovieEngineMotionOrbit.dock> =
    AutoMovieEngineMotionOrbit.dock(props.course);
  const { from, start, attitude } = props.course;
  return bindSpacecraftCourse(props.entity, course, { point: from.position, filmTime: start },
    attitude === undefined ? undefined : () => attitude);
}
