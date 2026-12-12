import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionParams,
  IAutoMovieMotionHumanLexiconPoseParams,
} from "@automovie/interface";

import { standingTransitionsBraceForImpact } from "../internal/standing-transitions/standingTransitionsBraceForImpact";
import { standingTransitionsKneelBriefly } from "../internal/standing-transitions/standingTransitionsKneelBriefly";
import { standingTransitionsKneelSit } from "../internal/standing-transitions/standingTransitionsKneelSit";
import { standingTransitionsSquatSit } from "../internal/standing-transitions/standingTransitionsSquatSit";
import { standingTransitionsStepOver } from "../internal/standing-transitions/standingTransitionsStepOver";
import { standingTransitionsTakeAKnee } from "../internal/standing-transitions/standingTransitionsTakeAKnee";

/** Standing transitions that change the performer's supports. */
export namespace AutoMovieMotionHumanStandingTransitions {
  /**
   * Lower onto the requested knee support and stay down for three seconds.
   *
   * @param context The performer, knee placement and optional kneeling style.
   * @returns The held row of {@link AutoMovieMotionHumanEveryday.kneel}.
   * @throws {Error} As the kneeling template refuses.
   * @mechanics delegated
   */
  export function takeAKnee(
    context: IAutoMovieMotionHumanActionContext<
      IAutoMovieMotionHumanLexiconPoseParams["takeAKnee"]
    >,
  ): ReturnType<typeof standingTransitionsTakeAKnee> {
    return standingTransitionsTakeAKnee(context);
  }

  /**
   * Kneel, hold for one second, then rise.
   *
   * @param context The performer, knee placement and optional kneeling style.
   * @returns The returning row of {@link AutoMovieMotionHumanEveryday.kneel}.
   * @throws {Error} As the kneeling template refuses.
   * @mechanics delegated
   */
  export function kneelBriefly(
    context: IAutoMovieMotionHumanActionContext<
      IAutoMovieMotionHumanLexiconPoseParams["kneelBriefly"]
    >,
  ): ReturnType<typeof standingTransitionsKneelBriefly> {
    return standingTransitionsKneelBriefly(context);
  }

  /**
   * Kneel on both knees, sit back on the heels and hold for three seconds.
   *
   * @param context The performer, leading knee and optional knee placement.
   * @returns The heels-seated row of {@link AutoMovieMotionHumanEveryday.kneel}.
   * @throws {Error} As the kneeling template refuses.
   * @mechanics delegated
   */
  export function kneelSit(
    context: IAutoMovieMotionHumanActionContext<
      IAutoMovieMotionHumanLexiconPoseParams["kneelSit"]
    >,
  ): ReturnType<typeof standingTransitionsKneelSit> {
    return standingTransitionsKneelSit(context);
  }

  /**
   * Sink into a full squat on raised heels, hold for three seconds and rise.
   *
   * @param context The standing entry, manner and optional balance.
   * @returns The deep row of {@link AutoMovieMotionHumanEveryday.crouch}.
   * @throws {Error} As the crouch template refuses.
   * @mechanics delegated
   */
  export function squatSit(
    context: IAutoMovieMotionHumanActionContext<
      IAutoMovieMotionHumanLexiconPoseParams["squatSit"]
    >,
  ): ReturnType<typeof standingTransitionsSquatSit> {
    return standingTransitionsSquatSit(context);
  }

  /**
   * Set a lowered, staggered stance with raised palms before an impact.
   *
   * @param context The performer, optional force source, balance and duration.
   * @returns The impact row of {@link AutoMovieMotionHumanEveryday.brace}.
   * @mechanics delegated
   */
  export function braceForImpact(
    context: IAutoMovieMotionHumanActionContext<
      IAutoMovieMotionHumanLexiconPoseParams["braceForImpact"]
    >,
  ): ReturnType<typeof standingTransitionsBraceForImpact> {
    return standingTransitionsBraceForImpact(context);
  }

  /**
   * Steps over a fixed kerb or hurdle and settles with both feet beyond it.
   *
   * Enter standing with both feet planted. Name an obstacle ahead of both
   * toes and within one leg length. Its affordances give the obstacle's near
   * edge, height and depth. The right foot leads by default. Both feet land
   * on the entry floor unless `onto` names a reachable, fixed surface level
   * and square to the heading.
   *
   * The provisional crossing lasts 2.4 s at a hip height of 0.92909 m.
   * Dynamic similarity scales the seconds by the square root of the hip
   * height ratio. Manner scales all five phases by the same factor.
   * `leadToeOff`, `leadContact`, `trailToeOff` and `trailContact` occur
   * at 8%, 42%, 50% and 82% of the action. The cuts to `stand` and
   * `walk` open at `trailContact`.
   *
   * The step command uses 0.10 m of lead clearance based on Patla and Rietdyk
   * (1993) and 0.146 m of trail clearance based on Chou and Draganich (1997).
   *
   * @param context The performer, obstacle, optional lead, manner and landing surface.
   * @returns The standing exit, the four crossing events and the foot plants.
   * @throws {Error} `base` for a nonstanding or
   *   unplanted entry, `participant` for an unknown obstacle, `affordance`
   *   for invalid fixed geometry or landing surface, `reach` for an obstacle
   *   outside the stride, or `parameter` for excessive height or depth or
   *   an invalid manner.
   * @see https://doi.org/10.1002/ajpa.1330630105
   * @see https://doi.org/10.1016/0966-6362(93)90042-Y
   * @see https://doi.org/10.1016/S0021-9290(96)00161-3
   * @mechanics delegated
   */
  export function stepOver(
    context: IAutoMovieMotionHumanActionContext<
      IAutoMovieMotionHumanActionParams["stepOver"]
    >,
  ): ReturnType<typeof standingTransitionsStepOver> {
    return standingTransitionsStepOver(context);
  }
}
