import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanWarp,
} from "@automovie/interface";

import { prepareHumanWarpEffector } from "../internal/pose-warp/prepareHumanWarpEffector";
import { prepareHumanWarpRoot } from "../internal/pose-warp/prepareHumanWarpRoot";

/**
 * Aligns an authored motion to a target that may move, over a window, without
 * re-deriving the motion: motion warping (Witkin and Popović 1995; Unreal's
 * Motion Warping; `AutoMovieEngineMotionWarp`).
 *
 * A `displace` warp adds the displacement between the motion's landing and the
 * target by the minimum-jerk share of the window's time, so no velocity or
 * acceleration step appears at either end; a `skew` warp adds it by the share
 * of the window's authored path length travelled, so a pause gains none; a
 * `scale` warp scales the path's travel per axis about where the window opens
 * (its velocity scaled inside the window, so it steps at both ends as Unreal's
 * scale warp does). The mask weighs each axis (Unity's
 * `MatchTargetWeightMask`). The target is read through
 * `AutoMovieMotionHumanFrame` at every key up to the landing instant, so a
 * moving target is followed, and held as it was there from then on; the
 * displacement holds in full from the landing instant to the action's end.
 *
 * The authored motion is what the parts beneath carry (`context.beneath`,
 * bound by `AutoMovieMotionHumanAuthoring.over`), else the body as it is
 * entered. The warped path is keyed at the window's ends and at the authored
 * curves' own keys, with knots added where the keyed curve would stray from
 * the warped path by more than a film refinement (AutoKnots, Vitenti et al.
 * 2024). Preparation reuses each key's sampled posture and accepted limb fit.
 */
export namespace AutoMovieMotionHumanWarp {
  /**
   * The whole motion, carried rigidly by its root, aligned to a target by an
   * instant.
   *
   * The landing is the root's frame, or the named bone's (`point`), at the
   * landing instant; the turn about world +Y matches the target's heading or
   * faces its origin (`mask.turn`), taken about the root, and the named bone
   * then lands on the target exactly. The turn completes `mask.rotationRate`
   * times faster than the translation.
   *
   * The body moves as one: its root and every limb goal held in the world go
   * with the displacement, except a hand or a foot a contact window beneath
   * pins as the window opens, which stays, its limb refitted onto it. A goal
   * held in a live input's frame rides that input and is left as it is.
   *
   * Use it to bring a whole authored movement (a step, a vault, a mount) onto
   * a place it must end at; to move one hand or foot only, use `effector`,
   * and to plan the travel itself, `AutoMovieMotionHumanStep`. Skill and seed
   * change nothing here. It follows Witkin and Popović, "Motion Warping"
   * (SIGGRAPH 1995), with the skew warp of Unreal Engine's Motion Warping
   * and the per-axis weights of Unity's `MatchTargetWeightMask`.
   *
   * @param context The occurrence's context, over the parts it warps.
   * @param props The phases, the target, the point, the window, the mode and
   *   the mask.
   * @returns The part: a root track from the opening instant to the action's
   *   end, and a limb track for each limb a part beneath holds in the world
   *   and no contact pins, claiming no channel, emitting no events and
   *   reporting no defaults, or findings for the window, mask, rotation rate
   *   or a limb key. A limb key reports the fit's finding under `keys[i]`.
   */
  export function root<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanWarp.IRoot<Instant>,
  ): ReturnType<typeof prepareHumanWarpRoot<Instant>> {
    return prepareHumanWarpRoot(context, props);
  }

  /**
   * An effector's authored path aligned to a target over a window, the
   * displacement added in the chosen frame and the limb refitted to the
   * warped path.
   *
   * The effector is a hand surface (the palm when absent), or a foot's
   * bearing point (the sole when absent). The displacement from the
   * effector's place at the landing instant to the target's origin, masked in
   * the target's axes, turns with the chosen frame (`world`, the root's, or
   * the shoulder girdle's on the effector's side) from where the frame is as
   * the warp lands. A scale warp scales in world axes. The command starts
   * from the displayed limb beneath, including movement authored as joints.
   * The limb track keeps its underlying live input frame when present. It
   * aims for the authored hand or foot rotation within the joint ranges and
   * re-aims the wrist or ankle to put the contact point at its landing. The
   * displayed path is refined to the film position resolution between keys.
   * An arm's elbow takes its natural pole (Kim, Li, Milutinović and Rosen
   * 2012) and a leg's knee follows the ankle.
   *
   * Use it to land an authored hand or foot path on a target that moved (a
   * catch's hand onto a ball off its line, a foot onto a step); to reach a
   * target from scratch, use `AutoMovieMotionHumanReach`, and to move the
   * whole body, `root`. Skill and seed change nothing here. It follows
   * Witkin and Popović, "Motion Warping" (SIGGRAPH 1995), with the skew warp
   * of Unreal Engine's Motion Warping.
   *
   * @param context The occurrence's context, over the parts it warps.
   * @param props The phases, the effector, the target, the window, the frame,
   *   the mode and the mask.
   * @returns The part: one limb track on the effector's arm or leg from the
   *   opening instant to the action's end, claiming no channel, emitting no
   *   events and reporting no defaults, or findings for the window, the
   *   effector, the mask, the limb fit or film refinement. The result retains
   *   the verified opening portion of a fitted limb track when available.
   */
  export function effector<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanWarp.IEffector<Instant>,
  ): ReturnType<typeof prepareHumanWarpEffector<Instant>> {
    return prepareHumanWarpEffector(context, props);
  }
}
