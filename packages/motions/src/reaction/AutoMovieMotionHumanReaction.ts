import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFlinch,
  IAutoMovieMotionHumanGive,
  IAutoMovieMotionHumanKnockdown,
  IAutoMovieMotionHumanLexiconStageFightParams,
  IAutoMovieMotionHumanPerturb,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanStagger,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanEveryday } from "../everyday/AutoMovieMotionHumanEveryday";
import { AutoMovieMotionHumanFloor } from "../floor/AutoMovieMotionHumanFloor";
import { prepareStagger } from "../internal/human-reaction/balance/stagger/prepareStagger";
import { flinch as flinchImplementation } from "../internal/human-reaction/contact-response/flinch";
import { give as giveImplementation } from "../internal/human-reaction/contact-response/give";
import { preparePerturb } from "../internal/human-reaction/contact-response/perturb/preparePerturb";
import { slipOnIce as slipOnIceImplementation } from "../internal/human-reaction/environment/slipOnIce";
import {
  balanceRecovery as balanceRecoveryImplementation,
  knockdown as knockdownImplementation,
} from "../internal/human-reaction/reactionTemplates";
import { AutoMovieMotionHumanStrike } from "../striking/AutoMovieMotionHumanStrike";
import { AutoMovieMotionHumanTouch } from "../touch/AutoMovieMotionHumanTouch";

/**
 * The reaction templates: what a body does when struck, pushed, grabbed,
 * threatened or brought down, and how it gets out of a threat's way. Each
 * returns its prepared motion.
 */
export namespace AutoMovieMotionHumanReaction {
  /** A startle's inputs: the threat; the startle is always at full size. */
  export type IStartle = Omit<IAutoMovieMotionHumanFlinch.IParams, "intensity">;

  /** A wince's inputs: its size and manner; a wince answers no place. */
  export type IWince = Omit<IAutoMovieMotionHumanFlinch.IParams, "target">;

  /** A standing performer reacting to an authored loss of balance. */
  export interface IBalanceRecovery {
    /** The disturbance in world newton-seconds. */
    impulse: IAutoMovieVector3;

    /** Seconds on the entry footing before the disturbance. */
    wait: number;

    /** Seconds after the disturbance for any capture steps and the hold. */
    recover: number;
  }

  /** One released heel followed by a supported recovery on level ground. */
  export interface IIceSlip {
    /** The heel that slides forward. The other foot keeps its ground plant. */
    side: AutoMovieHumanSide;
    /** Heel travel along the entered heading, in metres. */
    travel: number;
    /** Seconds from loss of traction to the heel's new plant. */
    slip: number;
    /** Seconds to return upright over the two new plants. */
    recover: number;
    /** Peak backward lean, in positive degrees. */
    lean: number;
  }

  /**
   * Lose traction at one heel on level ground and recover over both feet.
   * The entered heel bears while it slides forward. The trunk leans back
   * until `caught` replants that heel, then returns upright by `recovered`.
   * The other foot stays planted across the action. All travel, angle and
   * timing come from the authored incident.
   *
   * @param context The entered standing performer and the slip's staging.
   * @returns The prepared foot travel and balancing lean, decisive at `slipped`.
   * @throws {Error} For unsupported feet, invalid timing
   *   or travel, a heel above the surface, or a destination outside leg reach.
   * @see AutoMovieMotionHumanFoot.slide
   * @see AutoMovieMotionHumanTrunk.lean
   * @mechanics delegated
   */
  export function slipOnIce(
    context: IAutoMovieMotionHumanActionContext<IIceSlip>,
  ): ReturnType<typeof slipOnIceImplementation> {
    return slipOnIceImplementation(context);
  }

  /**
   * Regain balance on the feet after a bump or sudden movement underfoot.
   *
   * Enter standing on both feet. The base holds through `disturbed`.
   * The capture command keeps the original footing for an absorbed impulse,
   * or publishes `capture1` and subsequent plants for the recovery steps.
   * The authored wait and recovery remain fixed under manner.
   *
   * @param context The performer, impulse and the two staging intervals.
   * @returns The standing response or the original entry, timing or impulse
   *   findings with any prepared standing and recovery interval.
   * @see AutoMovieMotionHumanStep.capture
   * @mechanics delegated
   */
  export function balanceRecovery(
    context: IAutoMovieMotionHumanActionContext<IBalanceRecovery>,
  ): ReturnType<typeof balanceRecoveryImplementation> {
    return balanceRecoveryImplementation(context);
  }

  /**
   * Flinch from a threat: a reflex rise to the startle's peak and the return.
   *
   * The trunk tilts and the hips carry away from the `target` (straight back
   * when absent), the neck ducks, and each free hand closes into a fist with
   * its palm before the face, a hand that holds a prop keeping its grip; every
   * part is back by the end. Being borne off may cut it at any time. The rise
   * is the startle's 0.2 s to its peak (Brown et al. 1991), which the manner
   * never stretches; the return takes 0.4 s, and the tilt (11.25° at full
   * intensity), the hips' travel (0.018 of the stature) and the neck's duck
   * (a quarter of its flexion) scale with `intensity` (provisional, missing: a
   * measured startle posture and its recovery).
   *
   * Events: `strokeStart` at the start, and `stroke`, the decisive peak, where
   * `relax` opens the return.
   *
   * @param context The occurrence, with the threat `target`, the `intensity`
   *   (the manner's, or 1, when absent) and the `manner`.
   * @returns The prepared motion.
   * @throws {Error} `parameter` (axis `intensity`) for
   *   an intensity outside (0, 1]; give a share above 0 and at most 1.
   * @mechanics delegated
   */
  export function flinch(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanFlinch.IParams>,
  ): ReturnType<typeof flinchImplementation> {
    return flinchImplementation(context);
  }

  /**
   * Go down backward when the legs give way: sit onto the floor, fall back to
   * lie supine, and stay down.
   *
   * The collapse is a buckle, not a dive: the knees and hips fold while the
   * pelvis goes back and down behind the feet (as in the stepping-response
   * failures of Maki and McIlroy 1997, where a push too large for one step ends
   * in a fall). The seat meets the floor about 0.45 s after the blow and the
   * back about 0.65 s later, physical times the manner never stretches, each
   * scattered per fall (provisional, missing: a measured knockdown seat-contact
   * time and a measured time from a seated landing to lying). The way down is
   * `AutoMovieMotionHumanBase.lieDown` through `sit` to `supine`. From a
   * standing entry, the seat's floor witness is at `seated`, where both feet
   * finish their pivot windows. The body then lies `hold` seconds (1 when
   * absent) for the next action.
   *
   * Events: `seated` (also `stroke`), the decisive instant, and `down` (also
   * `relax`).
   *
   * @param context The occurrence, with the `hold`.
   * @returns The prepared motion.
   * @throws {Error} `parameter` (axis `hold`) for a
   *   negative hold; give 0 or more.
   * @mechanics delegated
   */
  export function knockdown(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanKnockdown.IParams>,
  ): IAutoMovieMotionHumanPrepared {
    return knockdownImplementation(context);
  }

  /**
   * Answer the impulses on the body just before the start, and the
   * acceleration of a support it stands on: sway over the planted feet, catch
   * the push with a step, or fall, as the balance the push leaves allows, or
   * the authored `outcome` when the push admits it.
   *
   * The impulse is the sum of the context's impulses within one pendulum time
   * constant before the start. `absorb` carries the hips along the push and
   * back as a critically damped pendulum at the body's own frequency; `step`
   * is the stagger's capture step from the push's side (Hof, Gazendam and
   * Sinke 2005); `fall` is a knockdown, or a collapse forward or sideways, the
   * way the push goes. A body on a moving prop reads the push relative to the
   * prop's frame and feels its onset acceleration as an inertial load, so a
   * braking support perturbs a standing passenger. `resist`, `yield` and
   * `thrown` answer a partner's force through the two-body response
   * (`IAutoMovieMotionHumanPerturb`).
   *
   * @param context The occurrence, with its forces, the outcome and the
   *   manner.
   * @returns The prepared response or the measured balance and outcome
   *   findings that prevented it. An infeasible authored outcome reports
   *   the impulse range that could produce it.
   * @mechanics delegated
   */
  export function perturb(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanPerturb.IParams>,
  ): ReturnType<typeof preparePerturb> {
    return preparePerturb(context);
  }

  /**
   * Catch a push with recovery steps: the body leaves its stance at the
   * stated `speed`, away from `target` (a place ahead when absent), and steps
   * out of it.
   *
   * The steps, their sides and their times are the body's own dynamics for
   * that speed: the fewest of up to four steps that catch the extrapolated
   * centre of mass (Hof 2008), crossover steps for a push from the side, each
   * about 0.18 to 0.24 s and 0.38 to 0.59 of the stature long; the stance then
   * closes and the body returns over its feet. The response is physical. It
   * cuts in on any action as a reflex; a guard may take over from `stroke`,
   * and a knockdown at any time. The manner's tempo scales only the trunk's
   * righting after the last step.
   *
   * Events: `tipped`, halfway through the first step's swing, and `caught`
   * (also `stroke` and `relax`), the first step's landing.
   *
   * @param context The occurrence, with the push's source, its speed and the
   *   manner.
   * @returns The recovery or a `parameter` finding (axis `speed`) for a
   *   speed that is not positive, or a push no four steps catch, with the
   *   fastest push this body catches from this entry and direction (none from
   *   a one-foot entry); a manner out of its range.
   * @mechanics delegated
   */
  export function stagger(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanStagger.IParams>,
  ): ReturnType<typeof prepareStagger> {
    return prepareStagger(context);
  }

  /**
   * Be shoved: the shoving hand (`target`) sends the body back at 0.8 m/s
   * (provisional, missing: a measured stage shove's push speed), and it steps
   * out of it, a row of `stagger`. Sync its start to the shove's contact.
   *
   * Events: the stagger's.
   *
   * @param context The occurrence, with the shoving hand as `target`.
   * @returns The recovery or the findings from `stagger`.
   * @mechanics delegated
   */
  export function shoved(
    context: IAutoMovieMotionHumanActionContext<
      IAutoMovieMotionHumanLexiconStageFightParams["shoved"]
    >,
  ): ReturnType<typeof prepareStagger> {
    return prepareStagger({
      ...context,
      params: { ...context.params, speed: 0.8 },
    });
  }

  /**
   * Give way at a contact: the head turns and rolls, or the trunk tilts and
   * shifts, away from the contact's source (a slap, a push) or toward it (a
   * pull), peaks, holds and comes back, the feet kept.
   *
   * The rise, hold and return are the give's provisional ranges (`give.RISE`
   * 0.12 s, `give.HOLD` 0.15 s, `give.RETURN` 0.45 s), read at the
   * performer's skill and varied by seed; `intensity` scales the size and not
   * the time (`IAutoMovieMotionHumanGive`). Sync its start to the contact.
   *
   * Events: `strokeStart` at the start (decisive), `stroke` at the peak and
   * `relax` as the return opens. A stagger or a knockdown may cut in at any
   * time, any action from `stroke`.
   *
   * @param context The occurrence, with the contact's source, the part, the
   *   way and the intensity.
   * @returns The prepared give.
   * @throws {Error} `parameter` (axis `intensity`) for
   *   an intensity outside (0, 1].
   * @mechanics delegated
   */
  export function give(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanGive.IParams>,
  ): ReturnType<typeof giveImplementation> {
    return giveImplementation(context);
  }

  /**
   * Sell a slap: the head turned away from the striking hand (`target`), a
   * row of `give` on the head, away.
   *
   * @param context The occurrence, with the striking hand as `target`.
   * @returns The prepared reaction.
   * @throws {Error} Each refusal of `give`.
   * @mechanics delegated
   */
  export function slapped(
    context: IAutoMovieMotionHumanActionContext<
      IAutoMovieMotionHumanLexiconStageFightParams["slapped"]
    >,
  ): ReturnType<typeof giveImplementation> {
    return giveImplementation({
      ...context,
      params: { ...context.params, part: "head", way: "away" },
    });
  }

  /**
   * Be grabbed: the trunk led toward the grabbing hand (`target`), a row of
   * `give` on the trunk, toward.
   *
   * @param context The occurrence, with the grabbing hand as `target`.
   * @returns The prepared reaction.
   * @throws {Error} Each refusal of `give`.
   * @mechanics delegated
   */
  export function grabbed(
    context: IAutoMovieMotionHumanActionContext<
      IAutoMovieMotionHumanLexiconStageFightParams["grabbed"]
    >,
  ): ReturnType<typeof giveImplementation> {
    return giveImplementation({
      ...context,
      params: { ...context.params, part: "trunk", way: "toward" },
    });
  }

  /**
   * Be poked or lightly pushed: the trunk giving way from the hand
   * (`target`) without a step, a row of `give` on the trunk, away, at the
   * give's own intensity.
   *
   * @param context The occurrence, with the pushing hand as `target`.
   * @returns The prepared reaction.
   * @throws {Error} Each refusal of `give`.
   * @mechanics delegated
   */
  export function pushed(
    context: IAutoMovieMotionHumanActionContext<
      IAutoMovieMotionHumanLexiconStageFightParams["pushed"]
    >,
  ): ReturnType<typeof giveImplementation> {
    return giveImplementation({
      ...context,
      params: { ...context.params, part: "trunk", way: "away" },
    });
  }

  /**
   * Lean back out of a threat's line (`target`), the feet kept: a row of
   * `give` on the trunk, away, sized by `intensity`.
   *
   * @param context The occurrence, with the threat as `target`.
   * @returns The prepared lean.
   * @throws {Error} Each refusal of `give`.
   * @mechanics delegated
   */
  export function leanBack(
    context: IAutoMovieMotionHumanActionContext<
      IAutoMovieMotionHumanLexiconStageFightParams["leanBack"]
    >,
  ): ReturnType<typeof giveImplementation> {
    return giveImplementation({
      ...context,
      params: { ...context.params, part: "trunk", way: "away" },
    });
  }

  /**
   * Struggle against a choke or a hold: both hands closed on the attacker's
   * forearms (`target` and `other`) in a squeeze (`palm`, `squeeze`, one
   * stroke), held the touch's squeeze dwell, a row of
   * `AutoMovieMotionHumanTouch.touch`. Sync its start to the hold's
   * `strokeStart`.
   *
   * Events: the touch's `ready` (decisive), `strokeStart`, `strokeEnd` and
   * `relax`.
   *
   * @param context The occurrence, with the attacker's two forearms as
   *   `target` and `other`.
   * @returns The prepared struggle.
   * @throws {Error} Each refusal of
   *   `AutoMovieMotionHumanTouch.touch`.
   * @mechanics delegated
   */
  export function struggle(
    context: IAutoMovieMotionHumanActionContext<
      IAutoMovieMotionHumanLexiconStageFightParams["struggle"]
    >,
  ): ReturnType<typeof AutoMovieMotionHumanTouch.touch> {
    return AutoMovieMotionHumanTouch.touch({
      ...context,
      params: {
        ...context.params,
        effector: "palm",
        kind: "squeeze",
        count: 1,
      },
    });
  }

  /**
   * Startle at a threat (`target`, straight back when absent): `flinch` at
   * full intensity, the startle reflex's own size (Brown et al. 1991), which
   * the manner's intensity never shrinks.
   *
   * Events: the flinch's.
   *
   * @param context The occurrence, with the threat as `target`.
   * @returns The prepared startle.
   * @mechanics delegated
   */
  export function startle(
    context: IAutoMovieMotionHumanActionContext<IStartle>,
  ): ReturnType<typeof flinchImplementation> {
    return flinchImplementation({
      ...context,
      params: { ...context.params, intensity: 1 },
    });
  }

  /**
   * Wince in pain: `flinch` from no place, the trunk and neck drawing straight
   * back and in, sized by `intensity` (the manner's, or 1, when absent).
   *
   * Events: the flinch's.
   *
   * @param context The occurrence, with the intensity.
   * @returns The prepared wince.
   * @throws {Error} `parameter` (axis `intensity`) for
   *   an intensity outside (0, 1].
   * @mechanics delegated
   */
  export function wince(
    context: IAutoMovieMotionHumanActionContext<IWince>,
  ): ReturnType<typeof flinchImplementation> {
    return flinchImplementation(context);
  }

  /**
   * Duck under a threat with no strike to answer: a short partial crouch, a
   * row of `AutoMovieMotionHumanEveryday.crouch` at `partial` depth held 0.3 s
   * (provisional).
   *
   * Events: the crouch's `descend` at the start, `lowest` and `ascend`.
   *
   * @param context The occurrence, with the crouch's optional heels, balance
   *   and manner.
   * @returns The prepared duck.
   * @throws {Error} Each refusal of
   *   `AutoMovieMotionHumanEveryday.crouch`.
   * @mechanics delegated
   */
  export function duck(
    context: IAutoMovieMotionHumanActionContext<
      IAutoMovieMotionHumanLexiconStageFightParams["duck"]
    >,
  ): ReturnType<typeof AutoMovieMotionHumanEveryday.crouch> {
    return AutoMovieMotionHumanEveryday.crouch({
      ...context,
      params: { ...context.params, depth: "partial", hold: 0.3 },
    });
  }

  /**
   * Dive for cover: down onto the floor, prone, and stay there three seconds
   * (provisional), a row of `AutoMovieMotionHumanFloor.lieDown` face down.
   *
   * Events: the lie-down's prone route, `getDown` at the start, then
   * `kneeContact` from a standing entry, `handsDown`, `prone` and `settled`.
   *
   * @param context The occurrence, with the lie-down's optional position and
   *   manner.
   * @returns The prepared dive.
   * @throws {Error} Each refusal of
   *   `AutoMovieMotionHumanFloor.lieDown`.
   * @mechanics delegated
   */
  export function diveForCover(
    context: IAutoMovieMotionHumanActionContext<
      IAutoMovieMotionHumanLexiconStageFightParams["diveForCover"]
    >,
  ): ReturnType<typeof AutoMovieMotionHumanFloor.lieDown> {
    return AutoMovieMotionHumanFloor.lieDown({
      ...context,
      params: { ...context.params, kind: "prone", hold: 3 },
    });
  }

  /**
   * Dodge out of a threat's line with no strike to answer: one guard step to
   * the right (`AutoMovieMotionHumanStrike.step`, `right`, one step), both
   * hands keeping the guard.
   *
   * Events: the step's.
   *
   * @param context The occurrence, with the step's optional length, turn and
   *   guard.
   * @returns The prepared dodge.
   * @throws {Error} Each refusal of
   *   `AutoMovieMotionHumanStrike.step`.
   * @mechanics delegated
   */
  export function dodge(
    context: IAutoMovieMotionHumanActionContext<
      IAutoMovieMotionHumanLexiconStageFightParams["dodge"]
    >,
  ): IAutoMovieMotionHumanPrepared {
    return AutoMovieMotionHumanStrike.step({
      ...context,
      params: { ...context.params, direction: "right", steps: 1 },
    });
  }
}
