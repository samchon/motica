import type {
  AutoMovieHumanSide,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanEffectorHeld,
  IAutoMovieMotionHumanLexiconParams,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanReach,
  IAutoMovieMotionTarget,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanCustody } from "../authoring/AutoMovieMotionHumanCustody";
import { AutoMovieMotionHumanPhases } from "../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanReach } from "../authoring/AutoMovieMotionHumanReach";
import { FIREARM_POSES } from "../internal/firearm/FIREARM_POSES";
import { withContactWarnings } from "../internal/partner-contact/withContactWarnings";
import { firearmEyeFrame } from "../internal/firearm/firearmEyeFrame";
import { humanWeaponFirearmDraw } from "../internal/staged-motion/prop-poses/humanWeaponFirearmDraw";
import { humanWeaponFirearmHolster } from "../internal/staged-motion/prop-poses/humanWeaponFirearmHolster";
import { baseStand } from "../internal/base/baseStand";
import { admitHumanNumericRange } from "../internal/human-refusal-diagnostics/admitHumanNumericRange";
import { humanValidationFailure } from "../internal/human-refusal-diagnostics/humanValidationFailure";

/**
 * A handgun drawn from its holster, presented and fired, holstered again, and
 * the surrender it compels.
 *
 * The draw takes the gun into the shooting hand, and the hand keeps it for the
 * acts after. Each act in hand lays the gun's sights, its rear `sight` to its
 * `frontSight`, at a pose in the frame at the shooting side's eye aimed at the
 * target as the act starts: on the line of aim, or at a ready carriage below
 * it. The
 * shooting hand keeps its grip on the gun through the act and holds it past
 * the act, so the hand that drew the gun presents and fires it. The other
 * hand stays free.
 */
export namespace AutoMovieMotionHumanFirearm {
  /** The carriages a handgun is presented to. */
  export type Carriage = "aim" | "highReady" | "lowReady";

  /** A handgun brought to a carriage and held. */
  export interface IPresent {
    /** The held gun's prop subject. */
    gun: string;

    /** The shooting hand, which holds the gun; `right` when absent. */
    hand?: AutoMovieHumanSide;

    /**
     * What is aimed at or faced; a point 10 m ahead on the heading when
     * absent.
     */
    target?: IAutoMovieMotionTarget;

    /** The carriage; `aim` when absent. */
    carriage?: Carriage;

    /**
     * Seconds the carriage is held once reached, at least 0; 1 when absent.
     *
     * @minimum 0
     */
    hold?: number;
  }

  /** One shot from a handgun in hand. */
  export type IFire = Omit<IPresent, "carriage" | "hold">;

  /**
   * Draw the holstered firearm the composition names (`prop`): take it by its
   * grip, the bore continuing the forearm, and lift it 0.15 m clear, a row of
   * `AutoMovieMotionHumanHandling.pickUp` (`handle: "grip"`, `lift` 0.15,
   * `use` from the muzzle along the forearm).
   *
   * Events: the pick-up's.
   *
   * @param context The standing entry, with the firearm as `prop`.
   * @returns The prepared draw.
   * @throws {Error} Each refusal of
   *   `AutoMovieMotionHumanHandling.pickUp`.
   * @mechanics delegated
   */
  export function draw(
    context: IAutoMovieMotionHumanActionContext<
      IAutoMovieMotionHumanLexiconParams["weaponFirearm"]["draw"]
    >,
  ): ReturnType<typeof humanWeaponFirearmDraw> {
    return humanWeaponFirearmDraw(context);
  }

  /**
   * Holster the firearm in hand: put it back where the composition says its
   * holster holds it, a row of `AutoMovieMotionHumanHandling.putDown`.
   *
   * Events: the put-down's.
   *
   * @param context The entry with the firearm in hand, the firearm as `prop`
   *   and the holster's place: a world point (`to`), a bone's frame (`on`),
   *   such as the hips', or a prop's socket (`onto`).
   * @returns The prepared holstering.
   * @throws {Error} Each refusal of
   *   `AutoMovieMotionHumanHandling.putDown`.
   * @mechanics delegated
   */
  export function holster(
    context: IAutoMovieMotionHumanActionContext<
      IAutoMovieMotionHumanLexiconParams["weaponFirearm"]["holster"]
    >,
  ): IAutoMovieMotionHumanPrepared {
    return humanWeaponFirearmHolster(context);
  }

  /**
   * Bring a handgun in hand to the line of aim or a ready carriage and hold it.
   *
   * The sights reach their pose at `presented`, 0.7 s after the start
   * (provisional, between the old present law's 0.9 s at novice and 0.5 s at
   * elite skill), and are held there to the end. `aim` lays them on the line
   * from the eye to the target at arm's length; `highReady` holds the gun at
   * the chest with the muzzle 45° above the line; `lowReady` holds it lower
   * with the muzzle 45° below. The body stands; the head and the other arm are
   * free for overlays.
   *
   * @param context The standing entry with the gun in hand and the carriage.
   * @returns The prepared presentation.
   * @throws {Error} `parameter` on `hold` below 0, and
   *   the reach's refusals when the hand does not hold the gun or the pose is
   *   beyond the arm.
   * @mechanics delegated
   */
  export function present(
    context: IAutoMovieMotionHumanActionContext<IPresent>,
  ): ReturnType<typeof wield> {
    const hold: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("hold", context.params.hold ?? 1, {
      kind: "range", minimum: 0, maximum: null, unit: "s",
    });
    if (!hold.success) return humanValidationFailure(context, hold.errors);
    const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"raise" | "presented">> = AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "raise", length: 0.7, event: false },
        { name: "presented", length: hold.value, fixed: true },
      ],
    });
    if (!clock.success) return clock;
    return wield(context, clock.value, "presented", [
      {
        time: "presented",
        pose: FIREARM_POSES[context.params.carriage ?? "aim"],
      },
    ], clock.warnings);
  }

  /**
   * Fire one shot from a handgun in hand.
   *
   * The sights come onto the line of aim as the trigger is pressed, at
   * `break` 0.1 s in; the muzzle rises 10° about the hand to `risen` 0.07 s
   * later and returns onto the line by the end, 0.42 s in all (provisional,
   * the old fire law's press, rise and return). `break` is the act's decisive
   * instant, which a reaction synced to the shot meets. The trigger's travel
   * and the round's flight are not staged.
   *
   * @param context The standing entry with the gun in hand and the target.
   * @returns The prepared shot.
   * @throws {Error} The reach's refusals when the hand
   *   does not hold the gun or the line of aim is beyond the arm.
   * @mechanics delegated
   */
  export function fire(
    context: IAutoMovieMotionHumanActionContext<IFire>,
  ): ReturnType<typeof wield> {
    const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"press" | "break" | "risen">> = AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "press", length: 0.1, event: false },
        { name: "break", length: 0.07 },
        { name: "risen", length: 0.25 },
      ],
    });
    if (!clock.success) return clock;
    return wield(context, clock.value, "break", [
      { time: "break", pose: FIREARM_POSES.aim },
      { time: "risen", pose: FIREARM_POSES.recoil },
      { time: "end", pose: FIREARM_POSES.aim },
    ], clock.warnings);
  }

  /** A surrender held with the hands on the head. */
  export interface ISurrender {
    /**
     * Seconds held once the hands are on the head, at least 0; 2 when absent.
     *
     * @minimum 0
     */
    hold?: number;
  }

  /**
   * Surrender: lace both open hands on the back of the head and hold.
   *
   * Both palms reach the back of the head beside the midline, fingers toward
   * each other, at `surrendered` 0.8 s in (provisional), and stay there for
   * the hold, the compliance posture a gunman orders. The body stands; enter
   * with both hands empty.
   *
   * @param context The standing entry with empty hands and the hold.
   * @returns The prepared surrender.
   * @throws {Error} `parameter` on `hold` below 0, and
   *   the reach's refusals when a hand holds a prop or cannot reach the head.
   * @mechanics delegated
   */
  export function surrender(
    context: IAutoMovieMotionHumanActionContext<ISurrender>,
  ): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
    const hold: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("hold", context.params.hold ?? 2, {
      kind: "range", minimum: 0, maximum: null, unit: "s",
    });
    if (!hold.success) return humanValidationFailure(context, hold.errors);
    const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"raise" | "surrendered">> = AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "raise", length: 0.8, event: false },
        { name: "surrendered", length: hold.value, fixed: true },
      ],
    });
    if (!clock.success) return clock;
    const phases: typeof clock.value = clock.value;
    const stood: ReturnType<typeof baseStand> = baseStand(context, { phases });
    const base: ReturnType<typeof baseStand> = clock.warnings === undefined ? stood : { ...stood, warnings: [...clock.warnings, ...(stood.warnings ?? [])] };
    if (!base.success) return base;
    return AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base,
      parts: (["left", "right"] as const).map((side: AutoMovieHumanSide) =>
        AutoMovieMotionHumanReach.arm(context, {
          phases,
          side,
          shape: "flat",
          stages: [
            {
              type: "goal",
              goal: {
                effector: { type: "hand", side },
                target: { type: "place", name: "behindHead", side },
                align: "contact",
              },
              start: "surrendered",
              touch: true,
            },
          ],
        }),
      ),
      decisive: "surrendered",
      yields: ["head"],
    });
  }

  /** Lay the gun's sights through the keyed poses in the eye's aimed frame. */
  function wield<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext<IFire>,
    phases: IAutoMovieMotionHumanPhases<Instant | "start" | "end">,
    decisive: Instant,
    keys: readonly { time: Instant | "end"; pose: IAutoMovieRigidTransform }[],
    warnings: ReturnType<typeof baseStand>["warnings"],
  ): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
    const stood: ReturnType<typeof baseStand> = baseStand(context, { phases });
    const base: ReturnType<typeof baseStand> = warnings === undefined ? stood : { ...stood, warnings: [...warnings, ...(stood.warnings ?? [])] };
    if (!base.success) return base;
    const hand: AutoMovieHumanSide = context.params.hand ?? "right";
    const aimed: ReturnType<typeof firearmEyeFrame> = firearmEyeFrame(
      context,
      hand,
      context.params.target,
    );
    if (!aimed.success) return withContactWarnings(aimed, base);
    const frame: IAutoMovieMotionFrameTarget = aimed.value;
    const effector: IAutoMovieMotionHumanEffectorHeld = {
      type: "held",
      prop: context.params.gun,
      site: "frontSight",
      axis: { from: "sight", to: "frontSight" },
    };
    return AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: aimed.warnings === undefined ? base : { ...base, warnings: [...(base.warnings ?? []), ...aimed.warnings] },
      parts: [
        AutoMovieMotionHumanReach.arm(context, {
          phases,
          side: hand,
          stages: keys.map(({ time, pose }): IAutoMovieMotionHumanReach.IStage<Instant | "start" | "end"> => ({
            type: "goal",
            goal: {
              effector,
              target: { type: "offset", of: frame, transform: pose },
              align: "frame",
              track: "frozen",
            },
            start: time,
          })),
        }),
        // The shooting hand keeps the gun it entered with: a grip window on
        // it through the act and a hold past it, so the hand that holds the
        // gun is the one that lays it.
        AutoMovieMotionHumanCustody.prepareCarry(context, {
          phases,
          prop: context.params.gun,
          sides: [hand],
          start: "start",
          end: "end",
        }),
      ],
      decisive,
      yields: [
        "head",
        hand === "right" ? "leftArm" : "rightArm",
        hand === "right" ? "leftHand" : "rightHand",
      ],
    });
  }
}
