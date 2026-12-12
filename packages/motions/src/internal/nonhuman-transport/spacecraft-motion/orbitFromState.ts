import { AutoMovieEngineMotionOrbit } from "@automovie/engine";

import type { AutoMovieMotionSpacecraft } from "../../../entity/AutoMovieMotionSpacecraft";
import { orbit } from "./orbit";

/**
 * Stage an orbital coast from an authored position and velocity.
 *
 * @see AutoMovieEngineMotionOrbit.prepareElements
 */
export function orbitFromState<Link extends string>(
  props: AutoMovieMotionSpacecraft.IStateOrbit<Link>,
): AutoMovieMotionSpacecraft.IResult<Link> {
  const { entity, epoch, mu, state }: AutoMovieMotionSpacecraft.IStateOrbit<Link> = props;
  const readElements: ReturnType<typeof AutoMovieEngineMotionOrbit.prepareElements> =
    AutoMovieEngineMotionOrbit.prepareElements(mu);
  const elements: ReturnType<typeof readElements> = readElements(state);
  if (!elements.success)
    return {
      ...elements, value: null, errors: elements.errors.map((error) => ({
        ...error, location: { subject: entity.id, filmTime: epoch, point: state.position, ...error.location },
      })),
    };
  const course = orbit({ entity, course: { epoch, mu, elements: elements.value } });
  return { ...course, warnings: [...(elements.warnings ?? []), ...(course.warnings ?? [])] };
}
