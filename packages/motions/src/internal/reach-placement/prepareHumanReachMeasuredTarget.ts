import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieVector3,
} from "@automovie/interface";

import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { prepareHumanBeneathObservation } from "../reference-frames/prepareHumanBeneathObservation";
import { prepareHumanFrame } from "../reference-frames/prepareHumanFrame";
import type {
  IHumanReachMeasuredResult as IMeasuredReach,
} from "./IHumanReachMeasuredResult";
import type { IHumanReachMeasuring as IMeasuring } from "./IHumanReachMeasuring";
import { prepareHumanReachLaidEnd } from "./prepareHumanReachLaidEnd";
import {
  prepareHumanReachMeasuredPoint as prepareMeasuredPoint,
} from "./prepareHumanReachMeasuredPoint";

/**
 * `AutoMovieMotionHumanReach.prepareMeasure` with its defaults' uses, by the
 * target and then the second: on the entry posture, or, when the context
 * carries parts (`AutoMovieMotionHumanAuthoring.over`), on the body they carry
 * at that second, so a step or a lean beneath brings the root along. An
 * aligned end effector is judged at the end joint its goal lays on the target
 * (`prepareHumanReachLaidEnd`).
 */
export function prepareHumanReachMeasuredTarget(
  context: IAutoMovieMotionHumanActionContext,
  props: IMeasuring,
): (target: IAutoMovieMotionFrameTarget) => (t: number) => IAutoMovieResult<IMeasuredReach, IAutoMovieMotionError, null> {
  type Measured = IAutoMovieResult<IMeasuredReach, IAutoMovieMotionError, null>;
  const measure: ReturnType<typeof prepareMeasuredPoint> = prepareMeasuredPoint(context, props);
  if (!measure.success) return (): ((t: number) => Measured) => (): Measured => measure;
  const beneath: ReturnType<typeof prepareHumanBeneathObservation> | undefined =
    context.beneath?.length ? prepareHumanBeneathObservation(context) : undefined;
  const lay: ReturnType<typeof prepareHumanReachLaidEnd> = prepareHumanReachLaidEnd(context, props);
  return (target: IAutoMovieMotionFrameTarget): ((t: number) => Measured) => {
    const laid: ReturnType<NonNullable<typeof lay>> | undefined = lay?.(target);
    if (laid?.success === false)
      return (): Measured => withContactWarnings(laid, measure);
    const frameAt: ReturnType<ReturnType<typeof prepareHumanFrame>>["at"] =
      prepareHumanFrame(context, target)().at;
    return (t: number): Measured => {
      const frame: ReturnType<typeof frameAt> = frameAt(t);
      if (!frame.success) return withContactWarnings(frame, measure, laid);
      const under: ReturnType<NonNullable<typeof beneath>> | undefined = beneath?.(t);
      if (under?.success === false) return withContactWarnings(under, measure, laid, frame);
      const measured: Measured = readHumanValidation(context, (): IMeasuredReach => ({
        frame: frame.value,
        ...measure.value(
          frame.value.position,
          under?.value,
          laid === undefined
            ? undefined
            : (posture: IAutoMovieMotionHumanPosture): IAutoMovieVector3 =>
                laid.value(posture, t),
        ),
      }), t);
      return withContactWarnings(measured, measure, laid, frame, under);
    };
  };
}
