import { AutoMovieEnginePlayback } from "@automovie/engine";
import type { IAutoMoviePlaybackEntry } from "@automovie/interface";

import type { IAutoMovieRenderDrawScene } from "../../draw/IAutoMovieRenderDrawScene";
import type { IAutoMovieRenderFilmProduction } from "../../film/IAutoMovieRenderFilmProduction";
import { bindDrawSceneShotEffects } from "../draw-session/bindDrawSceneShotEffects";
import type { ISceneShotEffects } from "../shot-effects/ISceneShotEffects";
import type { IShotEffectPlacement } from "../shot-effects/IShotEffectPlacement";
import { buildSceneShotEffects } from "../shot-effects/buildSceneShotEffects";
import { refuseFilmMount } from "./refuseFilmMount";

/**
 * Draw a mounted film's declared shot effects at every placement. A film
 * second places the playback entry on screen at its shot-local second, or,
 * without playback, every declared shot at the film second. A refusal to
 * build disposes the mounted subject.
 */
export function bindFilmShotEffects(
  subject: IAutoMovieRenderDrawScene,
  shots: Readonly<Record<string, IAutoMovieRenderFilmProduction.IShotEffects>>,
  entries: readonly IAutoMoviePlaybackEntry[] | undefined,
  clamp: (seconds: number) => number,
): IAutoMovieRenderDrawScene {
  let effects: ISceneShotEffects;
  try {
    effects = buildSceneShotEffects(subject.scene, shots);
  } catch (error) {
    refuseFilmMount(
      subject,
      error,
      "Shot effect construction and film disposal both failed",
    );
  }
  const every: readonly string[] = Object.keys(shots);
  return bindDrawSceneShotEffects(
    subject,
    effects,
    (output: number): readonly IShotEffectPlacement[] => {
      const seconds: number = clamp(output);
      if (entries === undefined)
        return every.map(
          (shot: string): IShotEffectPlacement => ({ shot, time: seconds }),
        );
      const entry: IAutoMoviePlaybackEntry =
        AutoMovieEnginePlayback.playbackEntryAt(entries, seconds);
      return [
        {
          shot: entry.shot,
          time: AutoMovieEnginePlayback.playbackEntryTime(entry, seconds),
        },
      ];
    },
  );
}
