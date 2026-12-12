import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanFlight,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { prepareHumanFallPart } from "../prepared-tracks/prepareHumanFallPart";
import { noHumanMotionValue } from "../human-refusal-diagnostics/noHumanMotionValue";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import type { IPreparedFallAt } from "./IPreparedFallAt";
import { prepareFallAt } from "./prepareFallAt";
import { readFallClock } from "./readFallClock";

/**
 * Prepare a fall through air, with optional canopy inflation.
 */
export function flightFall<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanFlight.IFall<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, IAutoMovieMotionHumanPreparedPart | null> {
  const release: IAutoMovieResult<number, IAutoMovieMotionError, null> =
    readHumanValidation(context, (): number => props.phases.time(props.start));
  if (!release.success) return release;
  const start: number = release.value;
  const clock: ReturnType<typeof readFallClock<Instant>> =
    readFallClock(context, props, start);
  if (!clock.success) return withContactWarnings(clock, release);
  const fall: ReturnType<typeof prepareFallAt> = prepareFallAt(context, props, start);
  if (fall.value === null) return withContactWarnings(noHumanMotionValue(fall), release, clock);
  const { entry, path }: IPreparedFallAt = fall.value;
  const placed: ReturnType<typeof prepareHumanFallPart<Instant>> = prepareHumanFallPart(
    context,
    props,
    fall.success ? clock.value : { start, end: start + path.measure.land },
    entry,
    path,
  );
  if (fall.success) return withContactWarnings(placed, release, clock, fall);
  return withContactWarnings({
    ...placed,
    success: false,
    errors: [...fall.errors, ...(placed.success ? [] : placed.errors)],
  }, release, clock, fall);
}
