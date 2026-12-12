import { AutoMovieEngineMotionOrbit, AutoMovieEngineQuaternion } from "@automovie/engine";

import type { AutoMovieMotionSpacecraft } from "../../../entity/AutoMovieMotionSpacecraft";
import { bindSpacecraftCourse } from "./bindSpacecraftCourse";

/**
 * Stage a launch and gravity turn from a level pad.
 *
 * @see AutoMovieEngineMotionOrbit.ascend
 */
export function launch<Link extends string>(
  props: AutoMovieMotionSpacecraft.ILaunch<Link>,
): AutoMovieMotionSpacecraft.IResult<Link> {
  const course: ReturnType<typeof AutoMovieEngineMotionOrbit.ascend> =
    AutoMovieEngineMotionOrbit.ascend(props.course);
  const { heading, pad, start } = props.course;
  return bindSpacecraftCourse(props.entity, course, { point: pad, filmTime: start },
    () => AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(heading % 360));
}
