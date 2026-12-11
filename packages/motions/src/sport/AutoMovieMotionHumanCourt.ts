import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBallSport,
  IAutoMovieMotionHumanCourtGuard,
  IAutoMovieMotionHumanEffectorGoal,
  IAutoMovieVector3,
} from "@automovie/interface";

import { courtRimHand } from "../internal/court-ball/courtRimHand";
import { holdsCourtBall } from "../internal/court-ball/holdsCourtBall";
import { prepareCourtChestPass } from "../internal/court-ball/prepareCourtChestPass";
import { prepareCourtDribble } from "../internal/court-ball/prepareCourtDribble";
import { prepareCourtStageCatch } from "../internal/court-ball/prepareCourtStageCatch";
import { prepareHighHandContest } from "../internal/court-ball/prepareHighHandContest";
import { prepareHumanCourtGuard } from "../internal/court-ball/prepareHumanCourtGuard";

/** Court action templates and basketball possession and rim targets. */
export namespace AutoMovieMotionHumanCourt {
  /**
   * Guard the line between a moving attacker and a hoop or other defended point.
   * Compose the attacker first. The defender follows the delayed line with a
   * crouched gait, looks toward the attacker, and can raise one contest hand.
   * The guarded line must have room for the requested gap throughout the action.
   *
   * @param context The defender, target, spacing and duration.
   * @returns A prepared stepping action and its realized footfalls.
   * Returned findings explain when a distance or duration is outside
   *   its range, the defended line has insufficient space or the route cannot
   *   be stepped from the entry.
   * @mechanics delegated
   */
  export function guard(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanCourtGuard>,
  ): ReturnType<typeof prepareHumanCourtGuard> {
    return prepareHumanCourtGuard(context);
  }

  /** A planted chest pass with a held ball and a world-space arrival. */
  export interface IChestPass {
    /** The held, portable, drag-free sphere with a `grip` site at its centre. */
    prop: string;

    /** Where the ball's centre is aimed, in world metres. */
    at: IAutoMovieVector3;

    /**
     * Positive flight seconds to `at`, 0.42 when absent.
     *
     * @exclusiveMinimum 0
     */
    flightDuration?: number;

    /** Pace and hold of the delivery and recovery, on the action clock. */
    manner?: IAutoMovieMotionHumanBallSport.IParams["manner"];
  }

  /**
   * Push a held ball from the chest with a planted base and two-arm finish.
   *
   * The hands that enter with the ball carry its centre through `ready` and
   * release it at `stroke`, 0.76 arm lengths ahead of the displayed
   * shoulders' midpoint. The palms face each other through the push, and a
   * free hand joins without taking custody. The palms turn during the
   * follow-through to `strokeEnd`, stay out through `relax` and return by
   * `end`. The neutral events are at 0.37 s (`ready` and
   * `strokeStart`), 0.61 s (`stroke`), 0.83 s (`strokeEnd`) and 1.68 s
   * (`relax`), ending at 2.02 s. The head's look adds `gazeOn` and
   * `settled`. Manner scales the action spans. Playback aims from the
   * displayed ball centre at release, with target and flight seconds
   * independent of pace and the seed.
   *
   * @param context The standing performer, ball in one or both hands and aim.
   * @returns The prepared delivery with `stroke` decisive and one launch.
   * Returned findings explain an overlay or unsupported base,
   *   an occupied supporting hand, an unsuitable ball, a nonpositive flight
   *   duration, or a delivery pose the arms cannot reach.
   * @see https://assets.fiba.basketball/image/upload/documents-corporate-wabc-coaching-level-manuals-level-1-eng.pdf#page=188
   * @see https://github.com/samchon/automovie/blob/4a1f3b0dff4de81455e0301ab6e64f818a33db6d/packages/motions/src/sport/internal/ballCourt.ts
   * @mechanics delegated
   */
  export function chestPass(
    context: IAutoMovieMotionHumanActionContext<IChestPass>,
  ): ReturnType<typeof prepareCourtChestPass> {
    return prepareCourtChestPass(context);
  }

  /**
   * Dribble a held basketball `count` times, standing or over a ground-level
   * walk or run (`AutoMovieMotionHumanChain.over`).
   *
   * Use it for a player bouncing the ball in place or carrying it up the court:
   * play a `run` and this over it. A pass, a shot or another dribble follows
   * from `held`.
   *
   * The hand that holds the ball, palm down, takes it at the authored `palm`
   * (a place from the pelvis along the performer's root frame, the rig
   * origin's frame lifted to where the pelvis stands over it at rest, so a
   * carrier's run carries it). It
   * rides the ball down `stroke` metres over `contact` seconds and lets it go.
   * The floor bounces the ball back into the hand at `palm` `period` seconds
   * after the push began, and it pushes again. The first push follows a gather
   * of one bounce's time (`period - contact`), and the hand holds the last
   * rebound for `contact` seconds before the act ends. Each push's velocity is
   * solved by `AutoMovieMotionHumanCustody.launch`'s `rebound` aim from where
   * the hand stands at the next catch on the composed body and from the ball's
   * restitution. The authored seconds are kept as given (`fixed`), so the
   * manner does not retime them.
   *
   * No source gives a dribble's cadence, the hand's time on the ball, its
   * place beside the hip or the push's travel, so all four are the author's.
   * Skill and seed change nothing; vary the parameters between dribbles.
   *
   * Events: `push1`, `release1`, then `push` and `release` of each later
   * bounce, then `held`. The decisive instant is `release1`.
   *
   * @param context The ball, hand, count, period, contact, palm place and
   *   stroke.
   * @returns The prepared dribble.
   * Returned findings include `base` on `over` for a carrier that
   *   stands on a prop, and on `base` for a dribble entered other than
   *   standing with no carrier. `affordance` on `ball` when the dribbling hand
   *   does not hold the ball. `parameter` on `hand` when both hands hold it, on
   *   `count` (a whole number of at least 1), `period` (positive), `contact`
   *   (strictly between 0 and `period`) and `stroke` (at least 0). Also the
   *   arm's `reach` refusals for a palm place out of reach, and the launch's
   *   refusals for a ball without restitution or a palm below the floor.
   * @mechanics delegated
   */
  export function dribble(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanBallSport.IDribble>,
  ): ReturnType<typeof prepareCourtDribble> {
    return prepareCourtDribble(context);
  }

  /** A reception of an anchored sports-ball flight. */
  export type IStageCatch = IStageCatchOneHand | IStageCatchPaired;

  /** A one-hand reception using the ball's catching grip. */
  export interface IStageCatchOneHand {
    /** The earlier playing's anchor, with one launch of `ball`. */
    partner: string;

    /** The portable spherical ball with a one-hand catching grip. */
    ball: string;

    /** The free hand that catches the ball. */
    hand: AutoMovieHumanSide;

    /** Paired hands are specified by their own variant. */
    hands?: never;

    /**
     * Positive seconds after the launch, including any intervening rebound.
     *
     * @exclusiveMinimum 0
     */
    intercept: number;
  }

  /** A two-palm reception of a launched sphere. */
  export interface IStageCatchPaired extends Omit<
    IStageCatchOneHand,
    "hand" | "hands"
  > {
    /** The left and right palms that receive the ball together. */
    hands: readonly ["left", "right"];

    /** The paired reception uses both hands. */
    hand?: never;
  }

  /**
   * Catch a launched sports ball with one hand or two palms.
   *
   * Stand with both feet planted, or play over a placed action that carries
   * the receiver and yields the catching arm and hand.
   *
   * `prepare` falls 0.1 s before the pinned `contact`. The original launch
   * must still carry the ball at `contact`. The hand takes custody there, and
   * `secured` marks the turn of the give that absorbs the incoming motion.
   * At neutral tempo the plan lasts another 1.15 s after contact. A paired
   * catch also marks `reach` and `held`, when the ball settles at the chest.
   * Stand, walk and a new throw or pass can cut in from `secured`.
   *
   * Play it with a `catching` reservation for the ball and the selected hands
   * while the performance lays out the incoming flight.
   *
   * @param context The receiver, launch anchor, ball, hand and flight time.
   * @returns The prepared reception with `contact` decisive and a captured hold per hand.
   *   The result reports an unsupported base or grip,
   *   a missing or ambiguous launch, an interception too early to prepare,
   *   or a flight that the selected hand cannot take at that time. A ball
   *   beyond arm reach is a `reach` refusal on `partner`.
   * @see https://github.com/samchon/automovie/blob/4a1f3b0dff4de81455e0301ab6e64f818a33db6d/packages/motions/src/throwing/internal/stageCatch.ts
   * @mechanics delegated
   */
  export function stageCatch(
    context: IAutoMovieMotionHumanActionContext<IStageCatch>,
  ): ReturnType<typeof prepareCourtStageCatch> {
    return prepareCourtStageCatch(context);
  }

  /**
   * Test whether the performer holds a portable rigid ball at entry.
   *
   * A ball has one sphere collider. A missing subject, a loose ball, or a
   * held prop of another shape answers false.
   *
   * @param context The occurrence's prop and custody readers.
   * @param ball The ball's prop subject.
   * @returns Whether the performer holds that ball at the action's start.
   */
  export function holdsBall(
    context: IAutoMovieMotionHumanActionContext,
    ball: string,
  ): boolean {
    return holdsCourtBall(context, ball);
  }

  /**
   * Target the front rim arc with a hand during a dunk.
   *
   * The opening's +Z points toward the court. A lone palm meets the front
   * edge. Paired palms meet the edges 45 degrees either side, as on the
   * stock hoop. The performer's left faces the hoop's negative X. The frame
   * follows `rimOpening` at the second the reach samples it.
   *
   * @param hoop The hoop's subject with a `rimOpening` site.
   * @param radius The radius in metres of the circle the hand targets.
   * @param side The hand to place.
   * @param hands The number of hands meeting the rim.
   * @returns The live hand goal for the selected place on the ring.
   * @see https://assets.fiba.basketball/image/upload/documents-corporate-fiba-official-rules-2026-equipment-v1-0.pdf
   */
  export function rimHand(
    hoop: string,
    radius: number,
    side: AutoMovieHumanSide,
    hands: 1 | 2,
  ): IAutoMovieMotionHumanEffectorGoal {
    return courtRimHand(hoop, radius, side, hands);
  }

  /**
   * Raise both palms from a crouch to contest a shot on the entry footing.
   *
   * Use it for the planted finish of a closeout. WABC Level 2 §1.1.1 calls for
   * raising both hands at arrival. The palms rise from `ready` to `stroke`,
   * stay high through `strokeEnd` until `relax`, and return to their entry
   * placement at `end`. With neutral manner the instants are 0.34, 0.89,
   * 1.11 and 1.35 s on the action clock, and the action ends at 1.69 s.
   * Manner scales the moving phases and the held finish.
   *
   * The palm goals follow the displayed shoulders at their keys, with palms
   * facing chest-forward and fingers pointing chest-up. Each goal is 0.10 arm
   * lengths out. At `ready` the palms are 0.34 arm lengths above the shoulders
   * and 0.175 forward, with the elbows hanging below the palms. The held finish
   * is 0.73 above and 0.21 forward. These proportions and the clock are
   * provisional staging values. With `at`, the head looks toward that world
   * point.
   * `stand`, `walk` and `ballSport` can cut in from `relax`. A staged catch
   * can cut in from `stroke`.
   *
   * @param context The entering defender, optional aim point and manner.
   * @returns The contest's prepared motion, decisive at `stroke`.
   * Returned findings explain inadmissible manner or why an
   *   arm cannot fit the palm targets with the entry footing.
   * @see https://assets.fiba.basketball/image/upload/documents-corporate-wabc-coaching-manual-level-2-eng.pdf#page=89
   * @mechanics delegated
   */
  export function highHandContest(
    context: IAutoMovieMotionHumanActionContext<
      Pick<IAutoMovieMotionHumanBallSport.IParams, "at" | "manner">
    >,
  ): ReturnType<typeof prepareHighHandContest> {
    return prepareHighHandContest(context);
  }
}
