import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanFlight,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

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
  if (!clock.success) return clock;
  const fall: ReturnType<typeof prepareFallAt> = prepareFallAt(context, props, start);
  if (fall.value === null) return noHumanMotionValue(fall);
  const { entry, path }: IPreparedFallAt = fall.value;
  const placed: ReturnType<typeof prepareHumanFallPart<Instant>> = prepareHumanFallPart(
    context.body.measure.stature,
    props,
    fall.success ? clock.value : { start, end: start + path.measure.land },
    entry,
    path,
  );
  const warnings: readonly IAutoMovieMotionError[] | undefined =
    fall.warnings === undefined ? placed.warnings : [...fall.warnings, ...(placed.warnings ?? [])];
  return fall.success
    ? { ...placed, ...(warnings === undefined ? {} : { warnings }) }
    : {
        ...fall,
        value: placed.value,
        errors: [...fall.errors, ...(placed.success ? [] : placed.errors)],
        ...(warnings === undefined ? {} : { warnings }),
      };
}
