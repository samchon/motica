import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanFlight,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { prepareHumanFallPart } from "../prepared-tracks/prepareHumanFallPart";
import type { IPreparedFallAt } from "./IPreparedFallAt";
import { prepareFallAt } from "./prepareFallAt";
import { readFallClock } from "./readFallClock";

/**
 * Prepare a fall before timing its opening and touchdown cues.
 */
export function flightPrepareFall(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanFlight.IMeasureFall,
  start: number,
): IAutoMovieResult<IAutoMovieMotionHumanFlight.IPreparedFall, IAutoMovieMotionError, IAutoMovieMotionHumanPreparedPart | null> {
  const admitted: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("start", start, {
    kind: "range", minimum: 0, maximum: null, unit: "s",
  });
  if (!admitted.success) return admitted;
  const fall: ReturnType<typeof prepareFallAt> = prepareFallAt(context, props, start);
  if (!fall.success) {
    if (fall.value === null) return { ...fall, value: null };
    const { entry, path }: IPreparedFallAt = fall.value;
    const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"descent">> =
      AutoMovieMotionHumanPhases.sequenceResult<"descent">(context, {
      phases: [{ name: "descent", length: start + path.measure.land, fixed: true, event: false }],
      });
    if (!clock.success) return withContactWarnings({ ...clock, errors: [...fall.errors, ...clock.errors] }, fall);
    const prefix: ReturnType<typeof prepareHumanFallPart<"start" | "descent" | "end">> =
      prepareHumanFallPart(context, { phases: clock.value, end: "end" }, {
      start, end: start + path.measure.land,
    }, entry, path);
    const warnings: IAutoMovieMotionError[] = [...(fall.warnings ?? []), ...(clock.warnings ?? []), ...(prefix.warnings ?? [])];
    return {
      ...fall,
      value: prefix.value,
      errors: [...fall.errors, ...(prefix.success ? [] : prefix.errors)],
      ...(warnings.length === 0 ? {} : { warnings }),
    };
  }
  const { entry, path }: IPreparedFallAt = fall.value;
  const value: IAutoMovieMotionHumanFlight.IPreparedFall = {
    measure: { ...path.measure },
    inflatedDuration: props.canopy === undefined
      ? 0
      : path.measure.land - path.measure.open - props.canopy.inflation,
    place<Instant extends string>(
      window: IAutoMovieMotionHumanFlight.IFallWindow<Instant>,
    ): ReturnType<typeof prepareHumanFallPart<Instant>> {
      const clock: ReturnType<typeof readFallClock<Instant>> =
        readFallClock(context, window, start);
      return clock.success
        ? withContactWarnings(prepareHumanFallPart(context, window, clock.value, entry, path), clock)
        : clock;
    },
  };
  return { ...fall, value };
}
