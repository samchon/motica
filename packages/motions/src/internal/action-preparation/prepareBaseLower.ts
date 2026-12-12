import { AutoMovieEngineFilmTolerance } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { planBendStrategy } from "../bend-lowering/planBendStrategy";
import { prepareBasePhaseSupport } from "../phase-clock/prepareBasePhaseSupport";
import { prepareExternalHumanFrame } from "../reference-frames/prepareExternalHumanFrame";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type { IHumanPlan } from "./IHumanPlan";
import { readHumanActionPlan } from "./readHumanActionPlan";
import { prepareBasePhasePlan } from "./prepareBasePhasePlan";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/** Fit the chosen lowering and place its deepest pose on the authored clock. */
export function prepareBaseLower<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.ILower<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const { phases, times, goal, hand = "right", strategy = "auto", brace } = props;
  const start: number = phases.time(times.start);
  const deepest: number = phases.time(times.deepest);
  const end: number = phases.time(times.end);
  if (!(0 <= start && start < deepest && deepest < end && end <= phases.end))
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "times",
      value: { start, deepest, end },
      reason: "the lowering and return each need positive time",
      fix: "order start, deepest and end within the phases",
    }]);
  if (brace === hand)
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "brace",
      value: brace,
      reason: "the reaching palm cannot bear on its thigh at the same time",
      fix: "choose the other hand for brace or omit it",
    }]);

  const supported: ReturnType<typeof prepareBasePhaseSupport> = prepareBasePhaseSupport(context, phases.end);
  if (!supported.success) return supported;
  const { left, right }: typeof supported.value = supported.value;
  const frame: ReturnType<ReturnType<typeof prepareExternalHumanFrame>["at"]> =
    prepareExternalHumanFrame(context, goal).at(deepest);
  if (!frame.success) return withContactWarnings(frame, supported);
  const target: IAutoMovieVector3 = frame.value.position;
  const floor: boolean =
    left.kind === "ground" &&
    right.kind === "ground" &&
    Math.abs(target.y - (left.height ?? 0)) <=
      AutoMovieEngineFilmTolerance.SITE &&
    Math.abs(target.y - (right.height ?? 0)) <=
      AutoMovieEngineFilmTolerance.SITE;
  const planned: ReturnType<typeof planBendStrategy> = planBendStrategy(
        {
          ...context,
          params: {
            target: { kind: "point", frame: "world", at: target },
            hand,
            hold: 0,
          },
        },
        strategy === "auto" && floor ? "squat" : strategy,
        target,
        undefined,
        false,
        { brace: brace !== undefined },
  );
  const warnings: readonly IAutoMovieMotionError[] = [
    ...(supported.warnings ?? []), ...(frame.warnings ?? []), ...(planned.warnings ?? []),
  ];
  const notices: Pick<IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null>, "warnings"> =
    warnings.length === 0 ? {} : { warnings };
  if (!planned.success)
    return {
      ...planned,
      errors: planned.errors.map((finding: IAutoMovieMotionError): IAutoMovieMotionError =>
        finding.kind === "reach" && finding.axis === "target"
          ? { ...finding, axis: "goal", path: "goal" }
          : finding,
      ),
      ...notices,
    };
  const placed: ReturnType<typeof readHumanActionPlan> = readHumanActionPlan(planned.value, context);
  if (!placed.success) return withContactWarnings({ ...placed, value: null }, notices);
  const source: IHumanPlan = placed.value;
  const nativeDeepest: number = source.events.find(
    ({ name }): boolean => name === "deepest",
  )!.time;
  const retimed: ReturnType<typeof prepareBasePhasePlan> = prepareBasePhasePlan(
    { ...source, hands: brace === undefined ? [hand] : [hand, brace] },
    [
      { time: start, source: 0 },
      { time: deepest, source: nativeDeepest },
      { time: end, source: source.end },
    ],
    phases.end,
    [
      { name: "deepest", time: deepest },
      { name: "upright", time: end },
    ],
    context,
  );
  return withContactWarnings(retimed, notices, placed);
}
