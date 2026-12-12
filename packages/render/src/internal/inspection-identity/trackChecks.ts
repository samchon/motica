import { AutoMovieEnginePlayback } from "@automovie/engine";
import type {
  IAutoMovieClassifyPlaybackBoundary,
  IAutoMovieTransform,
} from "@automovie/interface";

import type { IAutoMovieRenderObservePlacedSceneCheck } from "../../scene/IAutoMovieRenderObservePlacedSceneCheck";
import type { IAutoMovieRenderSelectPlacedChecksContinuity } from "../../scene/IAutoMovieRenderSelectPlacedChecksContinuity";
import type { IAutoMovieRenderSelectPlacedChecksProps } from "../../scene/IAutoMovieRenderSelectPlacedChecksProps";
import type { IAutoMovieRenderSelectPlacedChecksTrack } from "../../scene/IAutoMovieRenderSelectPlacedChecksTrack";
import type { IEnvelope } from "./IEnvelope";
import type { IObservation } from "./IObservation";
import type { ITrackChecksStep } from "./ITrackChecksStep";
import type { ITrackChecksTolerance } from "./ITrackChecksTolerance";
import { admittedObservation } from "./admittedObservation";
import { envelope } from "./envelope";

/**
 * A track's record check at the live shot clock and, after the first output
 * frame, its step from the previous output frame with source-time limits.
 */
export function trackChecks(
  props: IAutoMovieRenderSelectPlacedChecksProps,
  continuity: IAutoMovieRenderSelectPlacedChecksContinuity,
  track: IAutoMovieRenderSelectPlacedChecksTrack,
): IAutoMovieRenderObservePlacedSceneCheck[] {
  const after: number = props.time.filmTime;
  const frame: number | undefined = props.time.outputFrame;
  const before: number =
    frame === undefined ? after - 1 / props.fps : (frame - 1) / props.fps;
  function classify(from: number): IAutoMovieClassifyPlaybackBoundary.IResult {
    return AutoMovieEnginePlayback.classifyAutoMoviePlaybackBoundary({
      sequence: continuity.sequence,
      timeline: continuity.timeline,
      before: from,
      after,
      ...(continuity.discontinuities === undefined
        ? {}
        : { discontinuities: continuity.discontinuities }),
    });
  }
  const base: IEnvelope = envelope(track, after);
  const live = classify(after).value;
  const current: IObservation | null | undefined = live === null
    ? undefined
    : track.observe(live.after.shot, live.after.seconds);
  if (current === null) return [];
  const checks: IAutoMovieRenderObservePlacedSceneCheck[] = [
    {
      ...base,
      input: {
        kind: "transform",
        path: track.path,
        ...(current === undefined ? {} : { observation: current }),
      },
    },
  ];
  const incoming: IAutoMovieTransform | undefined = admittedObservation(
    current,
    track.path,
  );
  if (before < 0 || incoming === undefined) return checks;

  const edge = classify(before).value;
  const step: ITrackChecksStep = {
    kind: "step",
    path: track.path,
  };
  if (edge?.boundary !== "continuous")
    return [
      ...checks,
      {
        ...base,
        input: {
          ...step,
          boundary: edge?.boundary ?? "unavailable",
        },
      },
    ];
  const previous: IObservation | null | undefined = track.observe(
    edge.before.shot,
    edge.before.seconds,
  );
  if (previous === null) return checks;
  const outgoing: IAutoMovieTransform | undefined = admittedObservation(
    previous,
    track.path,
  );
  if (previous !== undefined && outgoing === undefined) return checks;
  const elapsed: number = Math.abs(edge.after.seconds - edge.before.seconds);
  const tolerance: ITrackChecksTolerance = track.tolerance ?? {
    distance: 0,
    angle: 0,
  };
  return [
    ...checks,
    {
      ...base,
      input: {
        ...step,
        boundary: "continuous",
        ...(outgoing === undefined
          ? {}
          : { before: { seconds: before, transform: outgoing } }),
        after: { seconds: after, transform: incoming },
        ...(track.maxSpeed === undefined
          ? {}
          : { maxDistance: track.maxSpeed * elapsed + tolerance.distance }),
        ...(track.maxAngularSpeed === undefined
          ? {}
          : {
              maxAngle: Math.min(
                Math.PI,
                track.maxAngularSpeed * elapsed + tolerance.angle,
              ),
            }),
      },
    },
  ];
}
