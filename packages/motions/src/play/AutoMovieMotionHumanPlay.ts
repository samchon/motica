import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
} from "@automovie/interface";

import { playRockPaperScissors } from "../internal/play/playRockPaperScissors";

/** Play action templates. */
export namespace AutoMovieMotionHumanPlay {
  /** The sign a player reveals on the shared count. */
  export type Sign = "rock" | "paper" | "scissors";

  /** One player's inputs for a round. */
  export interface IRockPaperScissors {
    /** The free hand that presents the sign. */
    side: AutoMovieHumanSide;
    /** The sign selected before preparing the round. */
    sign: Sign;
    /** Seconds per beat, shared with the other player. */
    beat: number;
    /** Seconds both players show their signs before recovering. */
    hold: number;
    /** Degrees of elbow flexion added to the entry pose for the ready fist. */
    flexion: number;
    /** Additional elbow flexion in degrees at each pump's peak. */
    pump: number;
  }

  /**
   * Pump a fist three times, then show a selected rock-paper-scissors sign.
   *
   * Face the other player at entry. Start both players together with the same
   * beat and hold. Preparation takes one beat. The fist pumps on three beats,
   * then the fourth presents the sign. `reveal` marks the fully formed sign and
   * `relax` starts the return to entry. The entry feet or seat stay planted.
   *
   * The caller selects each player's sign and adjudicates the round. Skill
   * and seed leave the count and sign unchanged. The finger angles stage the
   * rulebook's signs and are provisional. A gesture may cut in from `relax`.
   *
   * @param context One player, the selected sign and the shared timing.
   * @returns The player's plan with three pump cues and `reveal` decisive.
   * @throws {Error} On an unsupported entry or an
   *   occupied hand, nonpositive timing, or a refused digit pose.
   * @see https://wrpsa.com/rules
   * @see https://github.com/samchon/automovie/issues/3350
   * @mechanics delegated
   */
  export function rockPaperScissors(
    context: IAutoMovieMotionHumanActionContext<IRockPaperScissors>,
  ): ReturnType<typeof playRockPaperScissors> {
    return playRockPaperScissors(context);
  }
}
