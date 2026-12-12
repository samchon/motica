import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { HUMAN_CHANNEL_ORDER } from "../../action-channels/HUMAN_CHANNEL_ORDER";
import { prepareHumanPart } from "../../action-preparation/prepareHumanPart";
import type { IFootProfile as IPrepareHumanFlightWaterImmersionFootProfile } from "./IFootProfile";
import type { IImmersionClock as IPrepareHumanFlightWaterImmersionImmersionClock } from "./IImmersionClock";
import type { IImmersionEntry as IPrepareHumanFlightWaterImmersionImmersionEntry } from "./IImmersionEntry";
import type { IWristProfile as IPrepareHumanFlightWaterImmersionWristProfile } from "./IWristProfile";
import { fixedShape as prepareHumanFlightWaterImmersionFixedShape } from "./fixedShape";
import { wristGap as prepareHumanFlightWaterImmersionWristGap } from "./wristGap";
import { admitHumanNumericRange } from "../../human-refusal-diagnostics/admitHumanNumericRange";

/** Prepare the part that carries a body from water entry to its stop. */
export function prepareImmersion(
  release: number,
  entry: IPrepareHumanFlightWaterImmersionImmersionEntry,
  { start, stop, end }: IPrepareHumanFlightWaterImmersionImmersionClock,
  profile: IPrepareHumanFlightWaterImmersionWristProfile | IPrepareHumanFlightWaterImmersionFootProfile,
  offset: number,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const { time, hips, hipsAt, velocity }: IPrepareHumanFlightWaterImmersionImmersionEntry = entry;
  const starts = admitHumanNumericRange("start", start, {
    kind: "range", minimum: release, maximum: time, unit: "s", open: "maximum",
  });
  if (!starts.success) return starts;
  const stopLimit: number = profile.lead === "foot"
    ? Math.min(end, Number.MAX_VALUE)
    : end;
  const stops = admitHumanNumericRange("stop", stop, {
    kind: "range", minimum: time, maximum: stopLimit, unit: "s", open: "minimum",
  });
  if (!stops.success) return stops;
  // The held marker has the same downward parabola as the hips. With a dry
  // start its height is above the chord to the measured crossing throughout.
  const startHips: IAutoMovieVector3 =
    profile.lead === "foot" ? profile.startHips : hipsAt(start);
  const dry = admitHumanNumericRange(`start ${profile.lead} clearance`, startHips.y - hips.y, {
    kind: "range", minimum: 0, maximum: null, unit: "m", open: "minimum",
  });
  if (!dry.success) return dry;

  const measured = profile.lead === "foot"
    ? { success: true as const, value: profile.highestGap }
    : prepareHumanFlightWaterImmersionWristGap(
        entry.posture,
        profile.markers,
        profile.wristHeight,
        offset + time,
      );
  if (!measured.success) return measured;
  const gap = measured.value;
  const duration: number = stop - time;
  const clearance: number = gap + AutoMovieEngineFilmTolerance.SITE;
  const holds = admitHumanNumericRange("immersion duration", duration, {
    kind: "range", minimum: (2 * clearance) / -velocity.y, maximum: null, unit: "s",
  });
  if (!holds.success) return holds;

  const posture: IAutoMovieMotionHumanPosture =
    profile.lead === "foot"
      ? entry.posture
      : prepareHumanFlightWaterImmersionFixedShape(entry.posture);
  const rootFromHips: IAutoMovieVector3 = profile.lead === "foot"
    ? profile.rootFromHips
    : AutoMovieEngineVector3.subtract(posture.root, hips);

  // Uniform braking from the measured velocity, as in the drop arrest.
  // OpenStax University Physics Volume 1, §3.4, equations 3.12 and 3.13.
  const halfRate: number = 0.5 / duration;
  const stopped: IAutoMovieMotionHumanPosture = {
    ...posture,
    root: AutoMovieEngineVector3.addScaled(
      posture.root,
      velocity,
      duration / 2,
    ),
  };
  if (profile.lead === "foot") {
    const height = admitHumanNumericRange("stop height", stopped.root.y, {
      kind: "range", minimum: -Number.MAX_VALUE, maximum: Number.MAX_VALUE, unit: "m",
    });
    if (!height.success) return height;
    const contained = profile.admitStop(stopped.root, stop);
    if (contained !== undefined) return contained;
  }
  const value = prepareHumanPart({
    tracks: [
      {
        type: "posture",
        name: `flightWaterImmersion:${start}:${stop}`,
        slot: 0,
        start,
        end,
        over: true,
        channels: HUMAN_CHANNEL_ORDER,
        driven: HUMAN_CHANNEL_ORDER,
        read,
      },
    ],
    events: [entry.event, { name: "immersionStopped", time: stop }],
    ends: { kind: "immersed" },
    flights: 1,
  });
  return { success: true, value };

  function read(t: number): IAutoMovieMotionHumanPosture {
    if (t >= stop) return stopped;
    if (t < time)
      return {
        ...posture,
        root: AutoMovieEngineVector3.add(hipsAt(t), rootFromHips),
      };
    const elapsed: number = t - time;
    return {
      ...posture,
      root: AutoMovieEngineVector3.addScaled(
        posture.root,
        velocity,
        elapsed * (1 - elapsed * halfRate),
      ),
    };
  }
}
