import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanArmWrestle,
  IAutoMovieMotionHumanCoupled,
  IAutoMovieMotionHumanLexiconParams,
} from "@automovie/interface";

import { hug as humanHug } from "../internal/coupled-choreography/hug";
import { humanCoupledCarry } from "../internal/coupled-choreography/humanCoupledCarry";
import { humanCoupledGrappling } from "../internal/coupled-choreography/humanCoupledGrappling";
import { humanCoupledHelpUp } from "../internal/coupled-choreography/humanCoupledHelpUp";
import { humanCoupledSupportWalk } from "../internal/coupled-choreography/humanCoupledSupportWalk";
import { humanCoupledSupportedWalk } from "../internal/coupled-choreography/humanCoupledSupportedWalk";
import { humanCoupledSupportingWalk } from "../internal/coupled-choreography/humanCoupledSupportingWalk";
import { humanSocialArmWrestle } from "../internal/coupled-choreography/humanSocialArmWrestle";
import { humanSocialBump } from "../internal/coupled-choreography/humanSocialBump";
import { humanSocialCheekKiss } from "../internal/coupled-choreography/humanSocialCheekKiss";
import { humanSocialComfort } from "../internal/coupled-choreography/humanSocialComfort";
import { humanSocialFirmPress } from "../internal/coupled-choreography/humanSocialFirmPress";
import { humanSocialFistBump } from "../internal/coupled-choreography/humanSocialFistBump";
import { humanSocialFlickOff } from "../internal/coupled-choreography/humanSocialFlickOff";
import { humanSocialForeheadKiss } from "../internal/coupled-choreography/humanSocialForeheadKiss";
import { humanSocialLowFive } from "../internal/coupled-choreography/humanSocialLowFive";
import { humanSocialPinkyPromise } from "../internal/coupled-choreography/humanSocialPinkyPromise";
import { humanSocialRockPaperScissors } from "../internal/coupled-choreography/humanSocialRockPaperScissors";
import { humanSocialShoulderPat } from "../internal/coupled-choreography/humanSocialShoulderPat";
import { humanSocialThumbWrestle } from "../internal/coupled-choreography/humanSocialThumbWrestle";
import { humanSocialToast } from "../internal/coupled-choreography/humanSocialToast";
import { humanSocialToastOfFour } from "../internal/coupled-choreography/humanSocialToastOfFour";
import { humanSocialWhisper } from "../internal/coupled-choreography/humanSocialWhisper";
import { prepareArmWrestleRole } from "../internal/coupled-choreography/prepareArmWrestleRole";
import { shoulderClasp as humanShoulderClasp } from "../internal/coupled-choreography/shoulderClasp";

/**
 * Things two or more people do together or to each other in company: rows of
 * the touch, kiss and meeting templates one performer plays, and mutual
 * records that cast every role of a shared act
 * (`AutoMovieMotionHumanChain.mutual`). A mutual record names the action each
 * role performs, so a film registers those actions (the rows here, `touch`,
 * `support`, `bearing`, `borne`, `grapple` and the other laws a record names)
 * beside it.
 */
export namespace AutoMovieMotionHumanSocial {
  /**
   * A whisper: the lips brought to the partner's left ear and held two seconds
   * (provisional), as `AutoMovieMotionHumanTouch.kiss` brings them.
   *
   * @param context The performer, partner and the kiss's other parameters.
   * @returns The prepared approach, hold and parting.
   * @throws {Error} As `AutoMovieMotionHumanTouch.kiss`.
   * @mechanics delegated
   */
  export function whisper(
    context: IAutoMovieMotionHumanActionContext<
      IAutoMovieMotionHumanLexiconParams["social"]["whisper"]
    >,
  ): ReturnType<typeof humanSocialWhisper> {
    return humanSocialWhisper(context);
  }

  /**
   * A kiss on the partner's left cheek, the lips held 0.6 s (`kiss.HOLD`,
   * provisional); a greeting, affection.
   *
   * @param context The performer, partner and the kiss's other parameters.
   * @returns The prepared approach, contact and parting.
   * @throws {Error} As `AutoMovieMotionHumanTouch.kiss`.
   * @mechanics delegated
   */
  export function cheekKiss(
    context: IAutoMovieMotionHumanActionContext<
      IAutoMovieMotionHumanLexiconParams["social"]["cheekKiss"]
    >,
  ): ReturnType<typeof humanSocialCheekKiss> {
    return humanSocialCheekKiss(context);
  }

  /**
   * A kiss on the partner's forehead, the lips held 0.6 s (`kiss.HOLD`,
   * provisional); tenderness, a farewell.
   *
   * @param context The performer, partner and the kiss's other parameters.
   * @returns The prepared approach, contact and parting.
   * @throws {Error} As `AutoMovieMotionHumanTouch.kiss`.
   * @mechanics delegated
   */
  export function foreheadKiss(
    context: IAutoMovieMotionHumanActionContext<
      IAutoMovieMotionHumanLexiconParams["social"]["foreheadKiss"]
    >,
  ): ReturnType<typeof humanSocialForeheadKiss> {
    return humanSocialForeheadKiss(context);
  }

  /**
   * A pat on the partner's shoulder, the target the composition gives: two
   * pats of 0.4 s, then 0.4 s, 1.2 s after the reach
   * (`AutoMovieMotionHumanTouchForm.FORMS`, provisional); encouragement,
   * praise.
   *
   * @param context The performer and the touch's target and other parameters.
   * @returns The prepared reach, pats and return.
   * @throws {Error} As `AutoMovieMotionHumanTouch.touch`.
   * @mechanics delegated
   */
  export function shoulderPat(
    context: IAutoMovieMotionHumanActionContext<
      IAutoMovieMotionHumanLexiconParams["social"]["shoulderPat"]
    >,
  ): ReturnType<typeof humanSocialShoulderPat> {
    return humanSocialShoulderPat(context);
  }

  /**
   * A comforting palm held on the partner, the target the composition gives,
   * 2 s after the reach (provisional); condolence, reassurance.
   *
   * @param context The performer and the touch's target and other parameters.
   * @returns The prepared reach, hold and return.
   * @throws {Error} As `AutoMovieMotionHumanTouch.touch`.
   * @mechanics delegated
   */
  export function comfort(
    context: IAutoMovieMotionHumanActionContext<
      IAutoMovieMotionHumanLexiconParams["social"]["comfort"]
    >,
  ): ReturnType<typeof humanSocialComfort> {
    return humanSocialComfort(context);
  }

  /**
   * One role of a fist bump: the fists meet at the chests' band, stay 0.1 s
   * and return in the reach's time (`highFive.REBOUND`, provisional); a
   * friendly greeting between peers. {@link bump} casts both roles.
   *
   * @param context The performer, partner and the meeting's other parameters.
   * @returns The prepared reach, contact and rebound.
   * @throws {Error} As `AutoMovieMotionHumanTouch.highFive`.
   * @mechanics delegated
   */
  export function fistBump(
    context: IAutoMovieMotionHumanActionContext<
      IAutoMovieMotionHumanLexiconParams["social"]["fistBump"]
    >,
  ): ReturnType<typeof humanSocialFistBump> {
    return humanSocialFistBump(context);
  }

  /**
   * One role of a low five at the waists' band: the initiator holds its palm
   * up and the responder strikes it; the hands stay 0.1 s and return in the
   * reach's time (`highFive.REBOUND`, provisional); a low-key greeting, a
   * child's game.
   *
   * @param context The performer, partner and the meeting's other parameters.
   * @returns The prepared reach, contact and rebound.
   * @throws {Error} As `AutoMovieMotionHumanTouch.highFive`.
   * @mechanics delegated
   */
  export function lowFive(
    context: IAutoMovieMotionHumanActionContext<
      IAutoMovieMotionHumanLexiconParams["social"]["lowFive"]
    >,
  ): ReturnType<typeof humanSocialLowFive> {
    return humanSocialLowFive(context);
  }

  /**
   * One role of a pinky promise: the hands meet at chest height as the fists
   * of {@link fistBump} do (first pass: the hooked little fingers are not
   * shaped); a promise between friends.
   *
   * @param context The performer, partner and the meeting's other parameters.
   * @returns The prepared reach, contact and rebound.
   * @throws {Error} As `AutoMovieMotionHumanTouch.highFive`.
   * @mechanics delegated
   */
  export function pinkyPromise(
    context: IAutoMovieMotionHumanActionContext<
      IAutoMovieMotionHumanLexiconParams["social"]["pinkyPromise"]
    >,
  ): ReturnType<typeof humanSocialPinkyPromise> {
    return humanSocialPinkyPromise(context);
  }

  /**
   * A firm, slow press of the palm on the partner (Laban's press: strong,
   * sustained, direct), the region the composition gives: the press takes
   * 0.4 s and holds 1.2 s (`touch`'s defaults, provisional); steadying,
   * emphasis.
   *
   * @param context The performer and the touch's target and other parameters.
   * @returns The prepared reach, press and return.
   * @throws {Error} As `AutoMovieMotionHumanTouch.touch`.
   * @mechanics delegated
   */
  export function firmPress(
    context: IAutoMovieMotionHumanActionContext<
      IAutoMovieMotionHumanLexiconParams["social"]["firmPress"]
    >,
  ): ReturnType<typeof humanSocialFirmPress> {
    return humanSocialFirmPress(context);
  }

  /**
   * A light, quick flick of the fingertips on the partner, as brushing lint
   * off a shoulder (Laban's flick: light, sudden, indirect), the region the
   * composition gives: one stroke of a flick's 0.151 s (`touch.FLICK`, Moyle
   * and Cockburn 2003), sped further by the flick manner; brushing lint off,
   * dismissing.
   *
   * @param context The performer and the touch's target and other parameters.
   * @returns The prepared reach, stroke and return.
   * @throws {Error} As `AutoMovieMotionHumanTouch.touch`.
   * @mechanics delegated
   */
  export function flickOff(
    context: IAutoMovieMotionHumanActionContext<
      IAutoMovieMotionHumanLexiconParams["social"]["flickOff"]
    >,
  ): ReturnType<typeof humanSocialFlickOff> {
    return humanSocialFlickOff(context);
  }

  /**
   * A criss-cross hug between closely staged, facing partners, the heads
   * offset (Dueren et al. 2021, https://doi.org/10.1016/j.actpsy.2021.103441):
   * each right arm around the partner's shoulder to the upper back and each
   * left arm around the waist to the lower back, the hands held `hold` seconds
   * (1 when absent) and returned. Roles `one` and `other` both perform
   * `touch`, which fits the arms and refuses an unreachable or obstructed
   * reach.
   */
  export const hug: typeof humanHug = humanHug;

  /**
   * Two facing partners within arm's reach each rest the right palm on the
   * other's left shoulder for `hold` seconds (1 when absent), then return
   * their hands (Yahiro et al. 2026, https://doi.org/10.5100/jje.62.75).
   * Roles `one` and `other` both perform `touch`.
   */
  export const shoulderClasp: typeof humanShoulderClasp = humanShoulderClasp;

  /**
   * A fist bump between two: roles `one` and `other` both perform
   * {@link fistBump}, registered as `fistBump`. With `window`, film seconds,
   * the fists meet no earlier than its `from` and part at its `to`.
   */
  export const bump: typeof humanSocialBump = humanSocialBump;

  /**
   * A toast: `host` and `guest` each bring the glass the right hand holds,
   * upright, to one shared point at the mean of their chest heights, so the
   * rims meet and stay 0.1 s; each performs {@link fistBump} with its glass as
   * the prop. Without `glasses` the toast is mimed and the fists meet;
   * `window` holds the clink over it as {@link bump}'s does.
   */
  export const toast: typeof humanSocialToast = humanSocialToast;

  /**
   * A toast of four: `host` with `guest` and `third` with `fourth` clink at
   * once, each pair as {@link toast} does. With `at`, a world point in metres,
   * all four bring their glasses to that point (first pass: the four rims
   * overlap there).
   */
  export const toastOfFour: typeof humanSocialToastOfFour =
    humanSocialToastOfFour;

  /**
   * Rock, paper, scissors: roles `one` and `other` pump a fist three times on
   * one start (first pass: each performs `shakeFist` three times; the throw's
   * hand shape is not set).
   */
  export const rockPaperScissors: typeof humanSocialRockPaperScissors =
    humanSocialRockPaperScissors;

  /**
   * Cast both seated roles of a tabletop bout. Register {@link armWrestleRole}
   * as `armWrestle` in the action inventory and this record in the mutual
   * inventory. Both actors share the authored clock, support faces and pin.
   */
  export const armWrestle: typeof humanSocialArmWrestle = humanSocialArmWrestle;

  /**
   * Play one seated arm-wrestling role. Both elbows bear on the authored faces
   * while the clasp turns on their shared axis. The clock emits `set`, `go`,
   * `turn`, `pin` and `relax` before returning the hand to its seated entry.
   *
   * @param context The seated role, partner, support faces and contest clock.
   * @returns The prepared tabletop bout with the hand and elbow contacts.
   * @mechanics local tabletop contact fit
   */
  export function armWrestleRole(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanArmWrestle.IParams>,
  ): ReturnType<typeof prepareArmWrestleRole> {
    return prepareArmWrestleRole(context);
  }

  /**
   * Thumb wrestling, first pass: roles `one` and `other` hold a handshake's
   * clasp through five small pumps at the handshake's 2.43 Hz (Tagne et al.
   * 2016); the thumbs' own play is not staged.
   */
  export const thumbWrestle: typeof humanSocialThumbWrestle =
    humanSocialThumbWrestle;

  /**
   * One person carries another: the `bearer` performs `bearing` with the
   * borne person named, the `borne` performs `borne` on the bearer, coupled
   * into one meeting with the lift and set-down inside; it lasts `hold`
   * seconds, 2 when absent. A rescue, a piggyback, carrying a child or a
   * casualty.
   */
  export const carry: typeof humanCoupledCarry = humanCoupledCarry;

  /**
   * Help someone up from the floor: the `helper` and the `helped` both
   * perform `support`. The helper, from the squat, grips the helped person's
   * wrist; the helped person rises through sitting and squatting to standing,
   * that hand bearing on the helper's palm until the feet bear alone.
   */
  export const helpUp: typeof humanCoupledHelpUp = humanCoupledHelpUp;

  /**
   * One person walked between two helpers on their own feet, all three facing
   * the same way: the `helped` person performs `supportedWalk`, planned first,
   * and the `helper` on their left and the `second` on their right each
   * perform `supportingWalk`. All three walk at one shared speed for
   * `duration` seconds' distance (2 when absent).
   */
  export const supportWalk: typeof humanCoupledSupportWalk =
    humanCoupledSupportWalk;

  /**
   * The helped person's part of `supportWalk`: each arm drawn over its
   * helper's shoulders, then a walk on their own feet.
   *
   * Each wrist lies on its helper's far side of the neck (`neckLeft` of the
   * `helper` on the left, `neckRight` of the `second` on the right), read
   * where that helper stands as the act opens and carried in the person's own
   * root frame, so the arms ride with the walk while the helpers keep abreast.
   * Both arms rise from `start` and reach the helpers by `walk`, as long as the
   * farther wrist's free transport (`AutoMovieMotionHumanVariation.transport`)
   * or the longest need any role of the walk states
   * (`IAutoMovieMotionHumanActionContext.timing`); they hold to the end and
   * recruit no lean. From `walk` the person walks straight ahead along the
   * entry heading, the arms not swinging, at the slow outdoor pace of healthy
   * adults, 0.82 m/s, shared by all three (Murtagh et al. 2021, Sports Med
   * 51:125), as far as it goes in `duration` seconds; the walk's start and
   * stop add their steps, and the walk ends the act.
   *
   * Events: `drape` at the start, `walk` as the wrists arrive, and the walk's
   * toe-offs and heel strikes.
   *
   * @param context The helped person's context: the helpers' subjects and the
   *   seconds walked; the helpers stand placed as the act opens.
   * @returns The prepared drape and walk, or the finding and any placed walk.
   * @mechanics delegated
   */
  export function supportedWalk(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanCoupled.ISupportedWalk>,
  ): ReturnType<typeof humanCoupledSupportedWalk> {
    return humanCoupledSupportedWalk(context);
  }

  /**
   * A helper's part of `supportWalk`: the far hand grips the wrist the helped
   * person draws over this helper's shoulders, the near arm goes about their
   * waist (US Army MD0001, two-man support carry), its palm on their back on
   * this helper's side, and the helper walks beside them.
   *
   * On the helped person's left (`side: "left"`) the helper's left hand grips
   * their `wristLeft` and its right palm lies on their `kidneyLeft`; on the
   * right, the mirror. Each palm stays on its own side of the back, so the two
   * helpers' arms meet behind it uncrossed. Both hands reach the live regions
   * by `walk`, the instant every role of the walk agrees, and hold them from
   * there (`AutoMovieMotionHumanMeeting.link`, `lead`) while each body keeps
   * its own walk: straight ahead along the entry heading at the shared
   * 0.82 m/s for `duration` seconds' distance, the arms not swinging. Plan the
   * helped person first.
   *
   * Events: `drape` at the start, `walk` as the holds close, and the walk's
   * toe-offs and heel strikes.
   *
   * @param context The helper's context: the helped person, the other helper,
   *   the side and the seconds walked.
   * @returns The prepared holds and walk, or the finding and any placed walk.
   * @mechanics delegated
   */
  export function supportingWalk(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanCoupled.ISupportingWalk>,
  ): ReturnType<typeof humanCoupledSupportingWalk> {
    return humanCoupledSupportingWalk(context);
  }

  /**
   * Both roles of one authored grappling scene on the same clock: the
   * `initiator` and the `receiver` each perform `grapple` with the scene, its
   * lead side, result and clock, and the other role as the partner.
   */
  export const grappling: typeof humanCoupledGrappling = humanCoupledGrappling;
}
