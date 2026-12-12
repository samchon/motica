import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineGravity,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
  type AutoMovieEngineMotionKeyCurve,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieAffordance,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanConditioning,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanFoot,
  IAutoMovieVector3,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../../authoring/AutoMovieMotionHumanBase";
import { admitHumanEntryBase } from "../../action-entry/requireHumanEntryBase";
import { admitHumanEntryPlanted } from "../../action-entry/requireHumanEntryPlanted";
import { admitHumanEntryFreeHand } from "../../action-entry/requireHumanEntryFreeHand";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { AutoMovieMotionHumanFoot } from "../../../authoring/AutoMovieMotionHumanFoot";
import { AutoMovieMotionHumanFrame } from "../../../authoring/AutoMovieMotionHumanFrame";
import { AutoMovieMotionHumanGrip } from "../../../authoring/AutoMovieMotionHumanGrip";
import { AutoMovieMotionHumanPhases } from "../../../authoring/AutoMovieMotionHumanPhases";
import { prepareHumanPart } from "../../action-preparation/prepareHumanPart";
import { prepareHumanCurve } from "../../prepared-tracks/prepareHumanCurve";
import { SIDES } from "../../reference-frames/SIDES";
import { UP } from "../../reference-frames/UP";
import { standingWorkoutUpright } from "../standing-workout/standingWorkoutUpright";
import { standingExerciseFeet } from "./standingExerciseFeet";
import { admitHumanNumericRange } from "../../human-refusal-diagnostics/admitHumanNumericRange";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";
import { readHumanValidation } from "../../human-refusal-diagnostics/readHumanValidation";
import { prepareHumanSupportedAction } from "../../base/prepareHumanSupportedAction";

/** Synchronize the cable's measured underpass and the simultaneous-foot ballistic hop. */
export function prepareRopeTurns(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanConditioning.IRope>,
): ReturnType<typeof prepareHumanSupportedAction> {
  const standing: ReturnType<typeof admitHumanEntryBase> = admitHumanEntryBase(context, ["standing"]);
  if (!standing.success) return standing;
  const planted: ReturnType<typeof admitHumanEntryPlanted> = admitHumanEntryPlanted(context);
  if (!planted.success) return planted;
  for (const side of SIDES) {
    const free: ReturnType<typeof admitHumanEntryFreeHand> = admitHumanEntryFreeHand(context, { side, axis: "rope" });
    if (!free.success) return free;
  }
  const { count, period, flight, enter, prop, rotation, leftGrip, rightGrip, cord }: typeof context.params = context.params;
  const cycles: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("count", count, {
    kind: "range", minimum: 1, maximum: null, whole: true, unit: "",
  });
  if (!cycles.success) return cycles;
  for (const [axis, value, minimum] of [["flight", flight, 0], ["period", period, flight], ["enter", enter, 0]] as const) {
    const span: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(axis, value, {
      kind: "range", minimum, maximum: null, open: "minimum", unit: "s",
    });
    if (!span.success) return span;
  }
  const read: ReturnType<typeof readHumanValidation<IAutoMovieMotionHumanPropReader>> = readHumanValidation(
    context, (): IAutoMovieMotionHumanPropReader => context.prop(prop),
  );
  if (!read.success) return read;
  const rope: IAutoMovieMotionHumanPropReader = read.value;
  const crank: IAutoMovieAffordance | undefined = rope.prop.affordances?.find(({ id }: IAutoMovieAffordance): boolean => id === rotation);
  const rest: IAutoMovieAffordance | undefined = rope.prop.affordances?.find(({ id }: IAutoMovieAffordance): boolean => id === cord);
  if (rope.prop.fixed !== true || crank?.kind !== "crank" || crank.radius === undefined || rest?.rides !== rotation)
    return refuseHumanMotion({
      kind: "affordance", axis: "rope", value: prop,
      reason: "the cable must turn on a fixed handle axle and declare the crown riding that axle",
      fix: "stage the swing profile of a rope with both grips on its axis",
    });
  function frame(site: string): ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> {
    return AutoMovieMotionHumanFrame.prepareAt(context, { target: { type: "site", entity: prop, site } })(0);
  }
  const pivot: ReturnType<typeof frame> = frame(rotation);
  if (!pivot.success) return pivot;
  const arc: ReturnType<typeof frame> = frame(cord);
  if (!arc.success) return withContactWarnings(arc, pivot);
  const axle: IAutoMovieRigidTransform = pivot.value;
  const crown: IAutoMovieRigidTransform = arc.value;
  const axis: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(axle.rotation, UP);
  const relative: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(crown.position, axle.position);
  const lower: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    axle.position,
    AutoMovieEngineQuaternion.rotateVector(AutoMovieEngineQuaternion.prepareAxisAngle(axis)(180), relative),
  );
  const contact: ReturnType<typeof frame> = AutoMovieMotionHumanFrame.prepareAt(context, {
    target: AutoMovieMotionHumanFoot.entryContact(context, "left", "ball").target,
  })(0);
  if (!contact.success) return withContactWarnings(contact, pivot, arc);
  const floor: number = contact.value.position.y;
  const lift: number = AutoMovieEngineGravity.STANDARD * flight ** 2 / 8;
  const radius: number = AutoMovieEngineVector3.length(relative) - crank.radius;
  const footClearance: number = lower.y - floor;
  if (Math.abs(axis.y) > AutoMovieEngineFilmTolerance.SITE || radius <= 0 ||
      crown.position.y < floor + context.body.measure.stature ||
      footClearance < 0 || footClearance + 2 * radius > lift)
    return withContactWarnings(refuseHumanMotion({
      kind: "reach", axis: "rope", value: footClearance,
      reason: "the cable cannot clear the floor, feet and head at these staged heights",
      fix: "level the axle and size its visible arch to the cast and hop",
    }), pivot, arc, contact);
  const reps: number[] = Array.from({ length: cycles.value }, (_: unknown, index: number): number => index + 1);
  const ground: number = (period - flight) / 4;
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<string>> = AutoMovieMotionHumanPhases.sequenceResult<string>(context, {
    phases: [
      { name: "takeHandles", length: enter, fixed: true },
      ...reps.flatMap((n: number): IAutoMovieMotionHumanPhases.IPhase[] => [
        { name: `turn${n}`, length: ground, fixed: true },
        { name: `dip${n}`, length: ground, fixed: true },
        { name: `takeoff${n}`, length: flight / 2, fixed: true },
        { name: `ropeUnder${n}`, length: flight / 2, fixed: true },
        { name: `landed${n}`, length: ground, fixed: true },
        { name: `absorbed${n}`, length: ground, fixed: true },
      ]),
      { name: "release", length: enter, fixed: true },
    ],
  });
  if (!clock.success) return withContactWarnings(clock, pivot, arc, contact);
  const phases: IAutoMovieMotionHumanPhases<string> = clock.value;
  const depth: number = AutoMovieEngineGravity.STANDARD * flight * ground / 4;
  const bend: number = 2 * Math.acos(1 - depth / (context.body.measure.thigh + context.body.measure.shank)) * 180 / Math.PI;
  const tall: ReturnType<typeof standingWorkoutUpright> = standingWorkoutUpright(context.entry.posture.joints);
  const low: ReturnType<typeof standingWorkoutUpright> = standingWorkoutUpright({
    ...tall.joints,
    leftUpperLeg: [bend / 2, 0, 0], leftLowerLeg: [bend, 0, 0], leftFoot: [bend / 2, 0, 0],
    rightUpperLeg: [bend / 2, 0, 0], rightLowerLeg: [bend, 0, 0], rightFoot: [bend / 2, 0, 0],
  });
  const contacts: ReturnType<typeof standingExerciseFeet> = SIDES.flatMap((side: AutoMovieHumanSide): ReturnType<typeof standingExerciseFeet> => standingExerciseFeet(
    context, side, reps.map((n: number): IAutoMovieMotionHumanFoot.IPatternWindow<string> => ({ leave: `takeoff${n}`, time: `landed${n}` })), "ball",
  ));
  return withContactWarnings(prepareHumanSupportedAction(
    context,
    phases,
    AutoMovieMotionHumanBase.support(context, {
      phases, contacts, ends: "standing", balance: "free",
      keys: reps.flatMap((n: number): IAutoMovieMotionHumanBase.ISupportKey<string>[] => [
        { time: `turn${n}`, posture: tall },
        { time: `dip${n}`, posture: low },
        { time: `takeoff${n}`, posture: tall },
        { time: `landed${n}`, posture: tall },
        { time: `absorbed${n}`, posture: low },
        ...(n === count ? [{ time: "release", posture: tall }] : []),
      ]),
      flights: reps.map((n: number): IAutoMovieMotionHumanBase.ISupportFlight<string> => ({ start: `takeoff${n}`, end: `landed${n}` })),
    }),
    (base: IAutoMovieMotionHumanPreparedPart): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> => {
      const under: IAutoMovieMotionHumanActionContext = AutoMovieMotionHumanAuthoring.over(context, [base]);
      const initial: number = rope.state?.(context.offset)?.[rotation] ?? 0;
      const keys: AutoMovieEngineMotionKeyCurve.IKey[] = [
        { type: "stop", time: 0, value: initial },
        { type: "stop", time: enter, value: initial },
        ...reps.flatMap((n: number): AutoMovieEngineMotionKeyCurve.IKey[] => [
          { type: "pass", time: phases.time(`ropeUnder${n}`), value: initial + 360 * (n - 0.5) },
          {
            type: n === count ? "stop" : "pass",
            time: phases.time(n === count ? "release" : `turn${n + 1}`),
            value: initial + 360 * n,
          },
        ]),
      ];
      return AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases, base,
        parts: [
          ...SIDES.map((side: AutoMovieHumanSide): ReturnType<typeof AutoMovieMotionHumanGrip.on<string>> => AutoMovieMotionHumanGrip.on(under, {
            phases, side, time: "turn1", release: "release",
            target: { type: "site", entity: prop, site: side === "left" ? leftGrip : rightGrip },
          })),
          prepareHumanPart({ drives: [{
            prop, articulation: rotation, travel: prepareHumanCurve({ type: "scalar", keys }),
          }] }),
        ],
        decisive: `ropeUnder${count}`,
      });
    },
  ), pivot, arc, contact, clock);
}
