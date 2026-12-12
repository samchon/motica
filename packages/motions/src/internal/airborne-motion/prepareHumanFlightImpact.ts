import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineGravity,
  AutoMovieEngineQuaternion,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFlight,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { prepareHumanFlightLanding } from "../jump/prepareHumanFlightLanding";
import { flightImpactRefusal } from "./flightImpactRefusal";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";

/** Compose the neutral feet-first animated launch and its fixed-plane landing. */
export function prepareHumanFlightImpact<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanFlight.IImpact<Instant>,
  prepareArc: (
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanFlight.IArc<Instant>,
  ) => IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, IAutoMovieMotionHumanPreparedPart | null>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, IAutoMovieMotionHumanPreparedPart | null> {
  const { phases, launch, land, target, keys }: IAutoMovieMotionHumanFlight.IImpact<Instant> = props;
  if (launch.type !== "velocity" || launch.spin !== undefined)
    return flightImpactRefusal("launch", launch.type, "the prepared launch needs a rotation-free velocity");
  if (land !== "feet") return flightImpactRefusal("land", land, "the prepared impact needs a two-foot landing");
  if (keys !== undefined && keys.length !== 0)
    return flightImpactRefusal("keys", keys.length, "the prepared impact holds the displayed shape in flight");
  const start: number = phases.time(props.start);
  const time: number = phases.time(props.time);
  const end: number = phases.time(props.end);
  for (const [axis, value, minimum, open] of [
    ["start", start, 0, undefined],
    ["time", time, start, "minimum"],
    ["end", end, time, "minimum"],
  ] as const) {
    const admitted = admitHumanNumericRange(axis, value, {
      kind: "range", minimum, maximum: phases.end, unit: "s",
      ...(open === undefined ? {} : { open }),
    });
    if (!admitted.success) return admitted;
  }
  if (target !== undefined && target.type !== "world")
    return flightImpactRefusal("target", target, "the landing surface needs a fixed world frame", context.offset + time);
  if (target !== undefined) {
    const up: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      target.transform.rotation,
      { x: 0, y: 1, z: 0 },
    );
    if (up.y < Math.cos((AutoMovieEngineFilmTolerance.REFINEMENT_ANGLE * Math.PI) / 180))
      return flightImpactRefusal("target", target, "the landing surface needs a level plane", context.offset + time, target.transform.position);
  }
  const arrive: number = launch.velocity.y - AutoMovieEngineGravity.STANDARD * (time - start);
  if (arrive >= 0) return flightImpactRefusal("time", time, "touchdown must follow the apex", context.offset + time);
  const flown = prepareArc(context, {
    phases,
    start: props.start,
    end: props.time,
    velocity: launch.velocity,
  });
  if (!flown.success) return flown;
  const air: IAutoMovieMotionHumanPreparedPart = flown.value;
  const landing = prepareHumanFlightLanding(
    {
      ...context,
      beneath: [
        ...(context.beneath ?? []),
        { ...air, ends: { kind: "airborne" } },
      ],
    },
    { phases, time: props.time, end: props.end, feet: "both" },
    target?.transform.position.y ?? 0,
  );
  const warnings: readonly IAutoMovieMotionError[] = [...(flown.warnings ?? []), ...(landing.warnings ?? [])];
  const metadata = warnings.length === 0 ? {} : { warnings };
  if (!landing.success) return { ...landing, value: air, ...metadata };
  const grounded = landing.value;
  const value = prepareHumanPart({
    tracks: [...air.tracks, ...grounded.tracks],
    contacts: grounded.contacts,
    events: [
      { name: "launched", time: start },
      { name: "landed", time },
    ],
    ends: { kind: "standing" },
    flights: 1,
  });
  return { ...landing, value, ...metadata };
}
