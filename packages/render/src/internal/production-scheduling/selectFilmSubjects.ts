import type { AutoMovieRenderDrawSubjects } from "../../draw/AutoMovieRenderDrawSubjects";
import type { IAutoMovieRenderDrawSubject } from "../../draw/IAutoMovieRenderDrawSubject";
import type { IAutoMovieRenderFilm } from "../../film/IAutoMovieRenderFilm";
import type { IAutoMovieRenderFilmProduction } from "../../film/IAutoMovieRenderFilmProduction";
import { selectFilmSubject } from "./selectFilmSubject";

/**
 * Build the subject factory a production's `src/subjects.ts` exports. Each
 * key selects that film in any host. The optional readers apply to
 * every film that supplies a human performance.
 */
export function selectFilmSubjects<VerdictSource>(
  films: Readonly<Record<string, IAutoMovieRenderFilm<VerdictSource>>>,
  readVerdicts?: (
    source: VerdictSource,
  ) => IAutoMovieRenderFilmProduction.IVerdicts,
  readPreparedMotion?: (
    source: VerdictSource,
  ) => IAutoMovieRenderFilmProduction.IVerdicts["motionDiagnostics"],
): AutoMovieRenderDrawSubjects {
  return (): Readonly<Record<string, IAutoMovieRenderDrawSubject>> =>
    Object.fromEntries(
      Object.entries(films).map(
        ([name, film]: [string, IAutoMovieRenderFilm<VerdictSource>]): [
          string,
          IAutoMovieRenderDrawSubject,
        ] => [name, selectFilmSubject(name, film, readVerdicts, readPreparedMotion)],
      ),
    );
}
