import { AutoMovieEnginePlayback } from "@automovie/engine";

import type { IAutoMovieRenderFilmProduction } from "../../film/IAutoMovieRenderFilmProduction";
import type { AutoMovieRenderInspection } from "../../scene/AutoMovieRenderInspection";
import type { IInspectFilmProductionProps } from "./IInspectFilmProductionProps";
import { PLACED_MOTION_LIMITS } from "./PLACED_MOTION_LIMITS";

/**
 * Prepares collision observation between consecutive output instants.
 *
 * Cuts and declared breaks end continuity. The subject must place synchronously.
 */
export function prepareFilmCollisionMotion(
  props: Pick<IInspectFilmProductionProps, "geometry" | "fps"> & {
    readonly production: Pick<
      IInspectFilmProductionProps["production"],
      "playback"
    >;
    readonly sample: Pick<
      IInspectFilmProductionProps["sample"],
      "time" | "mode" | "place"
    >;
  },
  layersAt: (
    seconds: number,
  ) => AutoMovieRenderInspection.IPlacedSceneCollisionProps["layers"],
): AutoMovieRenderInspection.IPlacedSceneCollisionMotionProps | undefined {
  const { production, geometry, sample, fps } = props;
  if (sample.place === undefined || fps === undefined || fps <= 0)
    return undefined;
  const seconds: number = sample.time.filmTime;
  // The output index at or after this second, from the delivery schedule when
  // known; otherwise rounded up past binary rounding of seconds * fps.
  const index: number =
    sample.time.outputFrame ?? Math.ceil(seconds * fps - 2 ** -20);
  const from: number = (index - 1) / fps;
  const playback: IAutoMovieRenderFilmProduction["playback"] =
    production.playback;
  const classified: ReturnType<
    typeof AutoMovieEnginePlayback.classifyAutoMoviePlaybackBoundary
  > | null =
    playback === undefined || from < 0
      ? null
      : AutoMovieEnginePlayback.classifyAutoMoviePlaybackBoundary({
          sequence: playback.sequence,
          timeline: playback.timeline,
          before: from,
          after: seconds,
          ...(playback.discontinuities === undefined
            ? {}
            : { discontinuities: playback.discontinuities }),
        });
  const relation: string =
    classified === null
      ? "continuous"
      : classified.value?.boundary ?? "unavailable";
  return {
    time: sample.time,
    fromSeconds: Math.max(0, from),
    continuous: relation !== "cut" && relation !== "discontinuity",
    place: sample.place,
    layers: layersAt,
    geometry,
    limits: PLACED_MOTION_LIMITS[sample.mode],
  };
}
