import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieMotionClock,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanAthletics,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanFoot,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrimitive,
  IAutoMovieMotionHumanVariation,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanVariation } from "../../authoring/AutoMovieMotionHumanVariation";
import { humanPostureHeading } from "../body-kinematics/humanPostureHeading";
import { humanFrameForward } from "../floor-support/crawl/humanFrameForward";
import { prepareMotionClock } from "../floor-support/kneeling/prepareMotionClock";
import { prepareHumanFootRelax } from "../foot-support/prepareHumanFootRelax";
import { prepareHumanFootRelaxLoad } from "../foot-support/prepareHumanFootRelaxLoad";
import { prepareHumanFootSwing } from "../foot-support/prepareHumanFootSwing";
import { prepareBlendHumanJointBetween } from "../joint-interpolation/prepareBlendHumanJointBetween";
import { placeHumanLeg } from "../limb-chain-placement/placeHumanLeg";
import { prepareHumanLegArc } from "../limb-chain-placement/prepareHumanLegArc";
import { composeMotionHumanAction } from "../phase-clock/composeMotionHumanAction";
import { readMotionManner } from "../phase-clock/readMotionManner";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { humanBaseStill } from "../stance-preparation/humanBaseStill";
import type { IPlacedSprintStartBlocks } from "./IPlacedSprintStartBlocks";
import type { ISprintStartPlan } from "./ISprintStartPlan";
import type { ISprintStartPrimitives } from "./ISprintStartPrimitives";
import { SPRINT_START_CROUCH_SECONDS } from "./SPRINT_START_CROUCH_SECONDS";
import type { SprintStartFlexedBone } from "./SprintStartFlexedBone";
import { athleticsClock } from "./athleticsClock";
import { athleticsSetPrimitives } from "./athleticsSetPrimitives";
import { sprintStartBlocks } from "./sprintStartBlocks";
import { sprintStartSet } from "./sprintStartSet";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { noHumanMotionValue } from "../human-refusal-diagnostics/noHumanMotionValue";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * The sprint start's crouch into the set position and its hold until the gun :
 * the hands on the start line, the front foot and the rear foot on their
 * blocks.
 *
 * The set position is solved from measured block settings and one measured
 * angle: the anthropometry-driven setting of Cavedon et al. (2019, PLoS One
 * 14:e0213979, table 2) puts the front block 0.60 of the leg's length behind
 * the line and the rear block 0.45 of it behind the front, and the front knee
 * stands at 90 degrees (their 90, SD 8; Harland and Steele 1997's "about 90").
 * The hands lie on the line a shoulder width apart with the four support frames
 * fixed by the measured body. One whole-body fit (`sprintStartSet`) keeps those
 * supports, the front knee at 90, rear knee within 117 +/- 11 and front hip
 * within 43 +/- 6 degrees, and the centre of mass behind the line measured for
 * the body's sex; a body with no sex is refused.
 * Arm extension is free, rather than a fixed fraction consuming a degree of
 * freedom the measured posture needs. Hip height and the trunk's inclination
 * are results of that shared constrained fit.
 *
 * The crouch takes the runner's own seconds, a novice's longer and less
 * regular than an elite's (`SPRINT_START_CROUCH_SECONDS`): the front foot steps back to its block
 * over the first half, the rear foot over the second, while the hips travel and
 * the trunk pitches down. With an authored drive, the hands leave one
 * reaction after the gun (`AutoMovieMotionHumanVariation.reaction`, heard:
 * the runner's own, drawn by the take), the rear foot leaves next, and the front foot pushes to block exit. Slawinski
 * et al. (2010, PMID 19935105) separate these phases; this pass stages the hip
 * acceleration and rear-foot recovery while the front foot still bears. The
 * drive's shape shares are provisional. The first airborne stride belongs to
 * the subsequent act.
 *
 * The manner's tempo and hold time the crouch, the set and the drive; its
 * extent sizes the drive's excursions off the set (the hips' push, the
 * trunk's rise and the rear foot's recovery), which are free-space
 * amplitudes. The set itself, its contacts and its measured offsets, keeps
 * its place under any manner.
 *
 * With `on`, the feet sit on a placed starting block's `front` and `rear`
 * plates instead of the body-scaled setting, each ball at its plate's lower
 * edge, and bear on that prop; the plate on the runner's left or right decides
 * the front foot. The front knee then keeps within its measured spread (90 +/-
 * 8) and the centre of mass follows from the plates.
 *
 * Events: `onYourMarks`, `set`, `gun`, and when driving, `release`,
 * `rearBlockOff` and `blockExit`. The knee-down marks posture is a separate phase.
 *
 * The plan holds every channel but the arms. It returns the set's palms and
 * the clock, so `prepareSprintStart` keys each arm from them.
 */
export function planSprintStart(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanAthletics.IParams>,
): IAutoMovieResult<ISprintStartPlan, IAutoMovieMotionError, ISprintStartPlan | null> {
  const p: IAutoMovieMotionHumanAthletics.IParams = context.params;
  const body: IAutoMovieMotionHumanActionContext["body"] = context.body;
  const hold: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("hold", p.hold ?? 1.5, {
    kind: "range", minimum: 0, maximum: null, unit: "s",
  });
  if (!hold.success) return hold;
  if (p.drive !== undefined) {
    const drive: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("drive", p.drive, {
      kind: "range", minimum: 0, maximum: null, open: "minimum", unit: "s",
    });
    if (!drive.success) return drive;
  }
  const manner: ReturnType<typeof readMotionManner> = readMotionManner(context, p.manner);
  if (!manner.success) return manner;
  const modifiers: typeof manner.value = manner.value;
  const placed: ReturnType<typeof sprintStartBlocks> | undefined =
    p.on === undefined ? undefined : sprintStartBlocks(context, p.on, p.front);
  if (placed?.success === false) return withContactWarnings(placed, manner);
  const blocks: IPlacedSprintStartBlocks | undefined = placed?.value;
  const front: AutoMovieHumanSide = blocks?.front ?? p.front ?? "left";
  const rear: AutoMovieHumanSide = front === "left" ? "right" : "left";
  const entry: IAutoMovieMotionHumanPosture = context.entry.posture;
  // The centre of mass behind the line is measured by sex, and no quantity of
  // the mass model gives the stratum: the body carries it.
  if (body.sex === undefined)
    return withContactWarnings(refuseHumanMotion({
      kind: "participant",
      axis: "sex",
      value: "absent",
      reason:
        "the set's centre of mass behind the line is measured by sex, and this body carries none",
      fix: "create the body with the person's sex (`AutoMovieMotionHumanBody.create`'s `sex`)",
    }, context.offset), manner, placed);
  const fitted: ReturnType<typeof sprintStartSet> = sprintStartSet(
    context,
    entry,
    front,
    body.sex,
    blocks?.feet,
  );
  if (!fitted.success) return withContactWarnings(fitted, manner, placed);
  const target: typeof fitted.value = fitted.value;
  const crouch: IAutoMovieMotionHumanVariation.IQuantified =
    AutoMovieMotionHumanVariation.quantity(context, {
      range: SPRINT_START_CROUCH_SECONDS,
    });
  // The runner answers the gun it hears after its own reaction; a runner
  // holding the set does not answer it.
  const reaction: IAutoMovieMotionHumanVariation.IReacted | undefined =
    p.drive === undefined
      ? undefined
      : AutoMovieMotionHumanVariation.reaction(context, {
          sense: "heard",
          stimulus: "gun",
        });
  const timing: ReturnType<typeof athleticsClock> = athleticsClock(
    crouch.value,
    hold.value,
    p.drive,
    reaction?.delay ?? 0,
    modifiers,
    context.offset,
  );
  if (!timing.success) return withContactWarnings(timing, manner, placed, fitted);
  const clock: IAutoMovieMotionClock = timing.value;
  const end: number = clock.end;
  const release: number =
    p.drive === undefined ? end : clock.time("release");
  const rearOff: number =
    p.drive === undefined ? end : clock.time("rearBlockOff");
  const bears: (t: number) => number = prepareHumanFootRelaxLoad(rearOff);
  const drive: (t: number) => number =
    p.drive === undefined
      ? (): number => 0
      : (t: number): number =>
          Math.max(0, Math.min(1, (t - release) / (end - release)));
  const ready: number = clock.time("ready");
  const into: (t: number) => number = prepareMotionClock(
    clock,
    "start",
    "ready",
  ).progress;
  const hipsRest: IAutoMovieVector3 =
    body.rest[AutoMovieEngineBoneIndex.hips]!;
  const standingHips: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    entry.root,
    AutoMovieEngineQuaternion.rotateVector(
      humanPostureHeading(entry),
      hipsRest,
    ),
  );
  const hipsAt: ReturnType<typeof AutoMovieEngineVector3.prepareLerp> =
    AutoMovieEngineVector3.prepareLerp(standingHips, target.hips);
  const ahead: IAutoMovieVector3 = humanFrameForward(entry.yaw);
  // The drive's excursions off the set, the hips' push, the trunk's rise and
  // the rear foot's recovery, are free-space amplitudes, so the manner's
  // extent sizes them; the set keeps its contacts and measured offsets.
  const extent: number = modifiers.extent;
  const push: IAutoMovieVector3 = {
    ...AutoMovieEngineVector3.scale(ahead, 0.12 * body.measure.stature * extent),
    y: 0.04 * body.measure.stature * extent,
  };
  const pitchDelta: number = target.pitch - entry.pitch;
  // A trunk joint's flexion, carried from the entered posture to the set's
  // by a ratio.
  function prepareFlexed(
    bone: SprintStartFlexedBone,
  ): (
    joints: IAutoMovieMotionHumanPosture["joints"],
    ratio: number,
  ) => readonly [number, number, number] {
    const change: number =
      (target.joints[bone]?.[0] ?? 0) - (entry.joints[bone]?.[0] ?? 0);
    return (
      joints: IAutoMovieMotionHumanPosture["joints"],
      ratio: number,
    ): readonly [number, number, number] => {
      const was: readonly [number, number, number] = joints[bone] ?? [
        0, 0, 0,
      ];
      return [was[0] + change * ratio, was[1], was[2]];
    };
  }
  const flexed: ISprintStartPrimitives["flexed"] = {
    spine: prepareFlexed("spine"),
    chest: prepareFlexed("chest"),
  };
  const primitives: IAutoMovieMotionHumanPrimitive[] = athleticsSetPrimitives({
    clock,
    into,
    drive,
    pitchDelta,
    target,
    flexed,
    hipsAt,
    push,
    hipsRest,
    extent,
  });
  for (const [side, from, to] of [
    [front, "start", "half"],
    [rear, "half", "ready"],
  ] as const) {
    const stance: IAutoMovieMotionHumanFoot.IPlacement = {
      ankle: context.entry.feet[side].ankle,
      rotation: context.entry.feet[side].rotation,
    };
    const block: IAutoMovieMotionHumanFoot.IPlacement = target.feet[side];
    // The step back into the block leaves the floor before it travels and
    // sets down after it stops (`motionHumanFootSwing`): an arc
    // rising on the travel's own share slid the toes along the track.
    const trajectory: ReturnType<typeof prepareHumanFootSwing> =
      prepareHumanFootSwing(
        body,
        side,
        stance,
        block,
        0.05 * body.measure.stature,
      );
    const relax: ReturnType<typeof prepareHumanFootRelax> =
      prepareHumanFootRelax(body, side);
    const recovery: ReturnType<typeof prepareHumanLegArc> | undefined =
      p.drive === undefined || side === front
        ? undefined
        : prepareHumanLegArc(
            block,
            {
              ankle: AutoMovieEngineVector3.add(block.ankle, {
                ...AutoMovieEngineVector3.scale(
                  ahead,
                  0.24 * body.measure.stature * extent,
                ),
                y: 0.11 * body.measure.stature * extent,
              }),
              rotation: stance.rotation,
            },
            0.04 * body.measure.stature,
          );
    const half: number = ready / 2;
    const a: number = from === "start" ? 0 : half;
    const b: number = to === "half" ? half : ready;
    function stepping(t: number): number {
      return Math.min(1, Math.max(0, (t - a) / (b - a)));
    }
    const leg: IAutoMovieMotionHumanPrimitive = placeHumanLeg({
      body,
      side,
      start: 0,
      end: clock.end,
      placement: (
        posture: IAutoMovieMotionHumanPosture,
        t: number,
      ): IAutoMovieMotionHumanFoot.IPlacement => {
        // The rear foot recovering off its block bears nothing, so it
        // keeps within the passive dorsal range.
        if (recovery !== undefined && t > rearOff)
          return relax(
            posture,
            recovery((t - rearOff) / (end - rearOff)),
            0,
            false,
          );
        const ratio: number = stepping(t);
        // A foot stepping back into its block bears nothing on the way,
        // so it too keeps within the passive dorsal range.
        if (ratio > 0 && ratio < 1)
          return relax(posture, trajectory(ratio), 0, false);
        // A rear foot that leaves its block sheds the weight before it
        // lifts, its heel rising about the toes' joint, so it leaves
        // within the passive dorsal range.
        if (recovery !== undefined && t > b)
          return relax(posture, trajectory(ratio), bears(t));
        return trajectory(ratio);
      },
      planted: (t: number): boolean => {
        if (recovery !== undefined && t > rearOff) return false;
        const ratio: number = stepping(t);
        return ratio <= 0 || ratio >= 1;
      },
    });
    const toes: AutoMovieHumanoidBone = `${side}Toes`;
    const articulated: ReturnType<
      ReturnType<typeof prepareBlendHumanJointBetween>
    > = prepareBlendHumanJointBetween(body, toes)(
      entry.joints[toes] ?? [0, 0, 0],
      target.joints[toes] ?? [0, 0, 0],
    );
    primitives.push({
      ...leg,
      reads: ["root", `${side}Leg`],
      write: (
        posture: IAutoMovieMotionHumanPosture,
        t: number,
      ): IAutoMovieMotionHumanPosture => {
        // The block fit placed both the rigid foot and the toe hinge.
        // Preserve that hinge as the foot lands and through its hold.
        const moved: IAutoMovieMotionHumanPosture = leg.write(posture, t);
        return {
          ...moved,
          joints: {
            ...moved.joints,
            [toes]: articulated(
              into(t) *
                (recovery === undefined
                  ? 1
                  : 1 - Math.max(0, 2 * drive(t) - 1)),
            ),
          },
        };
      },
    });
  }
  // Feet on a placed block bear on that prop, so its frame carries them.
  const footSupport: IAutoMovieMotionHumanContactWindow["support"] =
    p.on === undefined ? { kind: "ground" } : { kind: "prop", subject: p.on };
  const composed: ReturnType<typeof composeMotionHumanAction> = composeMotionHumanAction({
    base: humanBaseStill(clock.end, entry, [
      {
        part: "leftFoot",
        kind: "plant",
        start: clock.time("ready") / clock.end,
        end: p.drive !== undefined && rear === "left" ? rearOff / end : 1,
        support: footSupport,
      },
      {
        part: "rightFoot",
        kind: "plant",
        start: clock.time("ready") / clock.end,
        end: p.drive !== undefined && rear === "right" ? rearOff / end : 1,
        support: footSupport,
      },
      {
        part: "leftHand",
        kind: "plant",
        start: clock.time("ready") / clock.end,
        end: p.drive === undefined ? 1 : release / end,
        support: { kind: "ground" },
      },
      {
        part: "rightHand",
        kind: "plant",
        start: clock.time("ready") / clock.end,
        end: p.drive === undefined ? 1 : release / end,
        support: { kind: "ground" },
      },
    ]),
    clock,
    primitives,
    contact: "set",
  });
  const action: typeof composed.value = composed.value;
  if (action === null) return withContactWarnings(noHumanMotionValue(composed), manner, placed, fitted, timing);
  const value: ISprintStartPlan = {
    plan: {
      ...action,
      variations: [
        ...(action.variations ?? []),
        crouch.use,
        ...(reaction?.uses ?? []),
      ],
    },
    clock,
    palms: target.palms,
    drives: p.drive !== undefined,
  };
  return withContactWarnings({ ...composed, value }, manner, placed, fitted, timing);
}
