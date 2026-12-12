import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDisarm,
  IAutoMovieMotionHumanHostageHold,
} from "@automovie/interface";

import { hostageDisarm } from "../internal/hostage/hostageDisarm";
import { hostageHeld } from "../internal/hostage/hostageHeld";
import { hostageHold } from "../internal/hostage/hostageHold";
import { hostageYieldWeapon } from "../internal/hostage/hostageYieldWeapon";

/**
 * Hostage action templates: a weapon taken from a partner and given up, and a
 * hostage held from behind and walked backward. Each prepares its motion once
 * as data.
 */
export namespace AutoMovieMotionHumanHostage {
  /**
   * Take a knife or a handgun from a resisting partner.
   *
   * The taking hand closes on the armed wrist at `gripped`, and the other on
   * the armed forearm (a knife) or the pistol's `slide` site (a handgun). Both
   * hold through the lever; at `taken` the taking hand seizes the weapon and
   * keeps it, and the other lets go. Place it before the partner's
   * `yieldWeapon`, which reads it by its anchor. The approach is timed by
   * Fitts's law over the distance to the wrist; the lever keeps its seconds.
   *
   * Events: `gripped`, `taken` (decisive).
   *
   * The staging follows the Society of American Fight Directors
   * (https://www.safd.org/): a rehearsed prop transfer.
   *
   * @param context The occurrence, with the partner, weapon and kind bound.
   * @returns The prepared disarm.
   * @throws {Error} Each refusal of
   *   `AutoMovieMotionHumanGrip.on` for a wrist, forearm or slide out of reach,
   *   and of `AutoMovieMotionHumanCustody.seize`: `participant` (axis `from`)
   *   when the partner does not hold the weapon. `parameter` (axis
   *   `phases[1].length`) for a negative `lever`.
   * @mechanics delegated
   */
  export function disarm(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanDisarm.IParams>,
  ): ReturnType<typeof hostageDisarm> {
    return hostageDisarm(context);
  }

  /**
   * Be disarmed: the armed forearm turns with the defender's lever, and the
   * hand opens as the defender takes the weapon.
   *
   * The instants are the defender's own, read once from its `disarm` by its
   * anchor, so the weapon has one owner throughout. The rest of the body keeps
   * its entry. The forearm's 70 degrees of twist are authored, from no study.
   *
   * Events: `gripped`, `released` (decisive).
   *
   * @param context The occurrence, with the defender, its disarm and the
   *   weapon bound.
   * @returns The prepared yield.
   * @throws {Error} Each refusal of
   *   `AutoMovieMotionHumanMeeting.wait`: `participant` (axis `partner`) when
   *   `of` is not a disarm; and of `AutoMovieMotionHumanCustody.cede`:
   *   `affordance` (axis `prop`) when no hand holds the weapon. `parameter`
   *   (axis `phases[0].length`) when this starts after the defender's grip.
   * @mechanics delegated
   */
  export function yieldWeapon(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanDisarm.IYield>,
  ): ReturnType<typeof hostageYieldWeapon> {
    return hostageYieldWeapon(context);
  }

  /**
   * Hold a hostage from behind, with or without a weapon presented, and walk
   * backward with them.
   *
   * The free forearm lies across the hostage's chest or neck and a held
   * weapon's point is brought to a region by `held`; both stay there to
   * `loosed`, and the arms are back at `end`. With `back` the holder
   * backpedals that far over the hold. Place it before the hostage's `held`.
   *
   * Events: `held` (decisive), `loosed`, and the walk's steps.
   *
   * @param context The occurrence, with the hostage, arm, weapon and walk
   *   bound.
   * @returns The prepared hold.
   * @throws {Error} Each refusal of
   *   `AutoMovieMotionHumanMeeting.link` and `AutoMovieMotionHumanReach.arm`
   *   for a hostage out of reach: stand nearer. Each refusal of
   *   `AutoMovieMotionHumanStep.locomote`: `parameter` (axis `to`) when the
   *   walk does not fit `duration`: lengthen it.
   * @mechanics delegated
   */
  export function hold(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanHostageHold.IParams>,
  ): ReturnType<typeof hostageHold> {
    return hostageHold(context);
  }

  /**
   * Be the hostage of a hold: keep the posture and step with the holder until
   * let go.
   *
   * The body keeps the offset it had to the holder's root as the hold closes,
   * its feet stepping the same way. The instants are the holder's own, read
   * once from its `hold` by its anchor.
   *
   * Events: `held` (decisive), `loosed`.
   *
   * @param context The occurrence, with the holder and its hold bound.
   * @returns The prepared hostage.
   * @throws {Error} Each refusal of
   *   `AutoMovieMotionHumanMeeting.wait`: `participant` (axis `partner`) when
   *   `of` is not a hold; and of `AutoMovieMotionHumanStep.follow`. `parameter`
   *   (axis `phases[0].length`) when this starts after the hold closes.
   * @mechanics delegated
   */
  export function held(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanHostageHold.IHeld>,
  ): ReturnType<typeof hostageHeld> {
    return hostageHeld(context);
  }
}
