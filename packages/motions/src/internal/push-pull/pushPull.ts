import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCustody,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPushPull,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanCustody } from "../../authoring/AutoMovieMotionHumanCustody";
import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanStep } from "../../authoring/AutoMovieMotionHumanStep";
import { releasedCuts } from "../carrier/releasedCuts";
import { admitHumanEntryBase } from "../action-entry/requireHumanEntryBase";
import { admitHumanEntryPlanted } from "../action-entry/requireHumanEntryPlanted";
import { prepareHumanSupportedAction } from "../base/prepareHumanSupportedAction";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { noHumanMotionValue } from "../human-refusal-diagnostics/noHumanMotionValue";

/**
 * The force a declared load resists a push with, newtons: the three cable-stack
 * loads in Lett and McGill (2006, Ergonomics 49:895).
 */
const LOAD_NEWTONS: Readonly<
  Record<IAutoMovieMotionHumanCustody.IHaulLean["load"], number>
> = { light: 45.5, moderate: 222.5, heavy: 400.5 };

/** Compose moving custody or a planted bearing from one measured load. */
export function pushPull(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanPushPull.IParams>,
): ReturnType<typeof prepareHumanSupportedAction> {
  const params: IAutoMovieMotionHumanPushPull.IParams = context.params;
  const placement: Omit<IAutoMovieMotionHumanCustody.IPress, "direction"> = {
    carrier: params.prop,
    handles: [
      { side: "left", site: params.left ?? "left" },
      { side: "right", site: params.right ?? "right" },
    ],
    resistance: {
      type: "force",
      newtons: LOAD_NEWTONS[params.load ?? "moderate"],
    },
  };
  if (params.moves === false) {
    const direction: typeof params.way = params.way;
    if (direction !== "push" && direction !== "pull") return refuseHumanMotion({
      kind: "parameter", axis: "way", value: direction,
      feasible: { kind: "alternatives", values: ["push", "pull"] },
      reason: "the stationary load needs a push or pull direction",
      fix: "choose push or pull for a planted bearing",
    });
    const timed: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("duration", params.duration ?? 0, {
      kind: "range", minimum: 0, maximum: null, open: "minimum", unit: "s",
    });
    if (!timed.success) return timed;
    const duration: typeof timed.value = timed.value;
    const planned: ReturnType<typeof AutoMovieMotionHumanCustody.press> = AutoMovieMotionHumanCustody.press(context, { ...placement, direction });
    if (!planned.success) return withContactWarnings(planned, timed);
    const press: IAutoMovieMotionHumanCustody.IPreparedPress = planned.value;
    const stationary: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"approach" | "press" | "release">> = AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "approach", length: press.aim },
        { name: "press", length: duration, fixed: true },
        { name: "release", length: press.aim },
      ],
    });
    if (!stationary.success) return withContactWarnings(stationary, timed, planned);
    const phases: typeof stationary.value = stationary.value;
    // As in ozz RawAnimation::Validate, distinct motion keys must advance
    // the clock. Even a positive dwell may absorb the return in rounding.
    const release: number = phases.time("release");
    if (!(phases.time("press") < release && release < phases.end))
      return withContactWarnings(refuseHumanMotion({
        kind: "parameter",
        performer: context.subject,
        axis: "duration",
        value: duration,
        reason: "the pressure and return need distinct start and end times",
        fix: "choose a dwell that leaves the release after contact and before the end",
      }, context.offset), timed, planned, stationary);
    const entered: ReturnType<typeof AutoMovieMotionHumanBase.enteredStanding> =
      AutoMovieMotionHumanBase.enteredStanding(context, { phases });
    if (!entered.success) return withContactWarnings(entered, timed, planned, stationary);
    const base: IAutoMovieMotionHumanPreparedPart = entered.value;
    return AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: withContactWarnings(entered, timed, planned, stationary),
      parts: [press.place({ phases, base, start: "press", end: "release" })],
      decisive: "press",
      family: "pushCarrier",
      interrupts: releasedCuts,
    });
  }

  const to: IAutoMovieVector3 | undefined = params.to;
  if (to === undefined)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "to",
      value: null,
      reason: "a moved load needs the walk's destination",
      fix: "give `to`, world metres",
    });
  const entered: ReturnType<typeof admitHumanEntryBase> = admitHumanEntryBase(context, ["standing"]);
  if (!entered.success) return entered;
  const planted: ReturnType<typeof admitHumanEntryPlanted> = admitHumanEntryPlanted(context);
  if (!planted.success) return planted;
  const measured: IAutoMovieMotionHumanCustody.IMeasurePush = {
    ...placement,
    direction: params.way,
  };
  if (
    params.way === "drag" &&
    AutoMovieMotionHumanFrame.floor(
      context.entry.posture.root,
      context.entry.posture.yaw,
    ).local(to).z <= 0
  )
    return refuseHumanMotion({
      kind: "parameter",
      axis: "to",
      value: to,
      reason: "the drag destination is not ahead of the entered stance",
      fix: "place the destination ahead or enter facing the direction of drag",
    });
  const effort = AutoMovieMotionHumanCustody.measurePush(context, measured);
  if (!effort.success) return { ...effort, value: null };
  const planned = AutoMovieMotionHumanStep.prepareLocomote(context, {
      mode: "walk",
      path: [to],
      speed: effort.value.speed,
      armSwing: 0,
      ...(params.way === "pull"
        ? { facing: { type: "yaw", yaw: context.entry.posture.yaw } }
        : {}),
  });
  if (planned.value === null) return withContactWarnings(noHumanMotionValue(planned), effort);
  const walk: typeof planned.value = planned.value;
  const clock: IAutoMovieResult<IAutoMovieMotionHumanPhases<"start" | "roll" | "release" | "end">, IAutoMovieMotionError, null> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [{ name: "roll", length: walk.end, fixed: true }],
      names: { end: "release" },
    });
  if (!clock.success) return { ...clock, errors: [...(planned.success ? [] : planned.errors), ...clock.errors], warnings: [...(effort.warnings ?? []), ...(planned.warnings ?? []), ...(clock.warnings ?? [])] };
  const phases: IAutoMovieMotionHumanPhases<"start" | "roll" | "release" | "end"> = clock.value;
  const placed = walk.place({
    phases,
    start: "roll",
    end: "release",
  });
  const warnings: readonly IAutoMovieMotionError[] = [...(effort.warnings ?? []), ...(planned.warnings ?? []), ...(clock.warnings ?? []), ...(placed.warnings ?? [])];
  const metadata = warnings.length === 0 ? {} : { warnings };
  const support = planned.success
    ? { ...placed, ...metadata }
    : { ...planned, value: placed.value, errors: [
        ...planned.errors, ...(placed.success ? [] : placed.errors),
      ], ...metadata };
  return prepareHumanSupportedAction(context, phases, support, (base) => AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base,
    parts: [
      AutoMovieMotionHumanCustody.push(
        AutoMovieMotionHumanAuthoring.over(context, [base]),
        {
          ...measured,
          phases,
          start: "roll",
          end: "release",
          release: "release",
        },
      ),
    ],
    decisive: "release",
    family: "pushCarrier",
    interrupts: releasedCuts,
  }));
}
