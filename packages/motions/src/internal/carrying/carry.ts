import { AutoMovieEngineGravity } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieMotionHumanChannelClaim,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanAuthoring,
  IAutoMovieMotionHumanBalance,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanCarry,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanReach,
  IAutoMovieMotionManner,
} from "@automovie/interface";
import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBalance } from "../../authoring/AutoMovieMotionHumanBalance";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import { AutoMovieMotionHumanDominance } from "../../authoring/AutoMovieMotionHumanDominance";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanReach } from "../../authoring/AutoMovieMotionHumanReach";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { prepareHumanSupportedAction } from "../base/prepareHumanSupportedAction";
import { IDENTITY } from "../reference-frames/IDENTITY";
import { CARRY_INTERRUPTS } from "./carry/CARRY_INTERRUPTS";
import type { CarryInstant } from "./carry/CarryInstant";
import type { ICarryHold } from "./carry/ICarryHold";
import type { ICarryPlaces } from "./carry/ICarryPlaces";
import { carryBetween } from "./carry/carryBetween";
import { carryPlaces } from "./carry/carryPlaces";
import { loadedWalkPace } from "./loadedWalkPace";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { noHumanMotionValue } from "../human-refusal-diagnostics/noHumanMotionValue";

/**
 * Walking to a floor point while carrying a load or pushing a wheeled one: a
 * bag in one hand, a box in both hands before the body, a child on the hip, or
 * a cart or stroller pushed by its handle.
 *
 * The walk is the travelling base (`AutoMovieMotionHumanBase.travel`), so
 * footfalls, pelvis and a free arm's swing are the gait's; a held load slows
 * it by its mass (`loadedWalkPace`), a pushed one rolls on its wheels. The
 * load is a share of the body's mass in [0, 0.25] (the issue's band). The
 * loaded hands reach their holds over the defaults key `carry.ramp`
 * (`AutoMovieMotionHumanReach`) and keep them, which stops their swing:
 *
 * - `oneHand`: the loaded arm hangs straight below its shoulder (the `hang`
 *   place) with the hand closed on the handle (Zhang, Ye and Wang 2010,
 *   Comput Methods Biomech Biomed Engin 13:339).
 * - `twoHands`: both palms press the sides of a box `carry.boxWidth` of the
 *   shoulders wide, at waist height `carry.boxReach` arm lengths before the
 *   hips (Chaffin et al. 2006's front load).
 * - `hip`: the hand of the hip side lies palm up under the child's seat,
 *   beside the thigh and `carry.hipAhead` arm lengths before the hip joint.
 * - `push`: both hands grip a handle at the elbow's height a forearm before
 *   the shoulders, the upper arms hanging (Hoozemans et al. 1998 on handle
 *   height in pushing).
 *
 * The body leans into the load (`AutoMovieMotionHumanBalance.leanInto`): a
 * held load hangs its mass from the holding hands and the trunk tips away from
 * it about the hips, sideways from a bag or a child, back from a box; a pushed
 * cart resists at its handle by its rolling resistance (`carry.rolling`)
 * times its weight, which tips the trunk forward into the push.
 * The holds ride the body's root frame, so a box keeps its width. The load is
 * not a prop yet, so no grip window is declared. Events: `held`, when the
 * loaded hands have their holds, and the walk's own (its footfalls, the
 * closing step `lastFootfall`, `arrive`). An overlay may take the head and, under a one-hand or
 * hip load, the free arm and hand (the plan's `yields`).
 *
 * Not yet: shoulder straps, backpacks, overhead and head loads, a level tray,
 * the child in the arms, on the shoulders or in a carrier, pulling a trolley or
 * a suitcase, the cart as a moving support, changing hands (`shiftLoad`) and
 * the load as a held prop (`AutoMovieMotionHumanCustody.prepareCarry`).
 */
export function carry(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanCarry.IParams>,
): ReturnType<typeof prepareHumanSupportedAction> {
  const p: IAutoMovieMotionHumanCarry.IParams = context.params;
  const how: IAutoMovieMotionHumanCarry.How = p.kind;
  const loaded: AutoMovieHumanSide = AutoMovieMotionHumanDominance.hand(
    context,
    p.hand,
  );
  // A tenth of the body's mass when the author names none, the contract's
  // default (`IAutoMovieMotionHumanCarry.IParams.load`).
  const admitted: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(
    "load",
    p.load ?? 0.1,
    { kind: "range", minimum: 0, maximum: 0.25, unit: "of the body's mass" },
  );
  if (!admitted.success) return admitted;
  const load: number = admitted.value;

  // The walk: to the point, facing along the way, slowed by a held load.
  const manner: IAutoMovieMotionManner = {
    ...p.manner,
    pace:
      (p.manner?.pace ?? 1) * (how === "push" ? 1 : loadedWalkPace(load)),
  };
  const route: IAutoMovieMotionHumanBase.IRoute = {
    target: {
      type: "world",
      transform: {
        position: p.to,
        rotation: IDENTITY,
      },
    },
    // The walker arrives facing along its way.
    arrivalFacing: "path",
    ...(p.pace === undefined ? {} : { pace: p.pace }),
    manner,
  };
  const measured: ReturnType<typeof AutoMovieMotionHumanBase.route> = AutoMovieMotionHumanBase.route(context, route);
  if (measured.value === null) return noHumanMotionValue(measured);
  const routed: IAutoMovieMotionHumanBase.IRouted = measured.value;
  // The hold grows in over the ramp, never past half the walk's steps.
  const ramped: IAutoMovieMotionHumanDefault.INumbered =
    AutoMovieMotionHumanDefaults.number(context, { key: "carry.ramp" });
  const ramp: number = Math.min(ramped.value, routed.lastFootfall / 2);
  const clock: IAutoMovieResult<IAutoMovieMotionHumanPhases<CarryInstant>, IAutoMovieMotionError, null> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "lift", length: ramp, fixed: true, event: false },
        { name: "held", length: routed.duration - ramp, fixed: true },
      ],
    });
  if (!clock.success) return { ...clock, errors: [...(measured.success ? [] : measured.errors), ...clock.errors], warnings: [...(measured.warnings ?? []), ...(clock.warnings ?? [])] };
  const phases: IAutoMovieMotionHumanPhases<CarryInstant> = clock.value;

  const travelled: ReturnType<typeof AutoMovieMotionHumanBase.travel> = AutoMovieMotionHumanBase.travel(context, {
    ...route, phases, start: "start", end: "end",
  });
  const warnings: readonly IAutoMovieMotionError[] = [...(measured.warnings ?? []), ...(clock.warnings ?? []), ...(travelled.warnings ?? [])];
  const metadata = warnings.length === 0 ? {} : { warnings };
  const support = measured.success
    ? { ...travelled, ...metadata }
    : { ...measured, value: travelled.value,
        errors: [...measured.errors, ...(travelled.success ? [] : travelled.errors)],
        ...metadata,
      };
  return prepareHumanSupportedAction(context, phases, support, (base) => {
  // The holds, each in the body's root frame.
  const placed: ICarryPlaces = carryPlaces(context, how, loaded);
  const holds: readonly ICarryHold[] = placed.holds;
  const arms: IAutoMovieMotionHumanReach.IArm<CarryInstant>[] = holds.map(
    (hold: ICarryHold): IAutoMovieMotionHumanReach.IArm<CarryInstant> => ({
      phases,
      side: hold.side,
      start: "start",
      stages: [
        {
          type: "goal",
          start: "held",
          goal: {
            effector: { type: "hand", side: hold.side, surface: hold.surface },
            target: hold.target,
            ...(hold.margin === undefined ? {} : { margin: hold.margin }),
            ...(hold.tolerance === undefined
              ? {}
              : { tolerance: hold.tolerance }),
          },
        },
      ],
      recourse: [],
      ...(hold.shape === undefined ? {} : { shape: hold.shape }),
    }),
  );
  const walking: IAutoMovieMotionHumanActionContext =
    AutoMovieMotionHumanAuthoring.over(context, [base]);

  // The lean into the load: its weight from the hands, or a cart's rolling
  // resistance against the push at the handle.
  const rolling: IAutoMovieMotionHumanDefault.INumbered | undefined =
    how === "push"
      ? AutoMovieMotionHumanDefaults.number(context, { key: "carry.rolling" })
      : undefined;
  const force: IAutoMovieMotionHumanBalance.IForce =
    rolling !== undefined
      ? {
          type: "force",
          newtons: {
            x: 0,
            y: 0,
            z:
              -rolling.value *
              load *
              context.body.profile.mass *
              AutoMovieEngineGravity.STANDARD,
          },
          at: carryBetween(holds),
        }
      : {
          type: "weight",
          share: load,
          at: holds.map((hold: ICarryHold): IAutoMovieMotionFrameTarget => hold.target),
        };
  const leaned: ReturnType<typeof AutoMovieMotionHumanBalance.leanInto<CarryInstant>> =
    AutoMovieMotionHumanBalance.leanInto(walking, {
      phases,
      force,
      start: "start",
      end: "end",
      by: "trunk",
    });
  // The travelling base owns the footfalls. Keep the trunk tilt and leave
  // the stance command's ankle tracks to stationary bracing.
  const parts: IAutoMovieMotionHumanAuthoring.IPartOutcome[] = [];
  if (leaned.success) {
    const lean: IAutoMovieMotionHumanPreparedPart = {
      ...leaned.value,
      tracks: leaned.value.tracks.filter((track) => track.type !== "limb"),
    };
    const loadedBody: IAutoMovieMotionHumanActionContext =
      AutoMovieMotionHumanAuthoring.over(walking, [lean]);
    // Two loaded hands reach together (left first, as `carryPlaces` lists them).
    parts.push(
      arms.length === 2
        ? AutoMovieMotionHumanReach.both(loadedBody, {
            left: arms[0]!,
            right: arms[1]!,
          })
        : AutoMovieMotionHumanReach.arm(loadedBody, arms[0]!),
      { ...leaned, value: lean },
    );
  } else parts.push(leaned);

  // The head and an arm no load holds are the walk's to yield, as a walk's
  // own are: a one-hand or hip load leaves the other arm free.
  const free: readonly AutoMovieHumanSide[] =
    how === "oneHand" || how === "hip"
      ? [loaded === "left" ? "right" : "left"]
      : [];
  return AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base,
    interrupts: CARRY_INTERRUPTS,
    parts: [
      ...parts,
      prepareHumanPart({
        defaults: [
          ramped.use,
          ...placed.uses,
          ...(rolling === undefined ? [] : [rolling.use]),
        ],
      }),
    ],
    yields: [
      "head",
      ...free.flatMap(
        (side: AutoMovieHumanSide): AutoMovieMotionHumanChannelClaim[] => [
          `${side}Arm`,
          `${side}Hand`,
        ],
      ),
    ],
  });
  });
}
