import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineKeyframeSearch,
  AutoMovieEngineKinematics,
  AutoMovieEngineMotionBrachiation,
  AutoMovieEngineMotionSampling,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
  type IAutoMovieEngineKernelError,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanBaseClimbHands,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanContactWindowPropSupport,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { admitHumanEntryFreeHand } from "../action-entry/requireHumanEntryFreeHand";
import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { AutoMovieMotionHumanObject } from "../../perform/AutoMovieMotionHumanObject";
import { admitHumanEntryBase } from "../action-entry/requireHumanEntryBase";
import { trajectoryArmGoal } from "../arm-placement/trajectoryArmGoal";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareBaseEntryGrip } from "../grasp/prepareBaseEntryGrip";
import { prepareOffset as humanHandPrepareOffset } from "../hand-placement/human-hand/prepareOffset";
import { prepareHangHands } from "../locomotion/prepareHangHands";
import { UP } from "../reference-frames/UP";
import { prepareHumanBeneathObservation } from "../reference-frames/prepareHumanBeneathObservation";
import { readHumanFrameProp } from "../reference-frames/readHumanFrameProp";
import type { IHumanPlan } from "./IHumanPlan";
import { readHumanActionPlan } from "./readHumanActionPlan";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/**
 * Prepare continuous support transfers on stationary named overhead holds.
 *
 * The centre follows the displacement of the point-mass pendulum in Bertram
 * et al. (1999), Fig. 1A, doi:10.1242/jeb.202.19.2609. The engine owns its
 * clock and zero-velocity joins. The human arm planner fits the fixed grip and
 * the other hand's minimum-jerk reach together before the plan is sampled.
 */
export function prepareBaseHandsCourse(
  context: IAutoMovieMotionHumanActionContext,
  route: IAutoMovieMotionHumanBaseClimbHands,
  horizon?: number,
): IAutoMovieResult<IHumanPlan, IAutoMovieMotionError, IHumanPlan | null> {
  const base: ReturnType<typeof admitHumanEntryBase> = admitHumanEntryBase(context, ["hanging"]);
  if (!base.success) return base;
  if (route.holds.length < 2)
    return refuseHumanMotion({
      kind: "parameter", axis: "route.holds", value: route.holds.length,
      reason: "a hand-over-hand course requires at least two holds",
      fix: "give the first grip and at least one next hold",
    }, context.offset, context.entry.posture.root);
  const readers: Map<string, IAutoMovieMotionHumanPropReader> = new Map();
  const holds: IHandhold[] = [];
  const errors: IAutoMovieMotionError[] = [];
  const warnings: IAutoMovieMotionError[] = [...(base.warnings ?? [])];
  for (const [index, target] of route.holds.entries()) {
    const held: ReturnType<typeof bindHold> = bindHold(context, readers, target, index);
    warnings.push(...(held.warnings ?? []));
    if (held.success) holds.push(held.value);
    else errors.push(...held.errors);
  }
  if (errors.length > 0) return { success: false, value: null, errors, warnings };
  const { body, entry }: IAutoMovieMotionHumanActionContext = context;
  const enteredPose: ReturnType<ReturnType<typeof prepareHumanBeneathObservation>> =
    prepareHumanBeneathObservation(context)(0);
  if (!enteredPose.success) return withContactWarnings(enteredPose, { warnings });
  warnings.push(...(enteredPose.warnings ?? []));
  const pose: IAutoMovieMotionHumanPosture = enteredPose.value;
  const bones: IAutoMovieResolvedBones = preparePoseBones(body)(entry.pose);
  const handhold: IHandhold = holds[0]!;
  const supporting: ReturnType<typeof firstHand> = firstHand(context, handhold);
  if (!supporting.success) return withContactWarnings(supporting, { warnings });
  const first: AutoMovieHumanSide = supporting.value;
  const spare: AutoMovieHumanSide = first === "left" ? "right" : "left";
  const available: ReturnType<typeof admitHumanEntryFreeHand> =
    admitHumanEntryFreeHand(context, { side: spare, axis: "hands" });
  if (!available.success) return withContactWarnings(available, { warnings });
  const initial: Record<AutoMovieHumanSide, IAutoMovieHumanLimbGoal> = {
    left: entryGoal("left"),
    right: entryGoal("right"),
  };
  const entered: IAutoMovieVector3 = AutoMovieMotionHumanObject.prepareGrip(body, {
    side: first,
  })(bones).position;
  const miss: number = AutoMovieEngineVector3.distance(
    entered,
    handhold.frame.position,
  );
  if (miss > AutoMovieEngineFilmTolerance.SITE)
    return withContactWarnings(refuseHumanMotion({
      kind: "reach", axis: "route.holds[0]", value: miss,
      feasible: { kind: "range", minimum: 0, maximum: AutoMovieEngineFilmTolerance.SITE, unit: "m" },
      reason: "the displayed entry grip does not meet the first hold",
      fix: "enter with the first bar held at its named site",
    }, context.offset, entered), { warnings });

  const mass: ReturnType<typeof AutoMovieEngineKinematics.prepareAutoMovieMassModel> =
    AutoMovieEngineKinematics.prepareAutoMovieMassModel(body.massModel);
  const { centre }: ReturnType<typeof mass.pose> = mass.pose(bones);
  const drop: number = handhold.frame.position.y - centre.y;
  const next: IAutoMovieVector3 = holds[1]!.frame.position;
  const halfSpan: number = Math.hypot(
    next.x - handhold.frame.position.x,
    next.z - handhold.frame.position.z,
  ) / 2;
  const prepared: ReturnType<typeof AutoMovieEngineMotionBrachiation.prepare> =
    AutoMovieEngineMotionBrachiation.prepare({
      holds: holds.map(({ frame }): IAutoMovieVector3 => frame.position),
      mode: "continuous",
      arm: Math.hypot(drop, halfSpan),
      angle: Math.atan2(halfSpan, drop) / AutoMovieEngineQuaternion.DEG2RAD,
    });
  const locate = (
    source: IAutoMovieEngineKernelError<AutoMovieEngineMotionBrachiation.RefusalKind>,
  ): IAutoMovieMotionError =>
    toHumanMotionError({
      kind: source.cause === "mode" || source.cause === "reach" ? "reach" : "affordance",
      axis: source.axis.startsWith("holds") ? `route.${source.axis}` : "route.holds",
      value: source.value,
      feasible: source.feasible,
      reason: source.reason,
      fix: source.fix,
      source,
    }, context.offset, handhold.frame.position, source.severity);
  warnings.push(...(prepared.warnings ?? []).map(locate));
  if (!prepared.success)
    return { success: false, value: null, errors: prepared.errors.map(locate), warnings };
  const clock: AutoMovieEngineMotionBrachiation.IPlan = prepared.value;
  for (const [subject, reader] of readers) {
    const fixed: ReturnType<typeof admitStationary> =
      admitStationary(context, subject, reader, horizon ?? clock.end);
    if (!fixed.success) errors.push(...fixed.errors);
  }
  if (errors.length > 0) return { success: false, value: null, errors, warnings };

  const setHand: ReturnType<typeof prepareHangHands> = prepareHangHands(body);
  const grips: readonly IAutoMovieHumanLimbGoal[] = holds.map(
    ({ frame }, i): IAutoMovieHumanLimbGoal => {
      if (i === 0) return initial[first];
      const normal: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
        frame.rotation,
        UP,
      );
      const along: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
        frame.rotation,
        ACROSS,
      );
      return {
        ...setHand(normal, along)(side(i))(pose, frame.position),
        planted: true,
        reach: "exact",
      };
    },
  );
  const { share }: AutoMovieEngineMotionSampling.IMinimumJerk =
    AutoMovieEngineMotionSampling.prepareMinimumJerk();
  const windows: readonly AutoMovieEngineMotionBrachiation.IHold[] = clock.holds.slice(
    0,
    -1,
  );
  const shifts: readonly IShift[] = windows.map(({ hold, start, end }): IShift => {
    const from: IAutoMovieHumanLimbGoal = hold === 0 ? initial[spare] : grips[hold - 1]!;
    const into: IAutoMovieHumanLimbGoal = grips[hold + 1]!;
    const point: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(into.point, from.point);
    const bend: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(into.bend, from.bend);
    const rotation: (u: number) => IAutoMovieQuaternion =
      AutoMovieEngineQuaternion.prepareSlerp(from.rotation!, into.rotation!);
    const rate: number = 1 / (end - start);
    return {
      bearing: side(hold),
      fixed: grips[hold]!,
      move(t): IAutoMovieHumanLimbGoal {
        const u: number = share((t - start) * rate);
        return {
          ...into,
          planted: false,
          point: AutoMovieEngineVector3.add(from.point, AutoMovieEngineVector3.scale(point, u)),
          bend: AutoMovieEngineVector3.add(from.bend, AutoMovieEngineVector3.scale(bend, u)),
          rotation: rotation(u),
        };
      },
    };
  });
  const segment: (t: number) => number = AutoMovieEngineKeyframeSearch.prepareSegment(
    clock.holds.length,
    (i: number): number => clock.holds[i]!.start,
    "next",
  );
  const opening: IAutoMovieVector3 = clock.at(0).transform.position;
  const swings: boolean = route.body !== "still";
  const contacts: IAutoMovieMotionHumanContactWindow[] = clock.holds.map(
    ({ hold, start, end }): IAutoMovieMotionHumanContactWindow => ({
      part: `${side(hold)}Hand`,
      kind: "grip",
      start: start / clock.end,
      end: Math.min(clock.end, end) / clock.end,
      support: {
        kind: "prop",
        subject: holds[hold]!.subject,
        point: holds[hold]!.site,
        carries: false,
      },
    }),
  );
  const plan: IAutoMovieMotionHumanActionPlan = {
    end: clock.end,
    base: { kind: "hanging" },
    hands: ["left", "right"],
    contacts,
    events: clock.instants.slice(1).map(
      ({ label, time }): IAutoMovieMotionEvent => ({ name: label, time }),
    ),
    posture(t): IAutoMovieMotionHumanPosture {
      const { position }: IAutoMovieRigidTransform = clock.at(t).transform;
      const delta: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
        position,
        opening,
      );
      const terminal: boolean = t >= clock.end;
      const shift: IShift = shifts[segment(t)]!;
      const moving: IAutoMovieHumanLimbGoal = terminal
        ? grips.at(-1)!
        : shift.move(t);
      const fixed: IAutoMovieHumanLimbGoal = terminal
        ? { ...shift.fixed, planted: false }
        : shift.fixed;
      return {
        ...pose,
        root: AutoMovieEngineVector3.add(
          pose.root,
          swings ? delta : { ...delta, y: 0 },
        ),
        limbs: shift.bearing === "left"
          ? { leftArm: fixed, rightArm: moving }
          : { rightArm: fixed, leftArm: moving },
      };
    },
  };
  const walked: ReturnType<typeof readHumanActionPlan> = readHumanActionPlan(
    trajectoryArmGoal({
      context,
      plan,
      side: first,
      with: [{ side: spare }],
      span: { start: 0, ready: 0, relax: clock.end, end: clock.end },
    }),
    { settled: true },
  );
  return withContactWarnings(walked, { warnings });

  function side(i: number): AutoMovieHumanSide {
    return i % 2 === 0 ? first : spare;
  }

  function entryGoal(hand: AutoMovieHumanSide): IAutoMovieHumanLimbGoal {
    const wrist = bones[AutoMovieEngineBoneIndex[`${hand}Hand`]]!;
    return {
      point: wrist.worldPosition,
      rotation: wrist.worldRotation,
      bend: bones[AutoMovieEngineBoneIndex[`${hand}LowerArm`]]!.worldPosition,
      contact: humanHandPrepareOffset(body, hand, "grip")().point,
      planted: hand === first,
      reach: "exact",
    };
  }
}

interface IHandhold {
  subject: string;
  site: string;
  frame: IAutoMovieRigidTransform;
}

interface IShift {
  bearing: AutoMovieHumanSide;
  fixed: IAutoMovieHumanLimbGoal;
  move: (t: number) => IAutoMovieHumanLimbGoal;
}

/** Bind a named site without treating a moving actor or prop as a fixed rail. */
function bindHold(
  context: IAutoMovieMotionHumanActionContext,
  readers: Map<string, IAutoMovieMotionHumanPropReader>,
  target: IAutoMovieMotionFrameTarget,
  i: number,
): IAutoMovieResult<IHandhold, IAutoMovieMotionError, null> {
  if (target.type === "site" && target.entity !== undefined && target.entity !== context.subject) {
    const read: IAutoMovieMotionHumanPropReader | undefined =
      readers.get(target.entity) ?? readHumanFrameProp(context, target.entity);
    if (
      read !== undefined &&
      (read.prepareSite !== undefined || read.prop.points[target.site] !== undefined ||
        read.prop.affordances?.some(({ id }): boolean => id === target.site))
    ) {
      readers.set(target.entity, read);
      const frame: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> =
        AutoMovieMotionHumanFrame.prepareAt(context, { target })(0);
      if (!frame.success) return frame;
      return {
        ...frame,
        value: { subject: target.entity, site: target.site, frame: frame.value },
      };
    }
  }
  return humanValidationFailure(context, [{
    kind: "affordance",
    axis: `route.holds[${i}]`,
    value: target,
    reason: "a continuous course bears on a named site on a fixed prop",
    fix: "give a prop and its bar, rope or ledge site",
  }]);
}

/** Check the props once, for the whole placed hold window. */
function admitStationary(
  context: IAutoMovieMotionHumanActionContext,
  subject: string,
  reader: IAutoMovieMotionHumanPropReader,
  end: number,
): IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
  const { motion, point, poseAt, mounted, worn, held, soft, tracks, articulate, hasArticulations } = reader.prop;
  const fixed: boolean = reader.restsThrough?.(context.offset + end) ?? (
    motion === undefined && point === undefined && poseAt === undefined &&
    mounted === undefined && worn === undefined && held === undefined && soft === undefined &&
    tracks === undefined && (articulate === undefined || hasArticulations === false)
  );
  if (fixed) return { success: true, value: undefined };
  return humanValidationFailure(context, [{
    kind: "affordance",
    axis: "route.holds",
    value: subject,
    reason: "a continuous course needs stationary holds through its end",
    fix: "use a stationary bar or ledge",
  }]);
}

/** Take the starting side from the entered contact, not from its proximity. */
function firstHand(
  context: IAutoMovieMotionHumanActionContext,
  first: IHandhold,
): IAutoMovieResult<AutoMovieHumanSide, IAutoMovieMotionError, null> {
  const entered: ReturnType<typeof prepareBaseEntryGrip> = prepareBaseEntryGrip(context);
  for (const side of ["left", "right"] as const) {
    if (entered(side, ({ subject, point }: IAutoMovieMotionHumanContactWindowPropSupport): boolean =>
      subject === first.subject && point === first.site,
    )) return { success: true, value: side };
  }
  return humanValidationFailure(context, [{
    kind: "base",
    axis: "route.holds[0]",
    value: first.site,
    reason: "neither hand enters holding the first site",
    fix: "start hanging from the first hold",
  }], 0, first.frame.position);
}

const ACROSS: IAutoMovieVector3 = { x: 1, y: 0, z: 0 };
