import {
  AutoMovieEngineRomTolerance,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionClock,
  IAutoMovieMotionClockInstant,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanFoot,
  IAutoMovieMotionHumanLean,
  IAutoMovieMotionHumanMartialArt,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrimitive,
  IAutoMovieMotionHumanVariation,
  IAutoMovieMotionManner,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanDominance } from "../../../authoring/AutoMovieMotionHumanDominance";
import { HUMAN_ARM_TRAJECTORY_STEP } from "../../arm-trajectory/HUMAN_ARM_TRAJECTORY_STEP";
import { oppositeHumanSide } from "../../body-kinematics/oppositeHumanSide";
import { prepareHumanFrame } from "../../floor-support/crawl/prepareHumanFrame";
import { humanFootPitch } from "../../foot-support/humanFootPitch";
import { placeHumanLeg } from "../../limb-chain-placement/placeHumanLeg";
import { prepareHumanLegArc } from "../../limb-chain-placement/prepareHumanLegArc";
import { prepareRangeSteppingFoot } from "../../locomotion/prepareRangeSteppingFoot";
import { prepareRangeSteppingFootPitch } from "../../locomotion/prepareRangeSteppingFootPitch";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { composeMotionHumanAction } from "../../phase-clock/composeMotionHumanAction";
import { motionClock } from "../../phase-clock/motionClock";
import { readMotionManner } from "../../phase-clock/readMotionManner";
import { motionMannerTime } from "../../phase-clock/motionMannerTime";
import { prepareLiveHumanLegGoal } from "../../pool-transitions/prepareLiveHumanLegGoal";
import { prepareHumanSampledTrajectory } from "../../posture-curves/sampling/prepareHumanSampledTrajectory";
import { motionClockPhrase } from "../../staged-motion/partner-sequences/motionClockPhrase";
import { humanBaseStill } from "../../stance-preparation/humanBaseStill";
import { handEffectorFrame } from "../../striking-body/handEffectorFrame";
import { HUMAN_TARGET_GRID_DISTANCES } from "../../target-grid/HUMAN_TARGET_GRID_DISTANCES";
import { HUMAN_TARGET_GRID_LATERALS } from "../../target-grid/HUMAN_TARGET_GRID_LATERALS";
import { prepareHumanTargetGridHeight } from "../../target-grid/prepareHumanTargetGridHeight";
import { humanTrunkPoseSway } from "../../trunk-pose/humanTrunkPoseSway";
import type { IMartialArtArmKey } from "../IMartialArtArmKey";
import type { IMartialArtPlan } from "../IMartialArtPlan";
import { MartialArtStancePhrase } from "../MartialArtStancePhrase";
import { prepareMartialArtShoulderFrame } from "../prepareMartialArtShoulderFrame";
import { readMartialArtQuantity } from "../readMartialArtQuantity";
import { TAI_CHI_READY_REACH } from "./TAI_CHI_READY_REACH";
import { admitHumanNumericRange } from "../../human-refusal-diagnostics/admitHumanNumericRange";
import { createHumanRangeRefusal } from "../../human-refusal-diagnostics/createHumanRangeRefusal";
import { humanValidationFailure } from "../../human-refusal-diagnostics/humanValidationFailure";
import type { IHumanMotionAbortProps } from "../../human-refusal-diagnostics/IHumanMotionAbortProps";

/**
 * Plan a martial-art form's support and trunk, and the places its arms reach
 * over them: the choku-zuki's chambers and aims at its beats, the tai chi
 * push's ready and pushed palms, a stance phrase's guard or arm path. The arms
 * are the template's keyed reaches (`AutoMovieMotionHumanReach.arm`), each
 * place read in its shoulder's frame where the plan stands it at the key.
 *
 * @param context The action's context.
 * @returns The plan and the arms' places.
 */
export function plan(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanMartialArt.IParams>,
): IAutoMovieResult<IMartialArtPlan, IAutoMovieMotionError, IMartialArtPlan | null> {
  const p: IAutoMovieMotionHumanMartialArt.IParams = context.params;
  const body: IAutoMovieMotionHumanActionContext["body"] = context.body;
  const m: IAutoMovieMotionHumanActionContext["body"]["measure"] =
    body.measure;
  const requested: number = p.count ?? 4;
  const count: number = Math.round(requested);
  if (!(count >= 1))
    return humanValidationFailure(context, [
      createHumanRangeRefusal("count", requested, {
        kind: "range",
        minimum: 1,
        maximum: null,
        unit: "",
        whole: true,
      }, (finding: IHumanMotionAbortProps): IHumanMotionAbortProps => finding),
    ]);
  const hold: number = p.hold ?? 1;
  const duration: ReturnType<typeof admitHumanNumericRange> =
    admitHumanNumericRange("hold", hold, {
      kind: "range",
      minimum: 0,
      maximum: null,
      unit: "s",
    });
  if (!duration.success) return humanValidationFailure(context, duration.errors);
  const manner: ReturnType<typeof readMotionManner> = readMotionManner(context, p.manner);
  if (!manner.success) return humanValidationFailure(context, manner.errors);
  if (
    p.kind === "karateStanceTransfer" ||
    p.kind === "taiChiTransfer" ||
    p.kind === "taekwondoStanceReset" ||
    p.kind === "muayThaiStanceReset" ||
    p.kind === "capoeiraGinga" ||
    p.kind === "sumoShiko" ||
    p.kind === "wingChunStance"
  )
    return MartialArtStancePhrase(
      context,
      p.kind,
      hold,
      manner.value,
    );

  const modifiers: IAutoMovieMotionManner.IModifiers = manner.value;

  const entry: IAutoMovieMotionHumanPosture = context.entry.posture;
  const axes: ReturnType<typeof prepareHumanFrame> = prepareHumanFrame({
    origin: { x: 0, y: 0, z: 0 },
    yaw: entry.yaw,
  });
  const forward: IAutoMovieVector3 = axes.direction({
    x: 0,
    y: 0,
    z: 1,
  });
  const leftward: IAutoMovieVector3 = axes.direction({
    x: 1,
    y: 0,
    z: 0,
  });
  const stance: Record<
    AutoMovieHumanSide,
    IAutoMovieMotionHumanFoot.IPlacement
  > = {
    left: {
      ankle: context.entry.feet.left.ankle,
      rotation: context.entry.feet.left.rotation,
    },
    right: {
      ankle: context.entry.feet.right.ankle,
      rotation: context.entry.feet.right.rotation,
    },
  };
  // This practitioner's timing and size of the form in this take, each draw
  // reported in the plan's `variations`.
  const uses: IAutoMovieMotionHumanVariation.IUse[] = [];
  const draw = (key: Parameters<typeof readMartialArtQuantity>[1]): number => {
    const quantity: IAutoMovieMotionHumanVariation.IQuantified =
      readMartialArtQuantity(context, key);
    uses.push(quantity.use);
    return quantity.value;
  };
  // Each quantity is drawn only in the kind that spends it, so the reported
  // `variations` name draws the motion actually used.
  const punch: number = p.kind === "chokuZuki" ? draw("punch") : 0.6;
  const push: number = p.kind === "taiChiPush" ? draw("taiChiPush") : 0.6;
  const step: number = p.kind === "taiChiPush" ? draw("taiChiStep") : 0.6;
  const middle: number =
    p.kind === "chokuZuki" ? count * 2 * punch + punch : hold;
  const phrase: ReturnType<typeof motionClockPhrase> = motionClockPhrase({
      prepare: step,
      attack: p.kind === "taiChiPush" ? push : middle,
      follow: p.kind === "taiChiPush" ? push : 0,
      retract: step,
    }, context.offset);
  if (!phrase.success) return phrase;
  const clock: IAutoMovieMotionClock = motionMannerTime(phrase.value, modifiers);
  const into: (t: number) => number = clock.envelope(
    ["start", "ready"],
    ["relax", "end"],
  );
  // The stance's instants: the step in, the hold and the return.
  const span: Record<"start" | "ready" | "relax" | "end", number> = {
    start: clock.time("start"),
    ready: clock.time("ready"),
    relax: clock.time("relax"),
    end: clock.time("end"),
  };
  function root(
    offset: (t: number) => IAutoMovieVector3,
  ): IAutoMovieMotionHumanPrimitive {
    return {
      channels: ["root"],
      start: 0,
      end: clock.end,
      write: (
        posture: IAutoMovieMotionHumanPosture,
        t: number,
      ): IAutoMovieMotionHumanPosture => ({
        ...posture,
        root: AutoMovieEngineVector3.add(posture.root, offset(t)),
      }),
    };
  }
  function prepareLead(
    side: AutoMovieHumanSide,
    by: IAutoMovieVector3,
  ): (t: number) => IAutoMovieMotionHumanFoot.IPlacement {
    const out: IAutoMovieMotionHumanFoot.IPlacement = {
      ankle: AutoMovieEngineVector3.add(stance[side].ankle, by),
      rotation: stance[side].rotation,
    };
    const clearance: number = 0.03 * m.stature;
    const move: ReturnType<typeof prepareHumanLegArc> = prepareHumanLegArc(
      stance[side],
      out,
      clearance,
    );
    return (t: number): IAutoMovieMotionHumanFoot.IPlacement => move(into(t));
  }
  function bearing(t: number): boolean {
    const ratio: number = into(t);
    return ratio <= 0 || ratio >= 1;
  }
  function stepped(
    side: AutoMovieHumanSide,
    lead: (t: number) => IAutoMovieMotionHumanFoot.IPlacement,
  ): IAutoMovieMotionHumanPrimitive {
    return placeHumanLeg({
      body,
      side,
      start: 0,
      end: clock.end,
      placement: (
        _: IAutoMovieMotionHumanPosture,
        t: number,
      ): IAutoMovieMotionHumanFoot.IPlacement => lead(t),
      planted: bearing,
    });
  }
  const primitives: IAutoMovieMotionHumanPrimitive[] = [];
  // The front stance leads with `lead`, the foot opposite the dominant hand
  // when absent; every other form steps the left foot.
  const stepping: AutoMovieHumanSide =
    p.kind === "frontStance"
      ? (p.lead ??
        AutoMovieMotionHumanDominance.other(
          AutoMovieMotionHumanDominance.hand(context),
        ))
      : "left";
  const standing: AutoMovieHumanSide = oppositeHumanSide(stepping);
  // The standing foot stands throughout; the stepping foot steps over the
  // way into the stance and back over the way out of it, and bears where
  // `bearing` holds it down: at the start before it lifts, between `ready`
  // and `relax`, and from its return to the end, so the next act enters on
  // both feet.
  const steppingPlant: Omit<IAutoMovieMotionHumanContactWindow, "start" | "end"> = {
    part: `${stepping}Foot`,
    kind: "plant",
    support: { kind: "ground" },
  };
  const contacts: IAutoMovieMotionHumanContactWindow[] = [
    {
      part: `${standing}Foot`,
      kind: "plant",
      start: 0,
      end: 1,
      support: { kind: "ground" },
    },
    { ...steppingPlant, start: 0, end: 0 },
    {
      ...steppingPlant,
      start: clock.time("ready") / clock.end,
      end: clock.time("relax") / clock.end,
    },
    { ...steppingPlant, start: 1, end: 1 },
  ];

  if (p.kind === "horseStance" || p.kind === "chokuZuki") {
    const apart: number = AutoMovieEngineVector3.dot(
      AutoMovieEngineVector3.subtract(stance.left.ankle, stance.right.ankle),
      leftward,
    );
    const out: number = Math.max(
      0,
      2 *
        draw("horseWidth") *
        m.shoulderHalfWidth *
        modifiers.extent -
        apart,
    );
    const sink: number = draw("horseSink") * m.thigh * modifiers.extent;
    primitives.push(
      stepped(
        "left",
        prepareLead("left", AutoMovieEngineVector3.scale(leftward, out)),
      ),
      root((t: number): IAutoMovieVector3 =>
        AutoMovieEngineVector3.add(
          AutoMovieEngineVector3.scale(leftward, (out / 2) * into(t)),
          {
            x: 0,
            y: -sink * into(t),
            z: 0,
          },
        ),
      ),
    );
  }
  if (p.kind === "taiChiPush" || p.kind === "frontStance") {
    const stride: number =
      draw(p.kind === "taiChiPush" ? "taiChiStride" : "frontStride") *
      m.stature *
      modifiers.extent;
    // The hips' share of the step ahead: the tai chi push stands them
    // halfway and shifts them a tenth more over the push; the front stance
    // stands them its drawn share forward.
    const shift: (t: number) => number = clock.envelope(
      ["strokeStart", "stroke"],
      ["stroke", "strokeEnd"],
    );
    const weight: number = p.kind === "frontStance" ? draw("frontWeight") : 0.5;
    const hips = (t: number): number =>
      p.kind === "taiChiPush"
        ? weight * into(t) + 0.1 * shift(t)
        : weight * into(t);
    const arc: (t: number) => IAutoMovieMotionHumanFoot.IPlacement =
      prepareLead(stepping, AutoMovieEngineVector3.scale(forward, stride));
    const across: ReturnType<typeof AutoMovieEngineVector3.prepareLerp> =
      AutoMovieEngineVector3.prepareLerp(
        stance[stepping].ankle,
        arc(span.ready).ankle,
      );
    // Clear the floor before moving across it and arrive over the plant
    // before lowering. Each end takes the first or last quarter of the arc.
    const entryLift: number = (span.ready - span.start) / 4;
    const returnLift: number = (span.end - span.relax) / 4;
    const travelKeys: readonly IAutoMovieMotionClockInstant[] = [
      { name: "stepLifted", time: span.start + entryLift },
      { name: "stepAbovePlant", time: span.ready - entryLift },
      { name: "returnLifted", time: span.relax + returnLift },
      { name: "returnAbovePlant", time: span.end - returnLift },
    ];
    const travel: (t: number) => number = motionClock(clock.end, travelKeys).envelope(
      ["stepLifted", "stepAbovePlant"],
      ["returnLifted", "returnAbovePlant"],
    );
    const advance = (t: number): IAutoMovieMotionHumanFoot.IPlacement => {
      const raised: IAutoMovieMotionHumanFoot.IPlacement = arc(t);
      return {
        ...raised,
        ankle: { ...across(travel(t)), y: raised.ankle.y },
      };
    };
    const stepper: IAutoMovieMotionHumanPrimitive = stepped(stepping, advance);
    const flat: number = humanFootPitch(stance[stepping].rotation);
    const pitchOf: ReturnType<typeof prepareRangeSteppingFootPitch> =
      prepareRangeSteppingFootPitch(body, stepping);
    const range: ReturnType<typeof prepareRangeSteppingFoot> =
      prepareRangeSteppingFoot(body, stepping);
    const planted: ReturnType<ReturnType<typeof prepareLiveHumanLegGoal>> =
      prepareLiveHumanLegGoal(body, standing)(entry, stance[standing], true);
    const leadGoal: ReturnType<typeof prepareLiveHumanLegGoal> =
      prepareLiveHumanLegGoal(body, stepping);
    // The hips travel between the feet and sink until each bearing leg
    // reaches its foot: the bow stance's depth follows from the stride.
    primitives.push(
      humanTrunkPoseSway({
        body,
        start: 0,
        end: clock.end,
        angles: (): IAutoMovieMotionHumanLean.IAngles => ({
          pitch: 0,
          roll: 0,
        }),
        shift: (t: number): IAutoMovieVector3 => ({
          x: 0,
          y: 0,
          z: stride * hips(t),
        }),
        legs: (t: number) => {
          const led: ReturnType<typeof leadGoal> = leadGoal(
            entry,
            advance(t),
            bearing(t),
          );
          return stepping === "left"
            ? { leftLeg: led, rightLeg: planted }
            : { leftLeg: planted, rightLeg: led };
        },
      }),
      {
        ...stepper,
        prepare: (
          before: IAutoMovieMotionHumanPrimitive.Reader,
        ): IAutoMovieMotionHumanPrimitive => {
          // Fit the free ankle on the lowered pelvis at prepared keys.
          // At each plant the stepper writes the original foot placement.
          const pitch: (t: number) => number[] =
            prepareHumanSampledTrajectory({
              start: span.start,
              end: span.end,
              breaks: [span.ready, span.relax],
              marks: travelKeys.map(({ time }): number => time),
              sample: (t: number): number[] => [
                bearing(t) ? flat : pitchOf(stepper.write(before(t), t)),
              ],
              tolerance: {
                kind: "absolute",
                absolute: AutoMovieEngineRomTolerance,
              },
              step: HUMAN_ARM_TRAJECTORY_STEP,
            });
          return {
            ...stepper,
            write: (
              posture: IAutoMovieMotionHumanPosture,
              t: number,
            ): IAutoMovieMotionHumanPosture => {
              const placed: IAutoMovieMotionHumanPosture = stepper.write(
                posture,
                t,
              );
              return bearing(t)
                ? placed
                : range(placed, undefined, pitch(t)[0]!);
            },
          };
        },
      },
    );
  }
  const composition: ReturnType<typeof composeMotionHumanAction> =
    withContactWarnings(composeMotionHumanAction({
      base: humanBaseStill(clock.end, entry, contacts),
      clock,
      primitives,
    }), phrase);
  if (!composition.success)
    return {
      ...composition,
      value: composition.value === null ? null : { plan: { ...composition.value, variations: uses } },
    };
  const composed: IAutoMovieMotionHumanActionPlan = {
    ...composition.value,
    variations: uses,
  };
  const shoulder: ReturnType<typeof prepareMartialArtShoulderFrame> =
    prepareMartialArtShoulderFrame(body, composed);
  const ahead: IAutoMovieVector3 = { x: 0, y: 0, z: 1 };
  const up: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };
  // The chamber stands outside both the shoulder's line and the flank, the
  // chest's half breadth, by a forearm diameter, at waist height; the
  // chambered fist lies palm up along the forearm (hikite).
  const chamber: IAutoMovieVector3 = {
    x: Math.max(
      m.upperArmRadius + m.forearmRadius,
      m.chestBreadth / 2 + 2 * m.forearmRadius - m.shoulderHalfWidth,
    ),
    y: m.waistHeight - m.shoulderHeight,
    z:
      HUMAN_TARGET_GRID_DISTANCES.close * (m.upperArm + m.forearm) +
      m.forearmRadius / 2,
  };
  const chambered = (
    side: AutoMovieHumanSide,
    start: number,
    end: number | undefined,
  ): IMartialArtArmKey => {
    const { frame } = shoulder(side, start);
    return {
      start,
      ...(end === undefined ? {} : { end }),
      transform: handEffectorFrame(
        frame.point({
          ...chamber,
          x: side === "left" ? chamber.x : -chamber.x,
        }),
        up,
        frame.direction(ahead),
      ),
      extended: false,
    };
  };
  if (p.kind === "frontStance") {
    // Both fists stay chambered at the hips through the stance.
    const ready: number = clock.time("ready");
    const relax: number = clock.time("relax");
    return {
      ...composition,
      value: {
        plan: composed,
        arms: {
          keys: {
            left: [chambered("left", ready, relax)],
            right: [chambered("right", ready, relax)],
          },
          shape: "fist",
          elbow: "tucked",
        },
      },
    };
  }
  if (p.kind === "chokuZuki") {
    // The form's beats: from `ready` to `relax`, one punch's time each. Punch
    // i extends over beat 2 i, stays over the next and draws back to the
    // chamber over the one after, while the other hand's punch i + 1 extends;
    // the right hand punches first.
    const ready: number = clock.time("ready");
    const beat: number = (clock.time("relax") - ready) / (2 * count + 1);
    const at = (j: number): number => ready + j * beat;
    // The aim's place in the root's frame: the chest's height and an arm's
    // length ahead. The punching fist turns palm down there, the hand on the
    // arm's line.
    const aimAhead: IAutoMovieVector3 = {
      x: 0,
      y: prepareHumanTargetGridHeight(body)("chest") * m.stature,
      z: m.upperArm + m.forearm,
    };
    const aimed = (
      side: AutoMovieHumanSide,
      start: number,
      end: number,
    ): IMartialArtArmKey => {
      const { frame, posture } = shoulder(side, start);
      const aim: IAutoMovieVector3 = frame.point(aimAhead, {
        x: posture.root.x,
        y: 0,
        z: posture.root.z,
      });
      return {
        start,
        end,
        transform: handEffectorFrame(
          aim,
          AutoMovieEngineVector3.scale(up, -1),
          AutoMovieEngineVector3.subtract(aim, frame.point({ x: 0, y: 0, z: 0 })),
        ),
        extended: true,
      };
    };
    const keys = (side: AutoMovieHumanSide): IMartialArtArmKey[] => {
      const punches: number[] = [];
      for (let i: number = side === "right" ? 0 : 1; i < count; i += 2)
        punches.push(i);
      const opening: number = punches.length === 0 ? 2 * count + 1 : 2 * punches[0]!;
      const out: IMartialArtArmKey[] = [
        chambered(side, at(0), opening === 0 ? undefined : at(opening)),
      ];
      for (const i of punches) {
        const next: number = i + 2 < count ? 2 * (i + 2) : 2 * count + 1;
        out.push(
          aimed(side, at(2 * i + 1), at(2 * i + 2)),
          chambered(
            side,
            at(2 * i + 3),
            next === 2 * i + 3 ? undefined : at(next),
          ),
        );
      }
      return out;
    };
    return {
      ...composition,
      value: {
        plan: composed,
        arms: {
          keys: { left: keys("left"), right: keys("right") },
          shape: "fist",
          elbow: "tucked",
        },
      },
    };
  }
  if (p.kind === "taiChiPush") {
    const arm: number = m.upperArm + m.forearm;
    const near: number = TAI_CHI_READY_REACH * arm;
    const far: number = HUMAN_TARGET_GRID_DISTANCES.far * arm;
    const inside: number =
      (1 - HUMAN_TARGET_GRID_LATERALS.inside) * m.shoulderHalfWidth;
    const below: number = m.chestHeight - m.shoulderHeight;
    // As in the linked Tai Chi transfer, the ready palms stand forward of
    // the chest, open ahead with the fingers up. Starting each one on its
    // shoulder's line gives its thumb room on the way in and back as the
    // palms draw inward through the push.
    const palm = (
      side: AutoMovieHumanSide,
      start: number,
      end: number | undefined,
      pushed: boolean,
    ): IMartialArtArmKey => {
      const { frame } = shoulder(side, start);
      const lateral: number = side === "left" ? -inside : inside;
      return {
        start,
        ...(end === undefined ? {} : { end }),
        transform: handEffectorFrame(
          frame.point(
            pushed ? { x: lateral, y: below, z: far } : { x: 0, y: below, z: near },
          ),
          frame.direction(ahead),
          up,
        ),
        extended: false,
      };
    };
    const keys = (side: AutoMovieHumanSide): IMartialArtArmKey[] => [
      palm(side, clock.time("ready"), clock.time("strokeStart"), false),
      palm(side, clock.time("stroke"), undefined, true),
      palm(side, clock.time("strokeEnd"), clock.time("relax"), false),
    ];
    return {
      ...composition,
      value: {
        plan: composed,
        arms: {
          keys: { left: keys("left"), right: keys("right") },
          shape: "flat",
          elbow: "front",
        },
      },
    };
  }
  return { ...composition, value: { plan: composed } };
}
