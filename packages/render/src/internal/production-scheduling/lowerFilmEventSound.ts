import { AutoMovieEngineSound } from "@automovie/engine";
import type {
  IAutoMovieMixFilmSound,
  IAutoMoviePlaybackEntry,
} from "@automovie/interface";

import type { IAutoMovieRenderFilm } from "../../film/IAutoMovieRenderFilm";
import type { IAutoMovieRenderFilmProduction } from "../../film/IAutoMovieRenderFilmProduction";
import { countEncodedFrames } from "../encoded-timing/countEncodedFrames";

/**
 * Lower a film's event sound onto its frames through its playback entries,
 * on the frame grid the drawn video encodes. A refused occurrence leaves
 * independently placed events and carries its original source finding.
 *
 * Without entries, every declared shot plays from second zero for the whole
 * film, as its shot effects do. The film's name seeds the events.
 */
export function lowerFilmEventSound(
  name: string,
  film: Pick<IAutoMovieRenderFilm, "durationSeconds" | "fps">,
  eventSound: IAutoMovieRenderFilmProduction.IEventSound,
  entries: readonly IAutoMoviePlaybackEntry[] | undefined,
): IAutoMovieMixFilmSound.IEventPreparation {
  return AutoMovieEngineSound.prepareFilmSoundEvents({
    film: name,
    fps: film.fps,
    totalFrames: countEncodedFrames(film.fps, film.durationSeconds),
    entries:
      entries ??
      Object.keys(eventSound.shots).map(
        (shot: string, entry: number): IAutoMoviePlaybackEntry => ({
          entry,
          shot,
          start: 0,
          played: film.durationSeconds,
          offset: 0,
        }),
      ),
    shots: new Map(Object.entries(eventSound.shots)),
    ...(eventSound.propagationProfile === undefined
      ? {}
      : { propagationProfile: eventSound.propagationProfile }),
  });
}
