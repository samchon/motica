import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanSelfAction,
} from "@automovie/interface";

import { planHumanCry } from "../internal/human-expression/planHumanCry";
import { planHumanLaugh } from "../internal/human-expression/planHumanLaugh";
import { planHumanPainClutch } from "../internal/human-expression/planHumanPainClutch";
import { planHumanSelfAction } from "../internal/human-expression/planHumanSelfAction";
import { planHumanVocalize } from "../internal/human-expression/planHumanVocalize";

/** Visible jaw, trunk and hand action templates for expressive beats. */
export namespace AutoMovieMotionHumanExpression {
  /** A sustained scream or a single shouted syllable. */
  export type VocalKind = "scream" | "shout";

  /** The vocal action's shape and optional dwell. */
  export interface IVocalize {
    /** The shape of the vocal effort. */
    kind: VocalKind;

    /** Seconds between `voice` and `recover`, using the kind's dwell when absent. */
    hold?: number;
  }

  /** The area a hand clutches. */
  export type PainSite = "head" | "chest" | "back" | "neck";

  /** The site, hand and dwell of a pain clutch. */
  export interface IPainClutch {
    /** The sore area. */
    site: PainSite;

    /** The hand to use. Right when absent. */
    hand?: AutoMovieHumanSide;

    /** Seconds between `grip` and `release`. Defaults to 0.75. */
    hold?: number;
  }

  /** The roll's joints, repetition count and timing manner. */
  export interface IRoll extends Pick<
    IAutoMovieMotionHumanSelfAction.IParams,
    "count" | "manner"
  > {
    /** Roll the neck alone or both shoulder girdles together. */
    kind: "neckRoll" | "shoulderRoll";
  }

  /**
   * A whole-body self action while standing: a neck or shoulder roll, the
   * yawn's overhead stretch, victory's raised fists or a fist pump.
   *
   * A roll circles its joints over the entry posture, each orbit through a
   * quarter of the default clinical flexion and abduction ranges, two
   * one-second orbits by default, their peaks varied by the repeat command and
   * each joint back on its entry angle at every join. A raise lifts the arm to
   * a place by its own shoulder over the free-space transport of the hand's
   * travel at the performer's skill, holds it and lowers it in the same time:
   * both hands flat overhead for the stretch, which rises and comes down
   * each over a share of a yawn's length (the defaults keys
   * `selfAction.yawnRise` and `selfAction.yawn`) and holds for the rest; both fists overhead and
   * outside the shoulders for victory, held the long pause; one fist at eye
   * height for the pump, the dominant one unless `hand` names it, dropping a
   * fifth of the arm by the manner's extent and rising again `count` times,
   * three by default, one beat each. The two arms of a stretch or victory are
   * planned together, each on its own side, and sweep up and down through the
   * arm held level at the shoulder's height. A cut to stand or gesture opens
   * at recovery.
   *
   * Events: `strokeStart`, `strokeEnd` and `recover`, with a `rollPeak` per
   * orbit or a `pump` per pump.
   *
   * @param context The entry posture and the selected action.
   * @returns The action's window, stroke cues and recovery cut, or the
   *   findings for its count, clock, orbit or reach.
   * @mechanics delegated
   */
  export function selfAction(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSelfAction.IParams>,
  ): ReturnType<typeof planHumanSelfAction> {
    return planHumanSelfAction(context);
  }

  /**
   * Laugh in six successive pulses of the jaw, chest and shoulders.
   *
   * The head lifts before `voice`. The six `note` events mark the peaks of
   * the pulses, each timed by the repeat command within a 1.26 s window.
   * Provine and Yong (1991) measured 210–218 ms between laugh notes. The
   * angles, number of notes and entry and recovery times are provisional.
   * A cut to `stand` or `gesture` opens at `recover`.
   *
   * @param context The occurrence and its entry support.
   * @returns The visible laugh with seeded pulses and `voice` as its cue for sound.
   * @see https://doi.org/10.1111/j.1439-0310.1991.tb00298.x
   * @mechanics delegated
   */
  export function laugh(
    context: IAutoMovieMotionHumanActionContext,
  ): ReturnType<typeof planHumanLaugh> {
    return planHumanLaugh(context);
  }

  /**
   * Cover the face with the right palm while the shoulders heave with sobs.
   *
   * The palm reaches the cheek at `cover` and follows it until `release`.
   * The eight chest and shoulder pulses take place during that hold. Gross,
   * Fredrickson and Levenson (1994) measured respiratory changes during
   * crying. The 4 s hold, pulse count and angles are staging choices.
   * A cut to `stand` or `gesture` opens at `release`.
   *
   * @param context The occurrence and its entry support.
   * @returns The covered sob with `cover` as its decisive event, or the
   *   findings from its clock, pulses or right-hand contact.
   * @see https://doi.org/10.1111/j.1469-8986.1994.tb01049.x
   * @mechanics delegated
   */
  export function cry(
    context: IAutoMovieMotionHumanActionContext,
  ): ReturnType<typeof planHumanCry> {
    return planHumanCry(context);
  }

  /**
   * Open the jaw and recruit the upper body for a scream or a shout.
   *
   * A scream opens wide over 0.125 s with the head lifted and shoulders
   * raised, then holds 0.875 s. A shout brings the head forward over 0.25 s
   * and holds 0.375 s. Schulman (1989) measured increased jaw movement in
   * loud speech. The timing and joint angles are provisional stage choices.
   * Sound can start at `voice`. A cut to `stand` or `gesture` opens at
   * `recover`, when the 0.375 s return begins.
   *
   * @param context The occurrence with its vocal kind and optional dwell.
   * @returns The vocal effort with `voice` as its decisive event, or a timing
   *   finding such as `phases[1].length` for a negative hold.
   * @see https://pubmed.ncbi.nlm.nih.gov/2921412/
   * @mechanics delegated
   */
  export function vocalize(
    context: IAutoMovieMotionHumanActionContext<IVocalize>,
  ): ReturnType<typeof planHumanVocalize> {
    return planHumanVocalize(context);
  }

  /**
   * Guard a sore area and clutch it with one free hand.
   *
   * The palm goes to the temple, sternum or side of the neck. A reach behind
   * the body lays the back of the hand on the lower back with its fingers
   * pointing across the waist. The temple and neck use the selected hand's
   * side. The hand makes contact at `grip` after 0.625 s, follows the site's
   * bone, and returns to its entry posture within 0.5 s after `release`.
   * A cut to `stand` or `gesture` opens at `release`.
   *
   * Keefe et al. (1984) observed guarding and touching in low-back pain.
   * The guards, timing and other sites are provisional staging choices.
   *
   * @param context The occurrence with its site, hand and optional dwell.
   * @returns The guard and self-grip with `grip` as its decisive event, or
   *   the findings for the chosen hand, hold time or approach.
   * @see https://pubmed.ncbi.nlm.nih.gov/6238269/
   * @see https://pubmed.ncbi.nlm.nih.gov/40359619/
   * @mechanics delegated
   */
  export function painClutch(
    context: IAutoMovieMotionHumanActionContext<IPainClutch>,
  ): ReturnType<typeof planHumanPainClutch> {
    return planHumanPainClutch(context);
  }
}
