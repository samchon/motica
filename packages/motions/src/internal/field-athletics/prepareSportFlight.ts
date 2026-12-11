import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFlight,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedPart,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanFlight } from "../../authoring/AutoMovieMotionHumanFlight";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type { ISportFlight } from "./ISportFlight";

/** Fit the push once, then use its terminal pose for both flight and reception. */
export function prepareSportFlight(
  context: IAutoMovieMotionHumanActionContext,
  props: ISportFlight,
): ReturnType<IAutoMovieMotionHumanFlight.IPreparedTakeoff["compose"]> {
  const { family, push, settle, turn, feet, arms }: ISportFlight = props;
  // Leave a real interval for the release pose. The takeoff retimes this
  // interval and the contact shares after the turn determines the final clock.
  type Launch = "push" | "release";
  const initial: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<Launch>> =
    AutoMovieMotionHumanPhases.sequenceResult<Launch>(context, {
      phases: [
        { name: "push", length: push, fixed: true, event: false },
        { name: "release", length: settle, fixed: true, event: false },
      ],
    });
  if (!initial.success) return initial;
  const launch: typeof initial.value = initial.value;
  const departure: ReturnType<typeof AutoMovieMotionHumanFlight.prepareTakeoff> =
    AutoMovieMotionHumanFlight.prepareTakeoff(context, {
      phases: launch,
      start: "start",
      time: "release",
      feet,
      ...(arms === undefined ? {} : { arms }),
      velocity: turn.velocity,
    });
  if (!departure.success) return withContactWarnings(departure, initial);
  const { part, compose }: IAutoMovieMotionHumanFlight.IPreparedTakeoff = departure.value;
  const under: IAutoMovieMotionHumanActionContext = AutoMovieMotionHumanAuthoring.over(context, [part]);
  const rotation: ReturnType<typeof AutoMovieMotionHumanFlight.prepareRotate> =
    AutoMovieMotionHumanFlight.prepareRotate(under, { ...turn, release: launch.time("release") });
  if (!rotation.success)
    return withContactWarnings(compose({ phases: launch, parts: [rotation], family }), initial);
  const { part: airborne, measure }: IAutoMovieMotionHumanFlight.IPreparedRotate = rotation.value;
  type Phase = "push" | "flight" | "touchdown";
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<Phase>> =
    AutoMovieMotionHumanPhases.sequenceResult<Phase>(context, {
      phases: [
        { name: "push", length: push, fixed: true, event: false },
        { name: "flight", length: measure.duration, fixed: true },
        // A movable mat records the earlier instant its exterior first touches.
        { name: "touchdown", length: settle, fixed: true, event: family !== "fosburyFlop" },
      ],
    });
  if (!clock.success) return withContactWarnings(compose({
    phases: launch, parts: [{ ...rotation, value: airborne }, clock], family,
  }), initial);
  const phases: typeof clock.value = clock.value;
  const { ends: _airborne, ...rotating }: IAutoMovieMotionHumanPreparedPart = airborne;
  const flying: IAutoMovieMotionHumanActionContext = AutoMovieMotionHumanAuthoring.over(under, [rotating]);
  const reception: ReturnType<ISportFlight["receive"]> = props.receive(flying, phases);
  const result: ReturnType<typeof compose> = withContactWarnings(compose({
    phases,
    family,
    parts: [reception.value === null ? airborne : rotating, withContactWarnings(reception, rotation, clock)],
    ...(reception.success ? { decisive: "touchdown" } : {}),
  }), initial);
  if (!result.success && !reception.success && reception.value !== null && result.value?.ends?.kind === "airborne") {
    // The slide has already touched down but friction has not stopped it.
    const { ends: _takeoff, ...sliding }: IAutoMovieMotionHumanPrepared = result.value;
    return { ...result, value: sliding };
  }
  return result;
}
