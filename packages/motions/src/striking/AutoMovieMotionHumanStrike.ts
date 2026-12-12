import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCloseStrike,
  IAutoMovieMotionHumanDefend,
  IAutoMovieMotionHumanFootStrike,
  IAutoMovieMotionHumanGuard,
  IAutoMovieMotionHumanKick,
  IAutoMovieMotionHumanKnee,
  IAutoMovieMotionHumanLexiconBladeParams,
  IAutoMovieMotionHumanLexiconStrikeParams,
  IAutoMovieMotionHumanPunch,
  IAutoMovieMotionHumanStep,
} from "@automovie/interface";

import { strikeBind } from "../internal/strike/strikeBind";
import { strikeCut } from "../internal/strike/strikeCut";
import { strikeEnGarde } from "../internal/strike/strikeEnGarde";
import { strikeLunge } from "../internal/strike/strikeLunge";
import { strikeParry } from "../internal/strike/strikeParry";
import { strikeRiposte } from "../internal/strike/strikeRiposte";
import { strikeStageBladeFootwork } from "../internal/strike/strikeStageBladeFootwork";
import { strikeTaken } from "../internal/strike/strikeTaken";
import { STRIKE_ROWS } from "../internal/striking-actions/STRIKE_ROWS";
import { kick as prepareKick } from "../internal/striking-actions/kick";
import { prepareHumanCloseStrike } from "../internal/striking-actions/prepareHumanCloseStrike";
import { prepareHumanFootStrike } from "../internal/striking-actions/prepareHumanFootStrike";
import { prepareHumanStrikeDefend } from "../internal/striking-actions/prepareHumanStrikeDefend";
import { prepareHumanStrikeGuard } from "../internal/striking-actions/prepareHumanStrikeGuard";
import { prepareHumanStrikeKnee } from "../internal/striking-actions/prepareHumanStrikeKnee";
import { prepareHumanStrikePunch } from "../internal/striking-actions/prepareHumanStrikePunch";
import { prepareHumanStrikeStep } from "../internal/striking-actions/prepareHumanStrikeStep";

/**
 * The striking templates: the fighting stance and the strikes thrown from it.
 * Each returns its prepared motion.
 */
export namespace AutoMovieMotionHumanStrike {
  /**
   * Play the stage footwork between two floor marks.
   *
   * @mechanics delegated
   */
  export function stageBladeFootwork(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanLexiconBladeParams["stageBladeFootwork"]>,
  ): ReturnType<typeof strikeStageBladeFootwork> {
    return strikeStageBladeFootwork(context);
  }

  /**
   * Play the staged blade's guard.
   *
   * @mechanics delegated
   */
  export function enGarde(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanLexiconBladeParams["enGarde"]>,
  ): ReturnType<typeof strikeEnGarde> {
    return strikeEnGarde(context);
  }

  /**
   * Play the staged opening cut.
   *
   * @mechanics delegated
   */
  export function cut(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanLexiconBladeParams["cut"]>,
  ): ReturnType<typeof strikeCut> {
    return strikeCut(context);
  }

  /**
   * Play the staged lunge.
   *
   * @mechanics delegated
   */
  export function lunge(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanLexiconBladeParams["lunge"]>,
  ): ReturnType<typeof strikeLunge> {
    return strikeLunge(context);
  }

  /**
   * Play a parry of the action named by the scene.
   *
   * @mechanics delegated
   */
  export function parry(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanLexiconBladeParams["parry"]>,
  ): ReturnType<typeof strikeParry> {
    return strikeParry(context);
  }

  /**
   * Play the parry and keep its staged hold.
   *
   * @mechanics delegated
   */
  export function bind(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanLexiconBladeParams["bind"]>,
  ): ReturnType<typeof strikeBind> {
    return strikeBind(context);
  }

  /**
   * Play the staged reply after a parry.
   *
   * @mechanics delegated
   */
  export function riposte(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanLexiconBladeParams["riposte"]>,
  ): ReturnType<typeof strikeRiposte> {
    return strikeRiposte(context);
  }

  /**
   * Keep the staged blade at the place where the named parry left it.
   *
   * @mechanics delegated
   */
  export function taken(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanLexiconBladeParams["taken"]>,
  ): ReturnType<typeof strikeTaken> {
    return strikeTaken(context);
  }

  /**
   * Step in the stance's forward, back or sideways direction with both hands
   * keeping the guard. The foot on the side of travel moves first, and the
   * far foot follows to restore the stance without crossing.
   *
   * Each step takes `step.period`, with its two feet moving in sequence. A
   * turn without travel pivots on the lead foot, and a lead change mirrors
   * the last landing. An interrupted step's airborne foot lands first.
   *
   * @param context The occurrence, with the direction and optional length,
   *   count, turn, lead change and guard style.
   * @returns The motion and its cuts, or the finding with any admitted step.
   * @mechanics delegated
   */
  export function step(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanStep.IParams>,
  ): ReturnType<typeof prepareHumanStrikeStep> {
    return prepareHumanStrikeStep(context);
  }

  /**
   * Take the fighting stance and hold it.
   *
   * The feet step to the stance's places, the root sinks and turns, the chin
   * tucks and the stance bounces (`AutoMovieMotionHumanGuard.take`), while both
   * fists close and come up to the guard (`AutoMovieMotionHumanGuard.hold`,
   * `AutoMovieMotionHumanHand.shape`). The stance sets in `form`, 0.6 s, about
   * two of a fighter's footwork steps (provisional, missing: a measured time to
   * take a fighting stance); the guard holds through `set`, for the rest of
   * `duration` (1 s when absent).
   *
   * Events: `set` as the stance is taken.
   *
   * @param context The occurrence, with the stance's `stance` (`orthodox` leads
   *   with the left foot; the entry's lead when absent), `facing` and `style`.
   * @returns The prepared motion.
   * @throws {Error} `parameter` (axis `duration`) for a
   *   duration under the 0.6 s the stance takes; give 0.6 s or more.
   * @mechanics delegated
   */
  export function guard(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanGuard.IParams>,
  ): ReturnType<typeof prepareHumanStrikeGuard> {
    return prepareHumanStrikeGuard(context);
  }

  /**
   * Defend against one placed strike aimed at this performer
   * (`IAutoMovieMotionHumanDefend`).
   *
   * When: `AutoMovieMotionHumanWeapon.defend` decides the start and outcome
   * from the strike's launch, its contact (or a feint's shown point) and its
   * telegraph (a round kick 1, any other kick, knee or close strike 0.8, a lead
   * straight 0.4, any other punch 0.6), with the defence's movement read at
   * the skill (`STRIKING_RANGES.defendMovement`). The defender is free to move
   * from the defence's own opening (the law's `earliest`), so a defender still
   * busy with the previous action starts there and is late or fails. The limb
   * or head moves from `read` to `set`, holds one movement past the later of
   * `set` and the strike's `contact`, then returns over one hand recovery.
   * Those instants are matched to the attacker and keep their lengths under
   * the manner; the return varies with it.
   *
   * Where: on the defender's own struck region. The struck side is the
   * region's, or for a central region the side the attacking limb comes in on.
   * `cover`: the glove's back over a head region, both gloves on the cheeks
   * for a central one, or the elbow over a body region. `elbowBlock`: the
   * elbow over the ribs, or the struck body region. `highBlock`: the middle of
   * the forearm beside the temple. `parry`: the incoming side's palm a
   * forearm ahead of the region on its outward normal. `slip` and `sway`: the
   * body above the hips tilted to the struck side or back until the head
   * clears its radius, the fist's and a margin. `roll`: a forward lean until
   * the head drops two of its radii. `check`: the struck side's knee raised
   * ahead of the hips and out (`DEFEND_FORM`, provisional). Each moving arm
   * or leg is offered to the contact resolution (`AutoMovieMotionHumanWeapon.offer`)
   * from `read` to `release`, so it holds where it meets the attacker's limb
   * instead of passing through it.
   *
   * Events: `read`, `set`, `contact` in the order the timing gives them,
   * `release` and `recovered` (`end`); `set` is the decisive instant.
   *
   * Cuts: from `contact` on, the next defence of a combination or a counter
   * (`punch`, `kick`, `knee`, `closeStrike`, `footStrike`) may cut the hold
   * or the return to the guard; every strike's return (`punch`, `kick`,
   * `knee`, `closeStrike`, `footStrike`) may likewise be cut by a defence
   * from its impact. A defence placed at its strike's start therefore opens
   * before the defender's previous defence or strike has recovered.
   *
   * @param context The occurrence, with the `kind`, the strike's anchor
   *   `against`, the forced `outcome` and the `manner`.
   * @returns The prepared motion.
   * @throws {Error} `parameter` (axis `against`) for a
   *   strike aimed at someone else, an action that is no strike, a strike with
   *   no contact, or a defence that opens after the strike's contact (with the
   *   contact as the latest second); `AutoMovieMotionHumanWeapon.defend`'s
   *   refusal of a forced outcome no plausible timing from the defence's
   *   opening reaches.
   * @mechanics delegated
   */
  export function defend(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanDefend.IParams>,
  ): ReturnType<typeof prepareHumanStrikeDefend> {
    return prepareHumanStrikeDefend(context);
  }

  /**
   * Drive a knee into a target from the stance, or from a clinch on a person.
   *
   * The thigh lifts through 60 % of the way out and the hips drive in through
   * the rest (provisional reading of the clinch knee), the knee landing at the
   * chamber's share of the kick's delivery (Gavagan and Sayers 2017: the
   * preparation 0.074 s and the chamber, 14 % of the 1.02 s execution, over
   * those and the 11 % extension), read at the performer's skill; it recoils
   * over the kick's recoil (`AutoMovieMotionHumanWeapon.strike`). The trunk
   * leans 10° back from the target at the contact (provisional readings of
   * coaching photographs). A target beyond the thigh's reach is met by the
   * stance shuffling in, lead foot first, by what the thigh lacks, at most one
   * stance length (`AutoMovieMotionHumanGuard.advance`), before the drive,
   * and the hips drive in over the lead foot by what the knee still lacks at
   * the contact, plus the contact's tolerance (`contact.point`). On a
   * person both palms clinch the neck's far sides from `drive` to `impact`;
   * else the gloves hold the guard.
   *
   * Events: `launch` (`start`), `impact`, the decisive instant, and
   * `recovered` (`end`).
   *
   * @param context The occurrence, with the target `at` and the `leg` (`lead`
   *   or `rear`, the rear when absent).
   * @returns The prepared motion.
   * @throws {Error} `parameter` (axis `at`) for a target
   *   of kind `none`; aim the knee at a person, a prop or a point.
   * @mechanics local the hips' drive by what the knee lacks at the contact,
   *   to move to a primitive that admits a knee goal by the level root
   *   travel setting the thigh on it, closing on a far target and backing off
   *   a near one
   */
  export function knee(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanKnee.IParams>,
  ): ReturnType<typeof prepareHumanStrikeKnee> {
    return prepareHumanStrikeKnee(context);
  }

  /**
   * Throw a punch or a close hand strike at a target and recover to the guard.
   *
   * The hand's surface is driven onto the target and back
   * (`AutoMovieMotionHumanWeapon.strike`) while the other glove keeps the guard.
   * The trunk turns to carry the striking shoulder: a rear hand by twice the
   * stance's turn, square and past, a lead hook by that turn the other way. A
   * rear hand thrown in place pivots the rear foot on its ball. A target out of
   * the arm's reach is met by the lead foot stepping in and the rear dragged
   * after it, the stepping jab; a feint never steps. A foot the entry leaves in
   * the air lands by mid-delivery when no step takes it.
   *
   * The elbow at the contact follows the technique (IBA coaching manual, pp. 42
   * to 45): level for a hook, tucked for an uppercut, in front for a hammerfist
   * and at the least strain for the rest. The delivery is
   * `AutoMovieMotionHumanGuard.delivery`'s and the recovery the skill's
   * (`STRIKING_RANGES`); a combination leaves a punch at least 0.12 s
   * (provisional, missing: a measured shortest delivery in a combination), and a
   * miss passes 0.15 m clear (Liles, stage combat).
   *
   * Variation: a manner's `variation` spreads the point aimed at within a
   * person's region by the seeded strike offset on its tangent plane
   * (`AutoMovieMotionHumanVariation.strike`, keyed `point`), read at
   * `aimSkill` when given and bounded by the region's radius; the plan
   * carries it as `aimed`. An authored `accuracy` point replaces it. The striking
   * discipline's `guard.drop` fault lowers the returning arm through the
   * return, at full depth for a novice and none for an elite, in a seeded
   * share of punches (`STRIKING_DISCIPLINE`); a feint shows none.
   *
   * Events: `launch` (`start`), `impact`, the decisive instant, and
   * `recovered` (`end`).
   *
   * @param context The occurrence, with the target `at`, the `technique`, the
   *   `hand` (`rear` for an uppercut and `lead` otherwise when absent), the
   *   `accuracy` and a `feint` share.
   * @returns The prepared motion.
   * @throws {Error} `parameter` (axis `feint`) for a feint
   *   outside (0, 1); show part of the delivery, such as 0.4. Otherwise as
   *   `AutoMovieMotionHumanWeapon.strike` refuses.
   * @mechanics delegated
   */
  export function punch(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanPunch.IParams>,
  ): ReturnType<typeof prepareHumanStrikePunch> {
    return prepareHumanStrikePunch(context);
  }

  /**
   * Strike at close range with an elbow, a spinning backfist or the forehead.
   *
   * One template for every close strike; pass `technique`:
   *
   * - `horizontalElbow`, `risingElbow`, `descendingElbow`: the `arm`'s elbow
   *   driven onto the target with the arm folded
   *   (`AutoMovieMotionHumanWeapon.strike`), the trunk turning the striking
   *   shoulder forward 50°, 30° or 20° for the rear arm and 0.8 of it back for
   *   the lead (provisional readings of the coached hook and uppercut turns,
   *   missing: a measured trunk rotation for each elbow strike);
   * - `spinningElbow`, `spinningBackfist`: the body pivots a whole turn on the
   *   lead foot's ball over 4/3 of the delivery
   *   (`AutoMovieMotionHumanStep.shuffle`), the striking arm at the guard,
   *   then the elbow or the back of the hand lands in the last 2/3;
   * - `headbutt`: the forehead driven onto the target by the trunk's hinge
   *   from `drive`; on a person both palms clinch the neck's far sides from
   *   `drive` through `hold`.
   *
   * The delivery and the recovery are the punch's, read at the performer's
   * skill (`STRIKING_RANGES`); the recovery's first 0.4 holds a headbutt's
   * neck. The other glove holds the guard.
   *
   * Events: `launch` (`start`), `impact`, the decisive instant, and `recovered`
   * (`end`).
   *
   * @param context The occurrence, with the `technique`, the target `at`, the
   *   `arm` (`lead` or `rear`, the rear when absent) and a `feint` share.
   * @returns The prepared motion.
   * @throws {Error} `parameter` (axis `feint`) for a
   *   share outside (0, 1), and (axis `at`) for a target of kind `none`; aim
   *   the strike at a person, a prop or a point.
   * @mechanics delegated
   */
  export function closeStrike(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanCloseStrike.IParams>,
  ): ReturnType<typeof prepareHumanCloseStrike> {
    return prepareHumanCloseStrike(context);
  }

  /**
   * Throw a round kick with the lower shin or a push kick (teep) with the ball
   * of the foot, and recoil to the stance.
   *
   * The knee rises toward a point a thigh's length before the hips, then the
   * striking surface is driven onto the target and back
   * (`AutoMovieMotionHumanWeapon.strike`) while both gloves hold the guard.
   * The delivery and the recoil are Gavagan and Sayers' (2017) round kick read
   * at the performer's skill (`STRIKING_RANGES`): the chamber at 0.66 of the
   * delivery, the contact at its end. The round kick lands at 0.55 of the
   * leg's peak speed, the push kick at 0.8 as it drives through. A round kick
   * entered before another round kick's `chamber` redirects it, landing at
   * what is left of that kick's delivery.
   *
   * Events: `launch` (`start`), `chamber`, `impact`, the decisive instant, and
   * `recovered` (`end`).
   *
   * @param context The occurrence, with the `technique` (`round` or `push`),
   *   the target `at`, the `leg` (`lead` or `rear`; the rear for a round kick
   *   and the lead for a push kick when absent), the `accuracy` and a `feint`
   *   share.
   * @returns The prepared motion.
   * @throws {Error} `parameter` (axis `at`) for a target
   *   of kind `none`; aim the kick at a person, a prop or a point. `parameter`
   *   (axis `feint`) for a share outside (0, 0.66]; show part of the chamber.
   * @mechanics delegated
   */
  export function kick(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanKick.IParams>,
  ): ReturnType<typeof prepareKick> {
    return prepareKick(context);
  }

  /**
   * Kick with the foot's heel or sole: a side, back, hook, crescent, axe,
   * stomp or sweep kick, optionally spinning or jumping.
   *
   * One template for every foot strike; pass `technique`, and `spin` or `jump`
   * for those variants. The foot is driven through a chamber, the knee raised
   * toward a point a thigh's length before the hips, and meets the target at
   * 82 % of the extension, after its peak speed (Wasik 2011), then recoils
   * (`AutoMovieMotionHumanWeapon.strike`). A crescent, a stomp and a sweep
   * strike with the sole, the others with the heel; a sweep lands through a
   * person instead of stopping on them. The body turns on the support ball, a
   * side kick a quarter turn and a back kick a half (mirrored for the left
   * leg), a spin a whole turn more over one more kick's delivery
   * (`AutoMovieMotionHumanStep.shuffle`). A jump flies the root to an apex a
   * quarter of the leg's length (provisional, missing: a measured jumping
   * kick's centre-of-mass rise), centred on the contact
   * (`AutoMovieMotionHumanFlight.arc`). The side kick's delivery is its own
   * measured range, the others the kick's (`STRIKING_RANGES`); both gloves
   * hold the guard.
   *
   * Events: `launch` (`start`), `impact`, the decisive instant, and `recovered`
   * (`end`).
   *
   * @param context The occurrence, with the `technique`, the target `at`, the
   *   `leg` (`lead` or `rear`, the rear when absent), `spin` and `jump`.
   * @returns The prepared motion.
   * @throws {Error} `parameter` (axis `at`) for a target
   *   of kind `none`; aim the strike at a person, a prop or a point.
   * @mechanics delegated
   */
  export function footStrike(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanFootStrike.IParams>,
  ): ReturnType<typeof prepareHumanFootStrike> {
    return prepareHumanFootStrike(context);
  }

  /**
   * A jab: the lead straight, a row of {@link punch} (`straight`, `lead`).
   *
   * @param context The occurrence, with the punch's target and options.
   * @returns The prepared jab.
   * @throws {Error} As {@link punch}.
   * @mechanics delegated
   */
  export function jab(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanLexiconStrikeParams["jab"]>,
  ): ReturnType<typeof punch> {
    return punch({ ...context, params: { ...context.params, ...STRIKE_ROWS.jab.params } });
  }

  /**
   * A cross: the rear straight, a row of {@link punch} (`straight`, `rear`).
   *
   * @param context The occurrence, with the punch's target and options.
   * @returns The prepared cross.
   * @throws {Error} As {@link punch}.
   * @mechanics delegated
   */
  export function cross(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanLexiconStrikeParams["cross"]>,
  ): ReturnType<typeof punch> {
    return punch({ ...context, params: { ...context.params, ...STRIKE_ROWS.cross.params } });
  }

  /**
   * A lead hook, a row of {@link punch} (`hook`, `lead`).
   *
   * @param context The occurrence, with the punch's target and options.
   * @returns The prepared hook.
   * @throws {Error} As {@link punch}.
   * @mechanics delegated
   */
  export function leadHook(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanLexiconStrikeParams["leadHook"]>,
  ): ReturnType<typeof punch> {
    return punch({ ...context, params: { ...context.params, ...STRIKE_ROWS.leadHook.params } });
  }

  /**
   * A rear hook, a row of {@link punch} (`hook`, `rear`).
   *
   * @param context The occurrence, with the punch's target and options.
   * @returns The prepared hook.
   * @throws {Error} As {@link punch}.
   * @mechanics delegated
   */
  export function rearHook(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanLexiconStrikeParams["rearHook"]>,
  ): ReturnType<typeof punch> {
    return punch({ ...context, params: { ...context.params, ...STRIKE_ROWS.rearHook.params } });
  }

  /**
   * A lead uppercut, a row of {@link punch} (`uppercut`, `lead`).
   *
   * @param context The occurrence, with the punch's target and options.
   * @returns The prepared uppercut.
   * @throws {Error} As {@link punch}.
   * @mechanics delegated
   */
  export function leadUppercut(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanLexiconStrikeParams["leadUppercut"]>,
  ): ReturnType<typeof punch> {
    return punch({ ...context, params: { ...context.params, ...STRIKE_ROWS.leadUppercut.params } });
  }

  /**
   * A rear uppercut, a row of {@link punch} (`uppercut`, `rear`).
   *
   * @param context The occurrence, with the punch's target and options.
   * @returns The prepared uppercut.
   * @throws {Error} As {@link punch}.
   * @mechanics delegated
   */
  export function rearUppercut(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanLexiconStrikeParams["rearUppercut"]>,
  ): ReturnType<typeof punch> {
    return punch({ ...context, params: { ...context.params, ...STRIKE_ROWS.rearUppercut.params } });
  }

  /**
   * A wing chun chain punch with the lead hand, a vertical fist along the
   * centreline: a row of {@link punch} (`verticalFist`, `lead`).
   *
   * @param context The occurrence, with the punch's target and options.
   * @returns The prepared chain punch.
   * @throws {Error} As {@link punch}.
   * @mechanics delegated
   */
  export function chainPunch(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanLexiconStrikeParams["chainPunch"]>,
  ): ReturnType<typeof punch> {
    return punch({ ...context, params: { ...context.params, ...STRIKE_ROWS.chainPunch.params } });
  }

  /**
   * A wing chun chain punch with the rear hand: a row of {@link punch}
   * (`verticalFist`, `rear`).
   *
   * @param context The occurrence, with the punch's target and options.
   * @returns The prepared chain punch.
   * @throws {Error} As {@link punch}.
   * @mechanics delegated
   */
  export function rearChainPunch(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanLexiconStrikeParams["rearChainPunch"]>,
  ): ReturnType<typeof punch> {
    return punch({ ...context, params: { ...context.params, ...STRIKE_ROWS.rearChainPunch.params } });
  }

  /**
   * A backfist with the lead hand, the back of the fist swung out across the
   * line: a row of {@link punch} (`backfist`, `lead`).
   *
   * @param context The occurrence, with the punch's target and options.
   * @returns The prepared backfist.
   * @throws {Error} As {@link punch}.
   * @mechanics delegated
   */
  export function backfist(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanLexiconStrikeParams["backfist"]>,
  ): ReturnType<typeof punch> {
    return punch({ ...context, params: { ...context.params, ...STRIKE_ROWS.backfist.params } });
  }

  /**
   * A hammerfist with the rear hand, the fist's little-finger edge brought
   * down: a row of {@link punch} (`hammerfist`, `rear`).
   *
   * @param context The occurrence, with the punch's target and options.
   * @returns The prepared hammerfist.
   * @throws {Error} As {@link punch}.
   * @mechanics delegated
   */
  export function hammerfist(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanLexiconStrikeParams["hammerfist"]>,
  ): ReturnType<typeof punch> {
    return punch({ ...context, params: { ...context.params, ...STRIKE_ROWS.hammerfist.params } });
  }

  /**
   * A palm-heel strike with the rear hand, the heel of the open palm driven
   * along the line: a row of {@link punch} (`palmHeel`, `rear`).
   *
   * @param context The occurrence, with the punch's target and options.
   * @returns The prepared palm-heel strike.
   * @throws {Error} As {@link punch}.
   * @mechanics delegated
   */
  export function palmHeel(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanLexiconStrikeParams["palmHeel"]>,
  ): ReturnType<typeof punch> {
    return punch({ ...context, params: { ...context.params, ...STRIKE_ROWS.palmHeel.params } });
  }

  /**
   * A horizontal elbow with the rear arm, swept across the line: a row of
   * {@link closeStrike} (`horizontalElbow`, `rear`).
   *
   * @param context The occurrence, with the close strike's target and options.
   * @returns The prepared elbow.
   * @throws {Error} As {@link closeStrike}.
   * @mechanics delegated
   */
  export function horizontalElbow(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanLexiconStrikeParams["horizontalElbow"]>,
  ): ReturnType<typeof closeStrike> {
    return closeStrike({ ...context, params: { ...context.params, ...STRIKE_ROWS.horizontalElbow.params } });
  }

  /**
   * A rising elbow with the rear arm, brought up under the target: a row of
   * {@link closeStrike} (`risingElbow`, `rear`).
   *
   * @param context The occurrence, with the close strike's target and options.
   * @returns The prepared elbow.
   * @throws {Error} As {@link closeStrike}.
   * @mechanics delegated
   */
  export function risingElbow(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanLexiconStrikeParams["risingElbow"]>,
  ): ReturnType<typeof closeStrike> {
    return closeStrike({ ...context, params: { ...context.params, ...STRIKE_ROWS.risingElbow.params } });
  }

  /**
   * A descending elbow with the rear arm, brought down onto the target: a row
   * of {@link closeStrike} (`descendingElbow`, `rear`).
   *
   * @param context The occurrence, with the close strike's target and options.
   * @returns The prepared elbow.
   * @throws {Error} As {@link closeStrike}.
   * @mechanics delegated
   */
  export function descendingElbow(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanLexiconStrikeParams["descendingElbow"]>,
  ): ReturnType<typeof closeStrike> {
    return closeStrike({ ...context, params: { ...context.params, ...STRIKE_ROWS.descendingElbow.params } });
  }

  /**
   * A spinning elbow, a whole turn on the lead ball and the rear elbow landing
   * as it comes past: a row of {@link closeStrike} (`spinningElbow`, `rear`).
   *
   * @param context The occurrence, with the close strike's target and options.
   * @returns The prepared elbow.
   * @throws {Error} As {@link closeStrike}.
   * @mechanics delegated
   */
  export function spinningElbow(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanLexiconStrikeParams["spinningElbow"]>,
  ): ReturnType<typeof closeStrike> {
    return closeStrike({ ...context, params: { ...context.params, ...STRIKE_ROWS.spinningElbow.params } });
  }

  /**
   * A spinning backfist, a whole turn on the lead ball and the back of the
   * rear fist landing as it comes past: a row of {@link closeStrike}
   * (`spinningBackfist`, `rear`).
   *
   * @param context The occurrence, with the close strike's target and options.
   * @returns The prepared backfist.
   * @throws {Error} As {@link closeStrike}.
   * @mechanics delegated
   */
  export function spinningBackfist(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanLexiconStrikeParams["spinningBackfist"]>,
  ): ReturnType<typeof closeStrike> {
    return closeStrike({ ...context, params: { ...context.params, ...STRIKE_ROWS.spinningBackfist.params } });
  }

  /**
   * A headbutt, the forehead driven onto the target and the hands on a
   * person's neck: a row of {@link closeStrike} (`headbutt`).
   *
   * @param context The occurrence, with the close strike's target and options.
   * @returns The prepared headbutt.
   * @throws {Error} As {@link closeStrike}.
   * @mechanics delegated
   */
  export function headbutt(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanLexiconStrikeParams["headbutt"]>,
  ): ReturnType<typeof closeStrike> {
    return closeStrike({ ...context, params: { ...context.params, ...STRIKE_ROWS.headbutt.params } });
  }

  /**
   * A side kick with the lead leg, the heel driven along the line with the hip
   * turned over: a row of {@link footStrike} (`side`, `lead`).
   *
   * @param context The occurrence, with the foot strike's target and options.
   * @returns The prepared kick.
   * @throws {Error} As {@link footStrike}.
   * @mechanics delegated
   */
  export function sideKick(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanLexiconStrikeParams["sideKick"]>,
  ): ReturnType<typeof footStrike> {
    return footStrike({ ...context, params: { ...context.params, ...STRIKE_ROWS.sideKick.params } });
  }

  /**
   * A back kick with the rear leg, turned away and the heel thrust behind: a
   * row of {@link footStrike} (`back`, `rear`).
   *
   * @param context The occurrence, with the foot strike's target and options.
   * @returns The prepared kick.
   * @throws {Error} As {@link footStrike}.
   * @mechanics delegated
   */
  export function backKick(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanLexiconStrikeParams["backKick"]>,
  ): ReturnType<typeof footStrike> {
    return footStrike({ ...context, params: { ...context.params, ...STRIKE_ROWS.backKick.params } });
  }

  /**
   * A hook kick with the lead leg, the heel swept toward the kicker's own
   * side: a row of {@link footStrike} (`hook`, `lead`).
   *
   * @param context The occurrence, with the foot strike's target and options.
   * @returns The prepared kick.
   * @throws {Error} As {@link footStrike}.
   * @mechanics delegated
   */
  export function hookKick(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanLexiconStrikeParams["hookKick"]>,
  ): ReturnType<typeof footStrike> {
    return footStrike({ ...context, params: { ...context.params, ...STRIKE_ROWS.hookKick.params } });
  }

  /**
   * A crescent kick with the rear leg, the sole swept away from the kicker's
   * side: a row of {@link footStrike} (`crescent`, `rear`).
   *
   * @param context The occurrence, with the foot strike's target and options.
   * @returns The prepared kick.
   * @throws {Error} As {@link footStrike}.
   * @mechanics delegated
   */
  export function crescentKick(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanLexiconStrikeParams["crescentKick"]>,
  ): ReturnType<typeof footStrike> {
    return footStrike({ ...context, params: { ...context.params, ...STRIKE_ROWS.crescentKick.params } });
  }

  /**
   * Capoeira's meia-lua de frente, the rear leg's straight sweep inward across
   * the front: a row of {@link footStrike} (`crescent`, `rear`), whose sole
   * sweeps away from the kicker's own side.
   *
   * @param context The occurrence, with the foot strike's target and options.
   * @returns The prepared kick.
   * @throws {Error} As {@link footStrike}.
   * @mechanics delegated
   */
  export function meiaLuaDeFrente(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanLexiconStrikeParams["meiaLuaDeFrente"]>,
  ): ReturnType<typeof footStrike> {
    return footStrike({ ...context, params: { ...context.params, ...STRIKE_ROWS.meiaLuaDeFrente.params } });
  }

  /**
   * Capoeira's armada, a whole turn and then the rear leg's sweep outward: a
   * row of {@link footStrike} (`hook`, `rear`, `spin`), whose heel sweeps
   * toward the kicker's own side.
   *
   * @param context The occurrence, with the foot strike's target and options.
   * @returns The prepared kick.
   * @throws {Error} As {@link footStrike}.
   * @mechanics delegated
   */
  export function armada(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanLexiconStrikeParams["armada"]>,
  ): ReturnType<typeof footStrike> {
    return footStrike({ ...context, params: { ...context.params, ...STRIKE_ROWS.armada.params } });
  }

  /**
   * An axe kick with the rear leg, the heel brought down from above: a row of
   * {@link footStrike} (`axe`, `rear`).
   *
   * @param context The occurrence, with the foot strike's target and options.
   * @returns The prepared kick.
   * @throws {Error} As {@link footStrike}.
   * @mechanics delegated
   */
  export function axeKick(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanLexiconStrikeParams["axeKick"]>,
  ): ReturnType<typeof footStrike> {
    return footStrike({ ...context, params: { ...context.params, ...STRIKE_ROWS.axeKick.params } });
  }

  /**
   * A stomp with the rear leg, the sole driven straight down onto a
   * floor-level target: a row of {@link footStrike} (`stomp`, `rear`).
   *
   * @param context The occurrence, with the foot strike's target and options.
   * @returns The prepared stomp.
   * @throws {Error} As {@link footStrike}.
   * @mechanics delegated
   */
  export function stomp(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanLexiconStrikeParams["stomp"]>,
  ): ReturnType<typeof footStrike> {
    return footStrike({ ...context, params: { ...context.params, ...STRIKE_ROWS.stomp.params } });
  }

  /**
   * A leg sweep with the lead leg, the sole reaping the partner's support
   * ankle: a row of {@link footStrike} (`sweep`, `lead`). The partner's fall
   * is its own action, synced to the contact.
   *
   * @param context The occurrence, with the foot strike's target and options.
   * @returns The prepared sweep.
   * @throws {Error} As {@link footStrike}.
   * @mechanics delegated
   */
  export function legSweep(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanLexiconStrikeParams["legSweep"]>,
  ): ReturnType<typeof footStrike> {
    return footStrike({ ...context, params: { ...context.params, ...STRIKE_ROWS.legSweep.params } });
  }

  /**
   * A spinning hook kick with the rear leg, a whole turn and then the heel
   * swept across: a row of {@link footStrike} (`hook`, `rear`, `spin`).
   *
   * @param context The occurrence, with the foot strike's target and options.
   * @returns The prepared kick.
   * @throws {Error} As {@link footStrike}.
   * @mechanics delegated
   */
  export function spinningHookKick(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanLexiconStrikeParams["spinningHookKick"]>,
  ): ReturnType<typeof footStrike> {
    return footStrike({ ...context, params: { ...context.params, ...STRIKE_ROWS.spinningHookKick.params } });
  }

  /**
   * A jumping side kick with the lead leg, off the floor at the contact: a row
   * of {@link footStrike} (`side`, `lead`, `jump`).
   *
   * @param context The occurrence, with the foot strike's target and options.
   * @returns The prepared kick.
   * @throws {Error} As {@link footStrike}.
   * @mechanics delegated
   */
  export function jumpingSideKick(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanLexiconStrikeParams["jumpingSideKick"]>,
  ): ReturnType<typeof footStrike> {
    return footStrike({ ...context, params: { ...context.params, ...STRIKE_ROWS.jumpingSideKick.params } });
  }

  /**
   * A round kick with the rear leg: a row of {@link kick} (`round`, `rear`).
   *
   * @param context The occurrence, with the kick's target and options.
   * @returns The prepared kick.
   * @throws {Error} As {@link kick}.
   * @mechanics delegated
   */
  export function roundKick(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanLexiconStrikeParams["roundKick"]>,
  ): ReturnType<typeof kick> {
    return kick({ ...context, params: { ...context.params, ...STRIKE_ROWS.roundKick.params } });
  }

  /**
   * A switch kick, the round kick with the lead leg: a row of {@link kick}
   * (`round`, `lead`).
   *
   * @param context The occurrence, with the kick's target and options.
   * @returns The prepared kick.
   * @throws {Error} As {@link kick}.
   * @mechanics delegated
   */
  export function switchKick(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanLexiconStrikeParams["switchKick"]>,
  ): ReturnType<typeof kick> {
    return kick({ ...context, params: { ...context.params, ...STRIKE_ROWS.switchKick.params } });
  }

  /**
   * A push kick with the lead foot: a row of {@link kick} (`push`, `lead`).
   *
   * @param context The occurrence, with the kick's target and options.
   * @returns The prepared kick.
   * @throws {Error} As {@link kick}.
   * @mechanics delegated
   */
  export function pushKick(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanLexiconStrikeParams["pushKick"]>,
  ): ReturnType<typeof kick> {
    return kick({ ...context, params: { ...context.params, ...STRIKE_ROWS.pushKick.params } });
  }

  /**
   * A teep, the push kick with the rear foot: a row of {@link kick} (`push`,
   * `rear`).
   *
   * @param context The occurrence, with the kick's target and options.
   * @returns The prepared kick.
   * @throws {Error} As {@link kick}.
   * @mechanics delegated
   */
  export function teep(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanLexiconStrikeParams["teep"]>,
  ): ReturnType<typeof kick> {
    return kick({ ...context, params: { ...context.params, ...STRIKE_ROWS.teep.params } });
  }

  /**
   * A knee with the lead leg: a row of {@link knee} (`lead`).
   *
   * @param context The occurrence, with the knee's target and options.
   * @returns The prepared knee.
   * @throws {Error} As {@link knee}.
   * @mechanics delegated
   */
  export function leadKnee(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanLexiconStrikeParams["leadKnee"]>,
  ): ReturnType<typeof knee> {
    return knee({ ...context, params: { ...context.params, ...STRIKE_ROWS.leadKnee.params } });
  }

  /**
   * A knee with the rear leg: a row of {@link knee} (`rear`).
   *
   * @param context The occurrence, with the knee's target and options.
   * @returns The prepared knee.
   * @throws {Error} As {@link knee}.
   * @mechanics delegated
   */
  export function rearKnee(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanLexiconStrikeParams["rearKnee"]>,
  ): ReturnType<typeof knee> {
    return knee({ ...context, params: { ...context.params, ...STRIKE_ROWS.rearKnee.params } });
  }
}
