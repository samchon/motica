import { AutoMovieEngineMotionFlight } from "@automovie/engine";

import type { AutoMovieMotionBird } from "../../../entity/AutoMovieMotionBird";
import { bindWings } from "./bindWings";

/**
 * Fly a bird along an authored course.
 *
 * @see https://doi.org/10.1242/jeb.150.1.171 for harmonic stroke.
 * @see https://doi.org/10.1242/jeb.000273 for intermittent flight.
 */
export function flight<Link extends string>(
  props: AutoMovieMotionBird.IFlight<Link>,
): AutoMovieMotionBird.IFlightResult<Link> {
  const course: ReturnType<typeof AutoMovieEngineMotionFlight.prepare> =
    AutoMovieEngineMotionFlight.prepare(props.course);
  const wings = bindWings(props, course.value);
  const warnings: AutoMovieMotionBird.IFlightError[] = [
    ...(course.warnings?.map((error) => ({
      ...error,
      path: "$input.course" + error.path.slice("$input".length),
    })) ?? []),
    ...(wings.warnings ?? []),
  ];
  const advice = warnings.length === 0 ? {} : { warnings };
  if (course.success) return { ...wings, ...advice };
  return {
    success: false,
    value: wings.value,
    errors: [
      ...course.errors.map((error) => ({
        ...error,
        path: "$input.course" + error.path.slice("$input".length),
      })),
      ...(wings.success ? [] : wings.errors),
    ],
    ...advice,
  };
}
