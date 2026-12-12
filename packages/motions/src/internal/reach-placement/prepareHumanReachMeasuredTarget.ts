import { AutoMovieEngineRigidTransform } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieVector3,
} from "@automovie/interface";

import { readHumanEffectorProp } from "./readHumanEffectorProp";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { prepareHumanBeneathObservation } from "../reference-frames/prepareHumanBeneathObservation";
import { prepareLiveHumanFrame } from "../reference-frames/prepareLiveHumanFrame";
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
  type IMeasuredResult = IAutoMovieResult<IMeasuredReach, IAutoMovieMotionError, null>;
  const held: ReturnType<typeof readHumanEffectorProp> | undefined =
    props.align !== undefined && (props.limb === "leftArm" || props.limb === "rightArm") &&
    (props.effector?.type === "held" || props.effector?.type === "worn")
      ? readHumanEffectorProp(context, props.effector)
      : undefined;
  if (held?.success === false) return (): ((t: number) => IMeasuredResult) => (): IMeasuredResult => held;
  const measure: ReturnType<typeof prepareMeasuredPoint> = prepareMeasuredPoint(context, props, held);
  if (!measure.success) return (): ((t: number) => IMeasuredResult) => (): IMeasuredResult => measure;
  const beneath: ReturnType<typeof prepareHumanBeneathObservation> | undefined =
    context.beneath?.length ? prepareHumanBeneathObservation(context) : undefined;
  const laid: ReturnType<typeof prepareHumanReachLaidEnd> = prepareHumanReachLaidEnd(context, props, held?.value);
  if (laid?.success === false)
    return (): ((t: number) => IMeasuredResult) => (): IMeasuredResult => withContactWarnings(laid, measure);
  const offset: IAutoMovieVector3 | undefined = laid?.value;
  return (target: IAutoMovieMotionFrameTarget): ((t: number) => IMeasuredResult) => {
    const live: ReturnType<typeof prepareLiveHumanFrame> = prepareLiveHumanFrame(context, target);
    return (t: number): IMeasuredResult => {
      // Only a target that actually reads the actor changes with a trial lean.
      const under: ReturnType<NonNullable<typeof beneath>> | undefined = beneath?.(t);
      if (under?.success === false) return withContactWarnings(under, measure, laid);
      let carried: boolean = false;
      function carrier(): IAutoMovieMotionHumanPosture {
        carried = true;
        return under?.value ?? context.entry.posture;
      }
      const frame: ReturnType<typeof live.at> = live.at(carrier, t);
      if (!frame.success) return withContactWarnings(frame, measure, laid, under);
      type IEndRead = IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null>;
      function place(posture: IAutoMovieMotionHumanPosture): IEndRead {
        const posed: ReturnType<typeof live.at> = live.at((): IAutoMovieMotionHumanPosture => posture, t);
        return posed.success
          ? { ...posed, value: AutoMovieEngineRigidTransform.preparePoint(posed.value)(offset!) }
          : posed;
      }
      const opening: IAutoMovieVector3 | undefined = offset === undefined
        ? undefined
        : AutoMovieEngineRigidTransform.preparePoint(frame.value)(offset);
      type IPointRead = ReturnType<typeof measure.value>;
      const reading: IPointRead = measure.value(
        frame.value.position,
        under?.value,
        opening,
        carried && offset !== undefined ? place : undefined,
      );
      return withContactWarnings(reading.success
        ? { ...reading, value: { ...reading.value, frame: frame.value } }
        : reading, measure, laid, under, frame);
    };
  };
}
