import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanFlight,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPlatformDive,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanFlight } from "../../authoring/AutoMovieMotionHumanFlight";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";

/**
 * Prepare a hands-first dive from a platform (`IAutoMovieMotionHumanPlatformDive`).
 *
 * `Flight.solve` gives the take-off velocity from the floor under the root to
 * `to` through `apex`, `Flight.prepareTakeoff` pushes off both feet with it, and
 * `Flight.prepareDive` measures the water crossing from the displayed release.
 * Its dry line-up closes the body into the entry shape by `lined`, and its
 * immersion carries that shape through `waterEntry` to the stop at `end`.
 *
 * @param context The diver standing on the platform, and the dive.
 * @returns The prepared dive, decisive at the water entry, or the findings
 * with the usable portion of the dive.
 */
export function aerialPlatformDive(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanPlatformDive.IParams>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const p: IAutoMovieMotionHumanPlatformDive.IParams = context.params;
  const stopping: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("stop", p.stop, {
    kind: "range", minimum: 0, maximum: null, unit: "s", open: "minimum",
  });
  if (!stopping.success) return stopping;
  const solved: ReturnType<typeof AutoMovieMotionHumanFlight.solve> = AutoMovieMotionHumanFlight.solve(
    context,
    {
      start: { type: "surface", under: context.entry.posture.root },
      end: p.to,
      apex: p.apex,
    },
  );
  if (!solved.success) return solved;
  const flight: IAutoMovieMotionHumanFlight.ISolved = solved.value;
  const launchClock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"push" | "flight">> =
    AutoMovieMotionHumanPhases.sequenceResult<"push" | "flight">(context, {
      phases: [
        { name: "push", length: p.push, event: false },
        { name: "flight", length: flight.duration, fixed: true, event: false },
      ],
    });
  if (!launchClock.success) return withContactWarnings(launchClock, solved);
  const launch: IAutoMovieMotionHumanPhases<"start" | "push" | "flight" | "end"> =
    launchClock.value;
  const departure: ReturnType<typeof AutoMovieMotionHumanFlight.prepareTakeoff> = AutoMovieMotionHumanFlight.prepareTakeoff(
    context,
    {
      phases: launch,
      start: "start",
      time: "flight",
      feet: "both",
      velocity: flight.velocity,
      ...(p.depth === undefined ? {} : { depth: p.depth }),
    },
  );
  if (!departure.success) return withContactWarnings(departure, solved, launchClock);
  const takeoff: IAutoMovieMotionHumanFlight.IPreparedTakeoff = departure.value;
  const release: number = launch.time("flight");
  const shape: IAutoMovieMotionHumanPosture = {
    ...context.entry.posture,
    pitch: p.shape.pitch,
    joints: p.shape.joints,
    limbs: {},
  };
  const measured: ReturnType<typeof AutoMovieMotionHumanFlight.prepareDive> = AutoMovieMotionHumanFlight.prepareDive(
    AutoMovieMotionHumanAuthoring.over(context, [takeoff.part]),
    {
      support: p.support,
      water: p.water,
      shape,
      release,
    },
  );
  if (!measured.success) return takeoffOnly({ ...measured, value: null });
  const dive: IAutoMovieMotionHumanFlight.IPreparedDive = measured.value;
  const opening: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("lineup", p.lineup, {
    kind: "range", minimum: 0, maximum: dive.entry.time - release, unit: "s", open: "both",
  });
  if (!opening.success) return takeoffOnly(withContactWarnings(opening, measured));
  const lineup: number = opening.value;
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<
    "launch" | "gather" | "lined" | "waterEntry"
  >> = AutoMovieMotionHumanPhases.sequenceResult<
    "launch" | "gather" | "lined" | "waterEntry"
  >(context, {
    phases: [
      { name: "launch", length: release, fixed: true, event: false },
      {
        name: "gather",
        length: dive.entry.time - lineup - release,
        fixed: true,
        event: false,
      },
      { name: "lined", length: lineup, fixed: true },
      { name: "waterEntry", length: stopping.value, fixed: true },
    ],
  });
  if (!clock.success) return takeoffOnly(withContactWarnings(clock, measured, opening));
  const phases: IAutoMovieMotionHumanPhases<
    "start" | "launch" | "gather" | "lined" | "waterEntry" | "end"
  > = clock.value;
  const dry: ReturnType<typeof dive.prepareLineup> = withContactWarnings(
    dive.prepareLineup({ phases, end: "lined" }), measured, opening, clock,
  );
  if (!dry.success)
    return withContactWarnings(takeoff.compose({
      phases, parts: [dry],
    }), solved, launchClock);
  const immersed: ReturnType<typeof dive.entry.prepareImmersion> =
    dive.entry.prepareImmersion({ phases, start: "lined", stop: "end" });
  return withContactWarnings(takeoff.compose({
    phases,
    parts: [dry, immersed],
    decisive: "waterEntry",
  }), solved, launchClock);

  function takeoffOnly(
    declined: IAutoMovieResult.IFailure<null, IAutoMovieMotionError>,
  ): ReturnType<typeof takeoff.compose> {
    return withContactWarnings(takeoff.compose({
      phases: launch, parts: [declined],
    }), solved, launchClock);
  }
}
