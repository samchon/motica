import type { IAutoMovieMotionHumanEffort } from "./IAutoMovieMotionHumanEffort";
import type { IAutoMovieMotionHumanStyleApplied } from "./IAutoMovieMotionHumanStyleApplied";
import type { IAutoMovieMotionHumanStyleInactive } from "./IAutoMovieMotionHumanStyleInactive";

/**
 * A performer's persistent movement style: sparse preferences the character
 * carries from action to action and from shot to shot, independent of skill,
 * body, load, props and the authored task.
 *
 * A preference fills a free control that its action family supports when the
 * action leaves that control unset. Values fixed by a row and values
 * explicitly set on an action take precedence. Cues, contacts, holds, targets
 * and outcomes remain authoritative.
 *
 * - `armSwing` fills `walk` and `run`'s own `armSwing`.
 * - `effort` fills the missing `weight`, `space` and `flow` factors of a
 *   `gesture`'s own `effort`, and of the `manner.effort` of every action
 *   whose `manner` admits Effort. Effort `time` is no style factor: an
 *   action's timing belongs to its cue, its pace and the performer's skill.
 * - `intensity`, `pace` and `variation` fill the same members of the
 *   `manner` of every action whose `manner` admits them
 *   (`IAutoMovieMotionManner`), each within that member's bounds.
 *
 * `AutoMovieMotionHumanStyle.reaches` in `@automovie/motions` reports which of
 * those preferences reach an action's parameters. The action still decides
 * which channels have room to vary, such as the arm that is free while the
 * other carries a prop. A style can also give the character a stable seed for
 * their share of any variation range that supports it.
 *
 * @example
 *   Reuse this value as `performer.style` in each shot.
 *   ```ts
 *   const style: IAutoMovieMotionHumanStyle = {
 *   seed: "rhea",
 *   armSwing: 0.7,
 *   effort: { flow: -0.3 },
 *   };
 *   ```
 */
export interface IAutoMovieMotionHumanStyle {
  /**
   * A text seed that identifies the character's individual movement traits.
   * Reuse it across the character's shots, even when the subject id or take
   * seed changes. Choose different seeds for separate characters. The take seed
   * determines trial-to-trial scatter. When omitted, both draws use the take
   * seed as before. This seed only affects the character share of ranges read
   * by `AutoMovieMotionHumanVariation`.
   */
  seed?: string;

  /**
   * Gait arm-swing scale in [0, 2] for `walk` and `run`; none when absent.
   *
   * @minimum 0
   * @maximum 2
   */
  armSwing?: number;

  /**
   * Laban Effort weight, space and flow, each in [-1, 1], for a `gesture` and
   * every action whose `manner` admits Effort. Omitted factors leave the
   * action's defaults in effect.
   */
  effort?: IAutoMovieMotionHumanStyle.IEffort;

  /**
   * The character's habitual share of an action's full size, in (0, 1]: a
   * reserved character's smaller movements (`IAutoMovieMotionManner.intensity`).
   * None when absent.
   *
   * @exclusiveMinimum 0
   * @maximum 1
   */
  intensity?: number;

  /**
   * The character's habitual rate as a multiple of an action's natural rate,
   * positive: a brisk or an unhurried character (`IAutoMovieMotionManner.pace`).
   * None when absent.
   */
  pace?: number;

  /**
   * The character's habitual take-to-take variation, in [0, 1]: the share of
   * the offset bound a seeded draw takes (`IAutoMovieMotionManner.variation`).
   * None when absent.
   *
   * @minimum 0
   * @maximum 1
   */
  variation?: number;
}

/** Contracts of a performer's movement style. */
export namespace IAutoMovieMotionHumanStyle {
  /** The Effort factors a style may prefer. */
  export type IEffort = Pick<
    IAutoMovieMotionHumanEffort.IEffort,
    "weight" | "space" | "flow"
  >;

  /** A style preference's name. */
  export type Preference =
    | "armSwing"
    | "effort"
    | "intensity"
    | "pace"
    | "variation";

  /** Whether one preference reaches one action. */
  export type IReach =
    | IAutoMovieMotionHumanStyleApplied
    | IAutoMovieMotionHumanStyleInactive;
}
