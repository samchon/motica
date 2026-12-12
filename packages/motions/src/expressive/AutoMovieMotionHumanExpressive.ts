import type {
  AutoMovieHumanSide,
  IAutoMovieMotionFrameTargetWorld,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanHandSequencePose,
} from "@automovie/interface";

import { expressiveCoinVanishReveal } from "../internal/expressive/expressiveCoinVanishReveal";
import { expressiveFingerspell } from "../internal/expressive/expressiveFingerspell";
import { expressiveMimeWall } from "../internal/expressive/expressiveMimeWall";

/** Action templates for fingerspelling, mime and stage magic. */
export namespace AutoMovieMotionHumanExpressive {
  /**
   * Fingerspell an authored phrase with one already raised hand.
   *
   * Each `letter.N` cue marks the Nth authored handshape, numbered from one.
   * The intermediate keys pass through their shapes in order. The last shape
   * stays through `spellingEnded`, then the digits return to their entry pose.
   * `spellingEnded` opens cuts to stand or walk. The wrist keeps its entered
   * orientation and location. Use this for letters that can be formed there,
   * with the contextual digits and timing supplied by the signer.
   *
   * Jerde, Soechting and Flanders (2003) measured how a handshape changes
   * with neighboring letters. The plan preserves authored keys and seconds
   * across skill and seed, using the public keyed digit sequence.
   *
   * @param context The signing hand, its entry pose and the timed handshapes.
   * @returns The entered base and digit sequence or `affordance` on `side` for a hand
   *   already holding or bearing. A nonpositive approach, coincident keys,
   *   invalid digit poses or cross-digit clearance failures also refuse.
   * @see https://www.jneurosci.org/content/23/6/2383
   * @see https://www.dgp.toronto.edu/papers/gelkoura_SCA2003.pdf
   * @mechanics delegated
   */
  export function fingerspell(
    context: IAutoMovieMotionHumanActionContext<IFingerspell>,
  ): ReturnType<typeof expressiveFingerspell> {
    return expressiveFingerspell(context);
  }

  /**
   * Place one flat palm against an imaginary wall, pause and withdraw.
   *
   * The fixed world frame names the point and the wall's outward normal.
   * `wallTouched` marks arrival and starts the hold. `wallReleased` ends the
   * hold and opens cuts to stand or walk. The arm returns to its entry goal
   * with its fingers flat. The wall has no entity, load or real contact.
   * Phase seconds and the touch point stay fixed across seeds.
   *
   * @param context The miming hand, wall frame and phase times.
   * @returns The entered base with one palm reach and `wallTouched` decisive,
   *   or the findings for an occupied or bearing hand, invalid timing, or an
   *   unreachable wall point.
   * @see https://americanarchive.org/catalog/cpb-aacip-15-49g4fgv7
   * @mechanics delegated
   */
  export function mimeWall(
    context: IAutoMovieMotionHumanActionContext<IMimeWall>,
  ): ReturnType<typeof expressiveMimeWall> {
    return expressiveMimeWall(context);
  }

  /**
   * Open the apparently loaded hand for the reveal of a coin vanish.
   *
   * Enter after the feint with the coin palmed in one hand and the empty hand
   * closed and already turned for the audience. At `emptyHandShown` the empty
   * hand reaches its authored open shape. It holds through `displayEnded`,
   * then restores its entry finger angles. The other hand keeps the coin in
   * its entered grip through the act and past its end. Cut to stand or walk
   * from `displayEnded`. Timing and grip stay fixed across skill and seed.
   *
   * The reveal follows the last beat of Mac King's filmed vanish in Cui et
   * al., Figure 2A. Set the audience view and palmed grip in the entry scene.
   *
   * @param context The palmed coin, the empty displaying hand and its reveal times.
   * @returns The retained coin hold and digit sequence or findings for an occupied displaying hand or a
   *   coin absent from the entry holds, a nonpositive opening, unordered
   *   keys, or a digit pose that exceeds the hand's range or clearance.
   * @see https://pmc.ncbi.nlm.nih.gov/articles/PMC3202226/#F2
   * @mechanics delegated
   */
  export function coinVanishReveal(
    context: IAutoMovieMotionHumanActionContext<ICoinVanishReveal>,
  ): ReturnType<typeof expressiveCoinVanishReveal> {
    return expressiveCoinVanishReveal(context);
  }

  /** One or more authored digit poses at an instant, each digit named once. */
  export type Handshape = readonly [
    IAutoMovieMotionHumanHandSequencePose,
    ...IAutoMovieMotionHumanHandSequencePose[],
  ];

  /** A one-handed phrase staged at the signing hand's entered wrist. */
  export interface IFingerspell {
    /** The free, already raised signing hand. */
    side: AutoMovieHumanSide;

    /** The handshapes in spelling order. */
    letters: readonly [ILetter, ...ILetter[]];

    /**
     * Positive seconds to form the first handshape from entry.
     *
     * @exclusiveMinimum 0
     */
    approach: number;

    /**
     * Positive seconds after the last display to restore the entry angles.
     *
     * @exclusiveMinimum 0
     */
    recover: number;
  }

  /** A handshape keyed at the start of one letter's span. */
  export interface ILetter {
    /** The digit angles for this letter in context. Omitted digits retain their angles. */
    digits: Handshape;

    /**
     * Positive seconds to the next letter's key, or the last letter's display time.
     *
     * @exclusiveMinimum 0
     */
    duration: number;
  }

  /** A one-palm fixed point in the imaginary-wall mime. */
  export interface IMimeWall {
    /** The free hand facing the wall. */
    side: AutoMovieHumanSide;

    /** The fixed world frame at the palm point, with +Y pointing out of the wall. */
    wall: IAutoMovieMotionFrameTargetWorld;

    /**
     * Positive seconds to reach the wall.
     *
     * @exclusiveMinimum 0
     */
    approach: number;

    /**
     * Nonnegative seconds the palm stays at the wall.
     *
     * @minimum 0
     */
    hold: number;

    /**
     * Positive seconds to withdraw to the entered arm goal.
     *
     * @exclusiveMinimum 0
     */
    recover: number;
  }

  /** An empty-hand reveal with the coin already palmed in the other hand. */
  export interface ICoinVanishReveal {
    /** The free hand that opens. */
    side: AutoMovieHumanSide;

    /** The subject of the coin held by the other hand at entry. */
    coin: string;

    /** The displaying hand's open digit angles. Omitted digits retain their entry angles. */
    open: Handshape;

    /**
     * Positive seconds for the empty hand to open.
     *
     * @exclusiveMinimum 0
     */
    opening: number;

    /**
     * Positive seconds to display the open hand.
     *
     * @exclusiveMinimum 0
     */
    display: number;

    /**
     * Positive seconds to restore the displaying hand's entry angles.
     *
     * @exclusiveMinimum 0
     */
    recover: number;
  }
}
