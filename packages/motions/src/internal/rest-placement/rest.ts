import type { IAutoMovieMotionError } from "@automovie/interface";
import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBend,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanEffectorGoal,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanReach,
  IAutoMovieMotionHumanRest,
  IAutoMovieMotionHumanVariation,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanBend } from "../../authoring/AutoMovieMotionHumanBend";
import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { AutoMovieMotionHumanHand } from "../../authoring/AutoMovieMotionHumanHand";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanReach } from "../../authoring/AutoMovieMotionHumanReach";
import { HumanHandShape } from "../hand-kinematics/presets/HumanHandShape";
import { prepareOffset } from "../hand-placement/human-hand/prepareOffset";
import { reportHumanVariations } from "../seeded-variation/reportHumanVariations";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type { IMove } from "./IMove";
import { INTERRUPTS } from "./INTERRUPTS";
import type { Moved } from "./Moved";
import type { RestInstant } from "./RestInstant";
import { admit } from "./admit";
import { akimboDrop } from "./akimboDrop";
import { crossingPort } from "./crossingPort";
import { elbowOf } from "./elbowOf";
import { hangingPort } from "./hangingPort";
import { restGoal } from "./restGoal";
import { shapeOf } from "./shapeOf";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";

/*
 * Standing with the hands at rest places: in the front pockets, on the hips,
 * arms crossed, clasped in front or behind, behind the head, the chin on a
 * fist, or a palm under the other elbow; each hand moved there and held.
 *
 * Every place is an effector goal on the performer's own body (`restGoal`), so
 * the place rides the body: breathing and sway carry the hands with it, and
 * the reaching command keeps each laid hand on the skin rather than in it. The
 * hands travel together, timed by the farther hand's free-space travel, since
 * two hands sent at once to targets of unequal distance arrive together
 * (Kelso, Southard and Goodman 1979, Science 203:1029), then hold for
 * `hold` seconds. Two moving hands are fitted together (`Reach.both`), which
 * orders goals that lie on the other arm or hand; one moving hand reaches alone
 * (`Reach.arm`). Each akimbo hand turns its fingers down from the crest by
 * the performer's own draw (`akimboDrop`). Crossed arms, each palm on the
 * other arm, are set together before either moves (`Bend.crossed`), so
 * neither place waits on the other arm. Each hand lifts beside its own elbow before it folds inward,
 * with the right wrist taking a forward route past the left hand's fingers.
 * Hands clasped behind the back first hang beside their thighs
 * (`hangingPort`): from in front of the body the hand turns too far to keep
 * one elbow path, and the straight hanging arm is where its elbow may change
 * path. The back of each such hand lies flat on the lower back or in the other
 * palm, free to spin there (a `slab` freedom), the fingers across preferred.
 * The left palm approaches along its finger line while the right palm
 * approaches diagonally from in front and on its own side. The two lines
 * keep the right forearm forward as the left elbow folds under it.
 * The digits open on the reach, close around the arm under them and hold.
 * Each closure fits at `wrapped` over the prepared base and reaches
 * (`AutoMovieMotionHumanHand.close`). A hand at `side` stays there. Over a
 * carrier the rest is an overlay on the carried body.
 *
 * Events: `reach` at the start, `placed` once both hands arrive; crossed arms
 * add `lifted` at the turn inward, then `wrapped` and `gripClosed` once
 * the digits have closed round the arms; hands clasped behind the back add
 * `lowered` as they hang beside the thighs.
 */

/**
 * A rest's act: the hands' reach to their places and the hold, over a stand or
 * over the carried body.
 * Parameter context: The authored places and hold.
 * Returns: The prepared act.
 * When a paired place names one hand only, `elbowSupport` lacks the other
 * hand at `chinRest`, or the hold is not positive.
 */
export function rest(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanRest.IParams>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const left: IAutoMovieMotionHumanRest.Place =
    context.params.left ?? "side";
  const right: IAutoMovieMotionHumanRest.Place =
    context.params.right ?? "side";
  const admitted: ReturnType<typeof admit> = admit(left, right);
  if (!admitted.success) return admitted;
  const held: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("hold", context.params.hold ?? 2, {
    kind: "range", minimum: 0, maximum: null, unit: "s", open: "minimum",
  });
  if (!held.success) return held;
  const hold: number = held.value;
  // Crossed arms are set together, before either moves, and once for both.
  const crossed:
    | Readonly<Record<AutoMovieHumanSide, IAutoMovieMotionHumanBend.ICrossedArm>>
    | undefined =
    left === "crossed" ? AutoMovieMotionHumanBend.crossed(context) : undefined;
  // Each akimbo hand draws its own turn on the hip.
  const leftDrop: IAutoMovieMotionHumanVariation.IQuantified | undefined =
    left === "hip" ? akimboDrop(context, "left") : undefined;
  const rightDrop: IAutoMovieMotionHumanVariation.IQuantified | undefined =
    right === "hip" ? akimboDrop(context, "right") : undefined;
  const leftGoal: IAutoMovieMotionHumanEffectorGoal | undefined = restGoal(
    "left",
    left,
    right,
    leftDrop?.value ?? 0,
    crossed,
  );
  const rightGoal: IAutoMovieMotionHumanEffectorGoal | undefined = restGoal(
    "right",
    right,
    left,
    rightDrop?.value ?? 0,
    crossed,
  );
  const drops: IAutoMovieMotionHumanVariation.IUse[] = [leftDrop, rightDrop]
    .filter(
      (
        q: IAutoMovieMotionHumanVariation.IQuantified | undefined,
      ): q is IAutoMovieMotionHumanVariation.IQuantified => q !== undefined,
    )
    .map(
      (
        q: IAutoMovieMotionHumanVariation.IQuantified,
      ): IAutoMovieMotionHumanVariation.IUse => q.use,
    );
  const moving: readonly IMove[] = [
    ...(leftGoal === undefined
      ? []
      : [{ side: "left" as const, place: left as Moved, goal: leftGoal }]),
    ...(rightGoal === undefined
      ? []
      : [{ side: "right" as const, place: right as Moved, goal: rightGoal }]),
  ];
  // Each hand's pass before its place, and the instant it passes there:
  // crossed arms lift beside their elbows, and hands clasped behind the back
  // hang beside their thighs.
  const ports:
    | Readonly<Record<AutoMovieHumanSide, IAutoMovieMotionHumanEffectorGoal>>
    | undefined =
    crossed !== undefined
      ? {
          left: crossingPort(context, "left", crossed.left.elbow),
          right: crossingPort(context, "right", crossed.right.elbow),
        }
      : left === "claspedBehind"
        ? { left: hangingPort("left"), right: hangingPort("right") }
        : undefined;
  const passed: "lifted" | "lowered" =
    crossed === undefined ? "lowered" : "lifted";
  // The farther hand's travel times each shared movement. The fold begins
  // from the prepared lift, with its distance measured between the two marks.
  const warnings: IAutoMovieMotionError[] = [];
  let reach: number = 0;
  let fold: number = 0;
  for (const { side, goal } of moving) {
    const port: IAutoMovieMotionHumanEffectorGoal | undefined = ports?.[side];
    const first: IAutoMovieMotionHumanEffectorGoal = port ?? goal;
    const result: ReturnType<ReturnType<typeof AutoMovieMotionHumanReach.prepareMeasureFrame>> =
      AutoMovieMotionHumanReach.prepareMeasureFrame(context, {
        limb: `${side}Arm`,
        side,
        target: first.target,
        effector: first.effector,
      })(0);
    if (!result.success) return withContactWarnings(result, admitted, held, { warnings });
    warnings.push(...(result.warnings ?? []));
    const measured: IAutoMovieMotionHumanReach.IMeasuredFrame = result.value;
    reach = Math.max(reach, measured.measured.travel);
    if (port !== undefined) {
      const placement: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> =
        AutoMovieMotionHumanFrame.prepareAt(context, { target: goal.target })(
          0,
        );
      if (!placement.success) return withContactWarnings(placement, admitted, held, { warnings });
      warnings.push(...(placement.warnings ?? []));
      const placed: IAutoMovieRigidTransform = placement.value;
      fold = Math.max(
        fold,
        AutoMovieEngineVector3.distance(measured.frame.position, placed.position),
      );
    }
  }
  // Crossed hands land on the arms at `placed` and wrap them as the hold
  // begins: their digits close only once the palm lies on the arm, as a grasp
  // closes after the hand's approach (Miller and Allen 2004), never on the way
  // past the thigh. The closure takes the defaults key `grip.closure`, or half
  // a shorter hold, so the hands still hold `hold` seconds from `placed`.
  const wrap: number =
    crossed === undefined
      ? 0
      : Math.min(
          AutoMovieMotionHumanDefaults.number(context, { key: "grip.closure" })
            .value,
          hold / 2,
        );
  const timed: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<
    Exclude<RestInstant, "start" | "end">
  >> = AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "reach", length: { type: "transport", reach } },
        ...(ports === undefined
          ? []
          : [
              {
                name: passed,
                length: { type: "transport" as const, reach: fold },
              },
            ]),
        ...(crossed === undefined
          ? [{ name: "placed" as const, length: hold, still: true }]
          : [
              { name: "placed" as const, length: wrap, still: true },
              { name: "wrapped" as const, length: hold - wrap, still: true },
            ]),
      ],
    });
  if (!timed.success) return withContactWarnings(timed, admitted, held, { warnings });
  const phases: IAutoMovieMotionHumanPhases<RestInstant> = timed.value;
  function armOf({
    side,
    place,
    goal,
  }: IMove): IAutoMovieMotionHumanReach.IArm<RestInstant> {
    const port: IAutoMovieMotionHumanEffectorGoal | undefined = ports?.[side];
    const landing: IAutoMovieMotionHumanEffectorGoal =
      place === "crossed"
        ? {
            ...goal,
            // Both marks set the wrists back toward their own sides.
            // The right wrist also clears the left forearm in depth.
            approach:
              side === "right"
                ? { x: 0, y: -Math.SQRT1_2, z: Math.SQRT1_2 }
                : { x: 0, y: 0, z: 1 },
            setback:
              context.body.measure.forearmRadius +
              context.body.measure.handBreadth / (side === "right" ? 1 : 2),
          }
        : place === "claspedBehind"
          ? {
              ...goal,
              // The back of the hand lies flat on the lower back or in the
              // other palm, free to spin there: the fit starts from the
              // fingers across and turns them only as far as the arm needs.
              freedom: {
                type: "slab",
                normal: AutoMovieEngineVector3.normalize(
                  prepareOffset(context.body, side, "handBack")().normal,
                ),
              },
            }
          : goal;
    const arm: IAutoMovieMotionHumanReach.IArm<RestInstant> = {
      phases,
      side,
      stages: [
        ...(port === undefined
          ? []
          : [{ type: "goal" as const, goal: port, start: passed }]),
        {
          type: "goal",
          goal: landing,
          start: "placed",
          end: "end",
        },
      ],
    };
    if (place !== "crossed") {
      arm.shape = shapeOf(place);
      arm.elbow = { type: "preset", preset: elbowOf(place) };
    }
    // Crossed arms lay the right forearm over the left: that touch, from
    // either forearm, is the pose. The upper forearm's elbow bends a little
    // farther forward to leave room for the displayed profiles at the hold.
    else {
      const elbow: IAutoMovieMotionHumanBend.ICrossedArm["elbow"] =
        crossed![side].elbow;
      arm.elbow = {
        type: "pole",
        target:
          side === "left"
            ? elbow
            : {
                type: "offset",
                of: elbow,
                transform: {
                  position: {
                    x: 0,
                    y: 0,
                    z: context.body.measure.forearmRadius / 3,
                  },
                  rotation: { x: 0, y: 0, z: 0, w: 1 },
                },
              },
      };
      arm.rests = [
        {
          part: "lowerArm",
          on: side === "right" ? "leftLowerArm" : "rightLowerArm",
        },
      ];
    }
    return arm;
  }
  const arms: readonly IAutoMovieMotionHumanReach.IArm<RestInstant>[] =
    moving.map(armOf);
  const reaching: readonly (
    ReturnType<typeof AutoMovieMotionHumanReach.arm<RestInstant>>
    | ReturnType<typeof AutoMovieMotionHumanReach.both<RestInstant>>
  )[] =
    arms.length === 2
      ? [
          AutoMovieMotionHumanReach.both(context, {
            left: arms[0]!,
            right: arms[1]!,
          }),
        ]
      : arms.map((arm: IAutoMovieMotionHumanReach.IArm<RestInstant>): ReturnType<
        typeof AutoMovieMotionHumanReach.arm<RestInstant>
      > => AutoMovieMotionHumanReach.arm(context, arm));
  const standing: ReturnType<typeof AutoMovieMotionHumanBase.stand> =
    context.carrier === undefined
      ? AutoMovieMotionHumanBase.stand(context, { phases })
      : { success: true, value: AutoMovieMotionHumanBase.entered(context, { phases }) };
  if (!standing.success) return withContactWarnings(standing, admitted, held, { warnings }, timed);
  const base: IAutoMovieMotionHumanPreparedPart = standing.value;
  // Fit both closures against the same base and reaching parts the take plays.
  // The upper arms have folded by `wrapped`, where the hand and the contacted
  // arm must be read together to preserve their relative placement.
  const reached: IAutoMovieMotionHumanPreparedPart[] = [];
  for (const part of reaching) {
    if (!part.success)
      return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases, base, decisive: "placed", parts: reaching, interrupts: INTERRUPTS, overlay: true,
      }), admitted, held, { warnings }, timed, standing);
    reached.push(part.value);
  }
  const closing: IAutoMovieMotionHumanActionContext =
    crossed === undefined
      ? context
      : AutoMovieMotionHumanAuthoring.over(context, [base, ...reached]);
  // A crossed hand lies round the other upper arm: it opens on the way
  // (`open`, a reaching hand's aperture, Jeannerod 1984) and its digits then
  // close on the body until each touches (`AutoMovieMotionHumanHand.close`,
  // the auto-grasp stopping rule of Miller and Allen 2004), as a hand resting
  // on a round limb wraps it. A hand that arrived unopened kept its thumb
  // 12 mm inside the arm. Both close over the same window, so the act
  // publishes one `gripClosed`, as `AutoMovieMotionHumanGrip.together` does
  // for two hands on one handle.
  const wrapping: ReturnType<typeof AutoMovieMotionHumanHand.close>[] =
    crossed === undefined
      ? []
      : moving.map(
          ({ side }: IMove): ReturnType<typeof AutoMovieMotionHumanHand.close> => {
            const peak: IAutoMovieMotionHumanDefault.INumbered | undefined =
              side === "left"
                ? AutoMovieMotionHumanDefaults.number(closing, {
                    key: "grip.preshapePeak",
                  })
                : undefined;
            const part: ReturnType<typeof AutoMovieMotionHumanHand.close<RestInstant>> = AutoMovieMotionHumanHand.close(
                closing,
                {
                  phases,
                  side,
                  target: {
                    type: "site",
                    site: side === "left" ? "upperArmRight" : "upperArmLeft",
                  },
                  open: peak === undefined ? { start: "start" } : undefined,
                  start: "wrapped",
                },
                peak === undefined
                  ? undefined
                  : {
                      start: phases.time("start"),
                      peakRatio: peak.value,
                      joints: {
                        ...HumanHandShape("left", "flat"),
                        // Clinical adduction turns the little finger toward
                        // the ring finger as the right forearm passes. On
                        // f-small, 12 degrees carries the next joint about
                        // 7 mm away from the straight finger's line.
                        leftLittleProximal: [0, -12, 0],
                      },
                    },
              );
            if (!part.success) return part;
            return {
              ...part,
              value: peak === undefined
                ? { ...part.value, events: [] }
                : { ...part.value, defaults: [...part.value.defaults, peak.use] },
            };
          },
        );
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base,
    decisive: "placed",
    parts: [
      ...reaching,
      ...wrapping,
      ...(drops.length === 0 ? [] : [reportHumanVariations(drops)]),
    ],
    interrupts: INTERRUPTS,
    overlay: true,
  }), admitted, held, { warnings }, timed, standing);
}
