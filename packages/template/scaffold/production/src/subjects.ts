import { AutoMovieMotionHumanVerdictInspection } from "@automovie/motions";
import {
  type AutoMovieRenderDrawSubjects,
  AutoMovieRenderFilm,
} from "@automovie/render";

import { films } from "./composition/films";

/**
 * The registered films as the subjects the inspector and capture draw.
 *
 * A film exposes verdicts and findings from its prepared human motion.
 */
export const subjects: AutoMovieRenderDrawSubjects =
  AutoMovieRenderFilm.subjects(
    films,
    AutoMovieMotionHumanVerdictInspection.read,
    AutoMovieMotionHumanVerdictInspection.readPreparedMotion,
  );
