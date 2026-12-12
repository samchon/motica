import type { IAutoMovieMotionHumanExercise } from "@automovie/interface";

import type { IStandingExerciseTempo } from "./IStandingExerciseTempo";

/**
 * Each standing exercise's default spans and top pause, seconds.
 *
 * - `squat`, `lunge` and `splitSquat`: the common 2-0-1 tempo with 0.3 s on
 *   top (provisional, ACSM's Guidelines, 11th ed.).
 * - `lungeTwist`: the lunge's 2-0-1 with the twist held 0.5 s at the bottom
 *   (provisional; the historical workout table's twist hold).
 * - `highKnees`: 0.35 s up and 0.35 s down with no pause, a knee about every
 *   0.7 s (provisional; the gallery's warm-up drills keep this pace).
 * - `buttKicks`: 0.3 s up and 0.3 s down with no pause, a heel about every
 *   0.6 s, a little quicker than high knees since the thigh barely moves
 *   (provisional).
 * - `stepUp`: 2 s up and 2 s down with no pause, a second for each foot's
 *   move (provisional; the support planner's own move).
 * - `jumpingJack`: each jump's flight 0.18 s, the flight of a 4 cm hop,
 *   `2 sqrt(2 h / g)` with `h` 0.04 m and `g` 9.81 m/s², then 0.3 s on the
 *   floor apart and 0.3 s together, each shared between the landing's sink
 *   and the next take-off's push: about a jack a second (provisional).
 */
export const STANDING_EXERCISE_TEMPI: Readonly<
  Record<IAutoMovieMotionHumanExercise.Kind, IStandingExerciseTempo>
> = {
  squat: {
    tempo: { eccentricDuration: 2, bottomPauseDuration: 0, concentricDuration: 1 },
    top: 0.3,
  },
  lunge: {
    tempo: { eccentricDuration: 2, bottomPauseDuration: 0, concentricDuration: 1 },
    top: 0.3,
  },
  splitSquat: {
    tempo: { eccentricDuration: 2, bottomPauseDuration: 0, concentricDuration: 1 },
    top: 0.3,
  },
  lungeTwist: {
    tempo: { eccentricDuration: 2, bottomPauseDuration: 0.5, concentricDuration: 1 },
    top: 0.3,
  },
  buttKicks: {
    tempo: { eccentricDuration: 0.3, bottomPauseDuration: 0, concentricDuration: 0.3 },
    top: 0,
  },
  highKnees: {
    tempo: { eccentricDuration: 0.35, bottomPauseDuration: 0, concentricDuration: 0.35 },
    top: 0,
  },
  stepUp: {
    tempo: { eccentricDuration: 2, bottomPauseDuration: 0, concentricDuration: 2 },
    top: 0,
  },
  jumpingJack: {
    tempo: { eccentricDuration: 0.18, bottomPauseDuration: 0.3, concentricDuration: 0.18 },
    top: 0.3,
  },
};
