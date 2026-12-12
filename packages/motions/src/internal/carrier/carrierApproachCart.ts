import { AutoMovieEngineQuaternion, AutoMovieEngineVector3 as Vector } from "@automovie/engine";
import type {
  IAutoMovieMotionFrameTargetSite,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanReach,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanDefaults,
  AutoMovieMotionHumanFrame,
  AutoMovieMotionHumanGrip,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanReach,
  AutoMovieMotionHumanStep,
} from "../../authoring/index";
import type { AutoMovieMotionHumanCarrier } from "../../carrier/AutoMovieMotionHumanCarrier";
import { preparePosedHumanFrame } from "../frame-composition/preparePosedHumanFrame";
import { prepareStandPosture } from "../locomotion/prepareStandPosture";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";
import { noHumanMotionValue } from "../human-refusal-diagnostics/noHumanMotionValue";

import { admitHumanEntryBase } from "../action-entry/requireHumanEntryBase";
import { admitHumanEntryPlanted } from "../action-entry/requireHumanEntryPlanted";
import { admitHumanEntryFreeHand } from "../action-entry/requireHumanEntryFreeHand";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type { ICartHandle } from "./ICartHandle";

/** Fit a standing arrival, then time and close the two real grips. */
export function carrierApproachCart(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanCarrier.IApproachCart>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const standing: ReturnType<typeof admitHumanEntryBase> = admitHumanEntryBase(context, ["standing"]);
  if (!standing.success) return standing;
  const planted: ReturnType<typeof admitHumanEntryPlanted> = admitHumanEntryPlanted(context);
  if (!planted.success) return withContactWarnings(planted, standing);
  const observations: IAutoMovieMotionError[] = [...(standing.warnings ?? []), ...(planted.warnings ?? [])];
  const issues: IAutoMovieMotionError[] = [];
  const { cart, left = "leftHandle", right = "rightHandle" } = context.params;
  if (left === right) return refused("handles", [left, right], "both hands need distinct cart handles");
  const handles: ICartHandle[] = [];
  for (const side of ["left", "right"] as const) {
    const hand: ReturnType<typeof admitHumanEntryFreeHand> = admitHumanEntryFreeHand(context, { side, axis: side });
    const target: IAutoMovieMotionFrameTargetSite = {
      type: "site", entity: cart, site: side === "left" ? left : right,
    };
    const initial: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> =
      AutoMovieMotionHumanFrame.prepareAt(context, { target })(0);
    observations.push(...(hand.warnings ?? []), ...(initial.warnings ?? []));
    if (!hand.success) issues.push(...hand.errors);
    if (!initial.success) issues.push(...initial.errors);
    else handles.push({ side, target, frame: initial.value });
  }
  if (issues.length !== 0) return { success: false, value: null, errors: issues, warnings: observations };
  const bar: IAutoMovieVector3 = Vector.scale(Vector.add(handles[0]!.frame.position, handles[1]!.frame.position), 0.5);
  const feet: IAutoMovieVector3 = Vector.scale(Vector.add(context.entry.feet.left.ankle, context.entry.feet.right.ankle), 0.5);
  const delta: IAutoMovieVector3 = { x: bar.x - feet.x, y: 0, z: bar.z - feet.z };
  const distance: number = Vector.length(delta);
  const lead: number = AutoMovieMotionHumanStep.chest(context.body);
  if (distance <= lead) return refused("cart", bar, "the cart leaves no space ahead of the performer's chest to approach");
  const available: number = distance - lead;
  const forward: IAutoMovieVector3 = Vector.scale(delta, 1 / distance);
  const yaw: number = Math.atan2(forward.x, forward.z) / AutoMovieEngineQuaternion.DEG2RAD;
  const stand: ReturnType<typeof prepareStandPosture> = prepareStandPosture(context.body);
  const pose: ReturnType<typeof preparePosedHumanFrame> = preparePosedHumanFrame(context.body);
  const floor: IAutoMovieVector3 = { ...bar, y: 0 };
  function point(gap: number): IAutoMovieVector3 {
    return Vector.addScaled(floor, forward, -(lead + gap));
  }
  function measureFrom(gap: number): IAutoMovieMotionHumanReach.IMeasured[] {
    const posture: IAutoMovieMotionHumanPosture = stand(point(gap), yaw);
    const virtual: IAutoMovieMotionHumanActionContext = {
      ...context,
      entry: { ...context.entry, posture, pose: pose(posture) },
    };
    const measurements: IAutoMovieMotionHumanReach.IMeasured[] = [];
    for (const { side, target } of handles) {
      const result: ReturnType<ReturnType<typeof AutoMovieMotionHumanReach.prepareMeasure>> =
        AutoMovieMotionHumanReach.prepareMeasure(virtual, {
          limb: `${side}Arm`, side, target, effector: { type: "hand", side, surface: "grip" }, align: "frame",
        })(0);
      observations.push(...(result.warnings ?? []));
      if (!result.success) issues.push(...result.errors);
      else measurements.push(result.value);
    }
    return measurements;
  }
  const close: IAutoMovieMotionHumanReach.IMeasured[] = measureFrom(0);
  const far: IAutoMovieMotionHumanReach.IMeasured[] = measureFrom(available);
  if (issues.length !== 0) return { success: false, value: null, errors: issues, warnings: observations };
  let minimum: number = 0;
  let maximum: number = available;
  for (const [i, start] of close.entries()) {
    // On a fixed heading d(g)^2 = d(0)^2 + 2ag + g^2: shifting the
    // shoulder by g leaves the target and its wrist alignment in the world.
    const a: number = (far[i]!.distance ** 2 - start.distance ** 2 - available ** 2) / (2 * available);
    const inside: number = a * a + start.reach ** 2 - start.distance ** 2;
    if (inside <= 0) return refused(`${handles[i]!.side}Handle`, start, "the handle lies outside the standing arm's reach");
    const half: number = Math.sqrt(inside);
    minimum = Math.max(minimum, -a - half);
    maximum = Math.min(maximum, -a + half);
  }
  if (maximum <= minimum) return refused("handles", { minimum, maximum }, "the handles have no common standing reach along this approach");
  const gap: number = (minimum + maximum) / 2;
  const walk: ReturnType<typeof AutoMovieMotionHumanStep.prepareLocomote> = AutoMovieMotionHumanStep.prepareLocomote(context, {
    mode: "walk", path: [point(gap)], speed: "normal", facing: { type: "yaw", yaw },
  });
  if (walk.value === null) return withContactWarnings(noHumanMotionValue(walk), { warnings: observations });
  const widths: readonly ReturnType<typeof AutoMovieMotionHumanGrip.width>[] = walk.success
    ? handles.map(({ side, target }: ICartHandle): ReturnType<typeof AutoMovieMotionHumanGrip.width> => AutoMovieMotionHumanGrip.width(context, { side, target }))
    : [];
  const widthErrors: readonly IAutoMovieMotionError[] = widths.flatMap((width: ReturnType<typeof AutoMovieMotionHumanGrip.width>): readonly IAutoMovieMotionError[] => width.success ? [] : width.errors);
  observations.push(...(walk.warnings ?? []), ...widths.flatMap((width: ReturnType<typeof AutoMovieMotionHumanGrip.width>): readonly IAutoMovieMotionError[] => width.warnings ?? []));
  const reached: IAutoMovieMotionHumanReach.IMeasured[] = walk.success && widthErrors.length === 0
    ? measureFrom(gap) : [];
  const earlierWarnings: readonly IAutoMovieMotionError[] = observations;
  if (!walk.success || widthErrors.length !== 0 || issues.length !== 0) {
    const errors: readonly IAutoMovieMotionError[] = walk.success ? [...widthErrors, ...issues] : walk.errors;
    if (walk.value.end <= 0)
      return { success: false, value: null, errors, warnings: earlierWarnings };
    const prefix: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"walk">> = AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [{ name: "walk", length: walk.value.end, fixed: true, event: false }],
    });
    if (!prefix.success) return withContactWarnings({
      ...prefix, errors: [...errors, ...prefix.errors],
    }, { warnings: earlierWarnings });
    const placed: ReturnType<typeof walk.value.place> = walk.value.place({ phases: prefix.value, start: "walk", end: "end" });
    const warnings: IAutoMovieMotionError[] = [...earlierWarnings, ...(prefix.warnings ?? [])];
    const partial: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> =
      AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases: prefix.value, base: placed, parts: [],
      });
    return {
      success: false, value: partial.value,
      errors: partial.success ? errors : [...new Set([...errors, ...partial.errors])],
      warnings: [...warnings, ...(partial.warnings ?? [])],
    };
  }
  const load: ReturnType<typeof AutoMovieMotionHumanDefaults.number> = AutoMovieMotionHumanDefaults.number(context, { key: "grip.load" });
  const schedule: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"walk" | "reachHandles" | "handlesOn">> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      { name: "walk", length: walk.value.end, fixed: true, event: false },
      { name: "reachHandles", length: {
        type: "aimed", reach: Math.max(...reached.map(({ travel }: IAutoMovieMotionHumanReach.IMeasured): number => travel)),
        target: Math.min(...widths.flatMap((width: ReturnType<typeof AutoMovieMotionHumanGrip.width>): number[] => width.success ? [width.value] : [])),
      } },
      { name: "handlesOn", length: load.value, still: true },
    ],
  });
  if (!schedule.success) return withContactWarnings(schedule, { warnings: earlierWarnings });
  const phases: typeof schedule.value = schedule.value;
  const placed: ReturnType<typeof walk.value.place> = walk.value.place({ phases, start: "start", end: "reachHandles" });
  const warnings: IAutoMovieMotionError[] = [...earlierWarnings, ...(schedule.warnings ?? []), ...(placed.warnings ?? [])];
  if (!placed.success) return withContactWarnings(
    AutoMovieMotionHumanAuthoring.prepareResult(context, { phases, base: placed, parts: [] }),
    { warnings: earlierWarnings }, schedule,
  );
  const base: IAutoMovieMotionHumanPreparedPart = placed.value;
  const arrived: IAutoMovieMotionHumanActionContext = AutoMovieMotionHumanAuthoring.over(context, [base]);
  const prepared: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: { ...base, defaults: [...base.defaults, load.use] },
    parts: handles.map(({ side, target }: ICartHandle): ReturnType<typeof AutoMovieMotionHumanGrip.on> => AutoMovieMotionHumanGrip.on(arrived, {
      phases, target, side, start: "reachHandles", time: "handlesOn", take: false,
    })),
    decisive: "handlesOn",
  });
  return warnings.length === 0
    ? prepared
    : { ...prepared, warnings: [...warnings, ...(prepared.warnings ?? [])] };

  function refused(axis: string, value: unknown, reason: string): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
    const finding: IAutoMovieMotionError = toHumanMotionError({
      kind: "reach", axis, value, reason, fix: "stage the performer within reach of two separate cart handles",
    }, context.offset);
    return withContactWarnings({ success: false, value: null, errors: [finding] }, { warnings: observations });
  }
}
