import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanDefenceOutcome,
  IAutoMovieMotionHumanLexiconBladeParams,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanSword,
  IAutoMovieMotionHumanSwordGuard,
  IAutoMovieMotionHumanWeapon,
} from "@automovie/interface";

import { weaponDefend } from "../internal/weapon/weaponDefend";
import { weaponFeint } from "../internal/weapon/weaponFeint";
import { weaponOffer } from "../internal/weapon/weaponOffer";
import { weaponStageBlade } from "../internal/weapon/weaponStageBlade";
import { weaponStrike } from "../internal/weapon/weaponStrike";

/**
 * Weapons in contact between performers: a strike driven onto a target, a
 * striking surface offered to the performance's joint contact resolution, the
 * stopped weapon's ride on the body it met, a feint's timing and a defence's
 * outcome.
 *
 * The performance sweeps every offered weapon of every performer on one clock
 * (`IAutoMovieMotionHumanActionPlan.weapons`) and commits each weapon's first
 * contact with another performer (`IAutoMovieMotionHumanActionPlan.stop`). A
 * law never scans for contacts itself, so two strikes thrown at once each meet
 * whichever limb or head is first in their way.
 */
export namespace AutoMovieMotionHumanWeapon {
  /**
   * Prepare a staged blade beat with its original clock, held prop and cues.
   * The selected beat's preparation supplies the posture and contact windows.
   *
   * @param context The occurrence and its placed scene readers.
   * @param staging The beat and its authored parameters.
   * @returns The prepared base and the metadata needed to assemble the beat.
   */
  export function stageBlade(
    context: IAutoMovieMotionHumanActionContext,
    staging: StagedBlade,
  ): ReturnType<typeof weaponStageBlade> {
    return weaponStageBlade(context, staging);
  }

  /**
   * The blade beats used by the staged compositions and their parameters: a
   * named `guard` (`middle` when absent), the beats of the staged lexicon, and
   * a `cut` from the authored line (`above` when absent).
   */
  export type StagedBlade =
    | {
        [Kind in Exclude<StageKind, "cut">]: {
          type: Kind;
          params: IAutoMovieMotionHumanLexiconBladeParams[Kind];
        };
      }[Exclude<StageKind, "cut">]
    | { type: "cut"; params: IAutoMovieMotionHumanSword.ICut }
    | { type: "guard"; params: IAutoMovieMotionHumanSwordGuard.IParams };

  /**
   * Offer a striking limb to the joint contact resolution over a window, and
   * ride the stopped limb on the body it meets.
   *
   * The weapon is a chain of three tapered capsules whose radii are the body's
   * girths at each joint: an arm's upper arm, forearm and fist (its axis ends
   * one forearm radius behind the knuckles), or a leg's thigh, shin and foot
   * (to the ball). Capsule ids are `<limb>.<segment>`, as in `rightArm.fist`,
   * unique in the act. The weapon is live from `start` until `end` plus
   * the settling tail of the defaults key `weapon.tail`, which the part
   * reports.
   *
   * The performance sweeps the weapon over the film and holds the limb where it
   * meets another performer. A weapon that meets nothing follows its act. The
   * part names no event; the act's phases name the contact.
   *
   * Skill and seed change nothing: the weapon follows the act's trajectory.
   *
   * @param context The occurrence's context.
   * @param props The phases, the weapon, the window and the record.
   * @returns The part: the limb's three capsules as weapons.
   *   Returns `parameter` (axis `end`) when the
   *   window closes at or before its opening: name a closing instant after the
   *   opening one.
   */
  export function offer<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanWeapon.IOffer<Instant>,
  ): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
    return weaponOffer<Instant>(context, props);
  }

  /**
   * A strike's delivery re-timed as a feint: the delivery shown to a share,
   * then returned in the same time.
   *
   * The phases are `delivery` from the start and `shown` from the shown end,
   * which the act may name as its decisive instant. Both keep their lengths:
   * the delivery is already the performer's, timed by the law. The phases
   * offer no weapon; a `strike` with a `feint` outcome offers its limb.
   *
   * Skill and seed change nothing beyond the delivery's own timing.
   *
   * @param context The occurrence's context.
   * @param props The full delivery's time and the share shown.
   * @returns The feint's phases: `start`, `delivery`, `shown` and `end`.
   * The result carries a `parameter` finding on `share` for a
   *   share outside (0, 1): give a share between 0 and 1, such as 0.4.
   */
  export function feint(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanWeapon.IFeint,
  ): ReturnType<typeof weaponFeint> {
    return weaponFeint(context, props);
  }

  /**
   * Whether a defence is in time, late or fails against one strike, decided
   * from the two performers' timing before any geometry.
   *
   * The defender starts at `launch + RT - lead × telegraph`, with `RT` a simple
   * reaction time drawn from the defender's skill and `lead` the anticipation
   * it buys. The margin `hit - (start + movement)` is in time at zero or more,
   * late down to half the movement time, and a failure below. A forced outcome
   * draws the margin inside the forced band and the band that plausible
   * reaction times and leads reach, stretching the attack within its allowed
   * band first.
   *
   * Use it to decide whether a defender's block or evasion is in time before
   * laying its phases.
   *
   * Variation: without `forced`, the outcome follows the defender's simple
   * reaction time (an ex-Gaussian law, Liu et al. 2018) and the anticipation
   * its reading of the telegraph buys, both read at the defender's skill as
   * Variation ranges. Whether a forced outcome is refused is decided on the
   * whole plausible band of timings, never on one draw, so a refusal does not
   * depend on the seed.
   *
   * @param context The defender's context: its skill and its seeded stream.
   * @param props The strike's timing, the defence's movement time, the
   *   forced outcome and the second the defender is free to move: the
   *   movement starts no earlier, so a defender still busy defends late or
   *   fails, and a forced outcome that start cannot reach refuses.
   * @returns The decision.
   *   Returns `parameter` (axis `outcome`) when no
   *   plausible timing at any allowed stretch reaches the forced outcome, with
   *   `feasible` the outcomes it reaches: force one of those, or change the
   *   attack's telegraph or the defender's proficiency. `parameter` (axis
   *   `attack.hit`) for a contact at or before the launch: give a contact
   *   after it; (axis `movement`) for a movement time not above 0: give one in
   *   seconds; (axis `attack.telegraph`) outside [0, 1]: give one in [0, 1];
   *   (axis `attack.stretch`) for a band that does not hold 1: give a low end
   *   at or below 1 and a high end at or above 1.
   */
  export function defend(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanWeapon.IDefend,
  ): IAutoMovieResult<IAutoMovieMotionHumanDefenceOutcome.IDecision, IAutoMovieMotionError, null> {
    return weaponDefend(context, props);
  }

  /**
   * A strike: the limb's effector driven onto the target at speed and back,
   * its contact decided by the outcome.
   *
   * The path is `AutoMovieMotionHumanReach.strike`'s, as one minimum-jerk unit
   * that lands past its peak (`IAutoMovieMotionHumanReach.IStrike.impact`): the
   * contact speed is `peak` read at the performer's skill times `impact`, and
   * the unit's run toward the contact takes half the time from `start` to `time`,
   * or less where the effector's travel to the target is shorter, so the
   * follow-through is the rest of that same unit. The goal is the target
   * moved on its tangent plane by `aim` and the landing scatter. `tracking`
   * chooses between the live target and a predicted line observed at launch,
   * with optional delayed, superposed minimum-jerk corrections before contact
   * (Flash and Henis 1991):
   *
   * - `land` and `stop`: on the target, where `stop` also offers the limb
   *   (`offer`) from `start` to `time`; the contact the performance commits
   *   reaches the act as `context.stops`.
   * - `graze`: one effector width beside the aim, across the strike's line.
   * - `miss`: `clearance` out along the target's normal.
   * - `extend`: on a point that meets nothing, a strike at no target
   *   (`AutoMovieMotionHumanGuard.opponent`), driven there and back; toward a
   *   point beyond the limb's reach at the contact (on the body the parts
   *   beneath carry), it stops where the reach ends, short by the contact's
   *   tolerance (`contact.point`), and follows through within it.
   * - `feint`: the limb is reached, not struck, to the point `share` of its
   *   travel along the line, held there at `time` and taken back by `end`
   *   (`AutoMovieMotionHumanReach.arm` or `leg`). It offers the limb from
   *   `start` to `time`, so a guard in its line holds it where they meet.
   *
   * The event at `time` is `contact`, `passed` for a miss, `extended` for an
   * extension, or `shown` for a feint.
   *
   * Use it for a punch, kick, elbow, knee or head butt, or a held weapon's
   * blow. Use `defend` to decide the timing of a staged defence.
   *
   * Variation: the contact speed reads `peak` on the `speed` axis; the landing
   * scatters by one draw of the performer's endpoint scatter over the travel
   * (`AutoMovieMotionHumanVariation.accuracy`, keyed `weapon.aim`), a miss
   * keeping only the outward part of its normal draw; every check reads the
   * authored values before any draw.
   *
   * @param context The occurrence's context.
   * @param props The strike.
   * @returns The part: the limb's path, its event and, for a `stop`, its
   *   weapon.
   *   Returns `parameter`, each with its fix:
   *   (axis `start`) unless `start`, `time` and `end` run in order: order them;
   *   (axis `limb`) for a limb surface with no limb: name the limb, or strike
   *   with the head; (axis `peak`) for a limb strike with no peak speed: state
   *   its range; (axis `effector`) for a surface the limb does not carry:
   *   name one of its surfaces, or for a `stop` with a held weapon: use
   *   `land`; (axis `through`) for a drive not into the surface (-Y): point it
   *   into the surface; (axis `outcome`) for a head strike that stops or
   *   grazes: use `land`; (axis `outcome.share`) for a feint share outside
   *   (0, 1): show part of the delivery; (axis `outcome.clearance`) for a miss
   *   gap not above 0: state it in metres; (axis `impact`) outside (0, 1]:
   *   state the share of peak speed it lands at; (axis `end`) when the
   *   follow-through outruns the return: move the return later; (axis
   *   `tracking`) when a head strike or feint would have an online correction:
   *   choose `live` or `launch`. `reach` (axis `target`) for a `land`, `stop`
   *   or `graze` with a hand, held, worn or foot effector whose surface, laid
   *   on the target, puts the limb's end joint past its two segments' length
   *   from its root at the contact, on the body the parts beneath carry: stage
   *   the striker closer, or step in first (`AutoMovieMotionHumanGuard.advance`).
   *   As `AutoMovieMotionHumanReach.strike` refuses the path.
   */
  export function strike<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanWeapon.IStrike<Instant>,
  ): ReturnType<typeof weaponStrike<Instant>> {
    return weaponStrike<Instant>(context, props);
  }

  type StageKind =
    | "stageBladeFootwork"
    | "enGarde"
    | "cut"
    | "lunge"
    | "parry"
    | "bind"
    | "riposte"
    | "taken";

}
