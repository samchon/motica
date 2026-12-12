import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanAffect,
  IAutoMovieMotionHumanBreath,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanLayer,
  IAutoMovieResult,
  IAutoMovieMotionHumanSecondary,
} from "@automovie/interface";

import { prepareAffect } from "../internal/performance-affect/prepareAffect";
import { prepareBreath } from "../internal/performance-breath/prepareBreath";
import {
  prepareHumanSecondaryFollow,
} from "../internal/secondary-follow/prepareHumanSecondaryFollow";

/**
 * Lets a part of the body swing after the part it hangs from: a relaxed hand
 * flapping after the forearm, a lost stirrup's leg swinging under the hip, a
 * head lolling on a limp neck.
 *
 * Each bone is an exact damped harmonic oscillator driven by its driver's
 * motion, evaluated piecewise exact under a piecewise-linear drive (Franklin,
 * Powell and Workman 1998; engine `AutoMovieEngineMotionSecondary`), so the
 * result does not depend on the sampling step and no state carries from one
 * sample to the next.
 */
export namespace AutoMovieMotionHumanSecondary {
  /**
   * Let a chain of bones swing after its driver over a window, lagging,
   * overshooting and settling as a limp segment does.
   *
   * Use it for a segment the person does not hold: a hand let go limp, a leg
   * hanging out of a lost stirrup, a head on an unconscious body. For a held
   * pose over the motion, use `AutoMovieMotionHumanPose.add`; for a hand that
   * aims, use `AutoMovieMotionHumanReach`. Hair, straps and tails are links of
   * their own entities, not of the body, and follow through the engine's
   * secondary chain directly.
   *
   * Inputs:
   *
   * - `phases`: the act's phases;
   * - `chain`: the bones that swing, from the driver outward, each the child of
   *   the one before and the first a child of `driver`;
   * - `driver`: the bone whose motion drives the chain;
   * - `frequency`: the natural frequency, hertz, higher following more tightly
   *   (absent: the `secondary.frequency` default);
   * - `damping`: the damping ratio, 1 settling without overshoot and lower
   *   ringing (absent: the `secondary.damping` default);
   * - `start`, `end`: the window the chain swings over.
   *
   * Result: one joint track per bone of the chain, its weight
   * rising after `start` and falling back before `end` over a tenth of the window
   * each. The chain keeps the shape it had on the driver at `start` as its rest
   * and swings about it, so the chain's own motion in the posture beneath is
   * replaced inside the window. Each bone is held at its range's end as a joint
   * stop holds it. It reports the defaults it read, and no event or claim.
   *
   * Refusals: `parameter` on `chain` for an empty chain, on `chain[i]` for a
   * bone the body lacks or one that does not hang from the bone before it (name
   * the bones in order from the driver outward), on `frequency` for a frequency
   * that is not positive and on `damping` for a negative ratio (give a positive
   * frequency and a ratio of 0 or more); the window as the phases' influence
   * refuses it.
   *
   * Variation: none; the swing is a pure function of the driver's motion.
   *
   * Source: the exact damped oscillator under a piecewise-linear drive
   * (Franklin, Powell and Workman 1998), replacing the frame-step-dependent
   * spring bones of Godot and Unity's DampedTransform.
   *
   * @param context The occurrence's context.
   * @param props The phases, the chain, the driver, the frequency, the damping
   *   and the window.
   * @returns The prepared part, or the observed prefix and the findings that
   *   interrupted the swing. A refusal before a playable interval has no part.
   */
  export function follow<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanSecondary.IFollow<Instant>,
  ): ReturnType<typeof prepareHumanSecondaryFollow<Instant>> {
    return prepareHumanSecondaryFollow<Instant>(context, props);
  }

  /**
   * Breathe: the chest, the upper chest and the lumbar spine extend and the
   * shoulder girdles rise a little with each inhalation, over any action.
   *
   * Use it as a performer's layer over the whole film; it claims the trunk and
   * runs on film seconds, so it continues across action boundaries. Planted and
   * gripping limb goals stay where they are. For a laugh, a sigh or a cough use
   * {@link affect}.
   *
   * `rate` is the resting breaths a minute; absent, each performer draws one
   * from a normal of mean 15 and SD 2 in the adult band, 12 to 20 (Cretikos et
   * al. 2008). Give a child's own rate (Fleming et al. 2011). `exertion` lists
   * bouts of exercise on film seconds, each `level` from 0 at rest to 1 at hard
   * exercise. A bout raises the rate toward 43 a minute and the amplitude
   * toward 5 tidal breaths (Loe et al. 2014) over a minute from its start and
   * falls back over its `recovery`, 60 s when absent. Of overlapping bouts the
   * hardest drives.
   *
   * Seed draws the resting rate, the phase and which cycles are sighs, one in
   * 300 s on average (Ramirez 2014). Skill changes nothing.
   *
   * Cost: two keys a breath in preparation, each found on the exact integral of
   * the rate, and one prepared curve per joint in a sample.
   *
   * @param options The resting rate and the bouts; a resting adult when absent.
   * @returns The layer of admitted bouts, or null for a refused rate or no usable bout.
   *   Returns parameter errors for a rate that is not
   *   positive, on `exertion.level` outside 0 to 1, on `exertion.recovery` that
   *   is not positive and on `exertion.end` before its `start`: give a positive
   *   rate and recovery, a level from 0 to 1 and an end after the start.
   */
  export function breath(
    options: IAutoMovieMotionHumanBreath.IOptions | undefined = undefined,
  ): IAutoMovieResult<IAutoMovieMotionHumanLayer, IAutoMovieMotionError, IAutoMovieMotionHumanLayer | null> {
    return prepareBreath(options);
  }

  /**
   * Show affect over any action: laughing, sighing, yawning, coughing,
   * sneezing, shivering, sobbing, weeping and gasping, each a short pattern of
   * trunk, shoulder, head and jaw angles that starts and ends at zero.
   *
   * Use it as a performer's layer. It claims the head and the trunk; limb goals
   * are solved after the trunk, so a hand on a contact stays there. Use
   * {@link breath} for quiet breathing.
   *
   * Each display has its `kind`, the film second `time` at which it starts, its
   * `duration` (its own length when absent: a laugh 1.5 s, a sigh 3.5, a yawn 6,
   * a cough 1.7, a sneeze or a shiver 2, a sob 4, a weep 6, a gasp 1.5) and its
   * `amplitude`, the scale of its angles, 1 when absent. Overlapping displays
   * add.
   *
   * The seed changes nothing but a sob's or a weep's irregular timing, which
   * its own `seed` keys, the kind and start when absent. Skill changes nothing.
   *
   * @param displays The displays, in any order.
   * @returns The layer of admitted displays, or null if all were refused.
   *   Each rejected duration carries the display time and minimum length.
   */
  export function affect(
    displays: readonly IAutoMovieMotionHumanAffect.IDisplay[],
  ): IAutoMovieResult<IAutoMovieMotionHumanLayer, IAutoMovieMotionError, IAutoMovieMotionHumanLayer | null> {
    return prepareAffect(displays);
  }
}
