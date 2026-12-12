import {
  AutoMovieEngineMotionBallistic,
  AutoMovieEngineMotionHydrodynamics,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieIntegrateMotionTrajectory,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanSwimImmersed,
  IAutoMovieMotionHumanWater,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import { admitHumanEntryBase } from "../action-entry/requireHumanEntryBase";
import { admitHumanEntryFreeHand } from "../action-entry/requireHumanEntryFreeHand";
import { prepareScalarProgress } from "../phase-clock/prepareScalarProgress";
import { prepareHumanPlan } from "../action-preparation/prepareHumanPlan";
import { prepareFloat as humanWaterPrepareFloat } from "../aquatic-motion/human-water/prepareFloat";
import { prepareStroke as humanWaterPrepareStroke } from "../aquatic-motion/human-water/prepareStroke";
import { prepareSum as humanWaterPrepareSum } from "../aquatic-motion/human-water/prepareSum";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareResolveHumanPosture } from "../body-kinematics/prepareResolveHumanPosture";
import { humanFrameForward } from "../floor-support/crawl/humanFrameForward";
import { plan as swimStrokePlan } from "./swim-stroke/plan";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";

/** Prepare an immersed swim from prescribed shapes and still-water loads. */
export function prepareImmersedSwim(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSwimImmersed>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const admitted: ReturnType<typeof admitHumanEntryBase> = admitHumanEntryBase(context, ["immersed"]);
  if (!admitted.success) return admitted;
  for (const side of ["left", "right"] as const) {
    const hand: ReturnType<typeof admitHumanEntryFreeHand> =
      admitHumanEntryFreeHand(context, { side, axis: `${side}Hand` });
    if (!hand.success) return hand;
  }
  const { body, entry, params } = context;
  const { stroke, water } = params;
  const duration: number = params.duration;
  const speed: number = params.speed ?? 0;
  const density: number = water.density ?? AutoMovieEngineMotionHydrodynamics.WATER;
  const durationRange: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("duration", duration, {
    kind: "range", minimum: 0, maximum: Number.MAX_VALUE, open: "minimum", unit: "s",
  });
  if (!durationRange.success) return durationRange;
  const speedRange: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("speed", speed, {
    kind: "range", minimum: 0, maximum: stroke === undefined ? Number.MAX_VALUE : 0, unit: "m/s",
  });
  if (!speedRange.success) return speedRange;
  const densityRange: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("water.density", density, {
    kind: "range", minimum: 0, maximum: Number.MAX_VALUE, open: "minimum", unit: "kg/m³",
  });
  if (!densityRange.success) return densityRange;

  const planned: ReturnType<typeof swimStrokePlan> = swimStrokePlan({
    body,
    entry: entry.posture,
    stroke: stroke ?? "float",
    water: water.surface,
    cycles: 1,
    stationary: true,
    tempo: 1,
  });
  if (!planned.success) return planned;
  const keys: IAutoMovieMotionHumanActionPlan = planned.value;
  const shape: IAutoMovieMotionHumanPosture = keys.posture(0);
  const bonesOf: ReturnType<typeof preparePoseBones> = preparePoseBones(body);
  const resolve: ReturnType<typeof prepareResolveHumanPosture> =
    prepareResolveHumanPosture(body);
  const bones: IAutoMovieResolvedBones = bonesOf(resolve(shape).pose);
  const float: ReturnType<ReturnType<typeof humanWaterPrepareFloat>> = humanWaterPrepareFloat(body, { ...water, density })(
    bones,
  );
  if (!float.success) return {
    ...float,
    errors: float.errors.map((error: IAutoMovieMotionError): IAutoMovieMotionError => ({
      ...error,
      performer: context.subject,
      location: { ...error.location, subject: context.subject, filmTime: entry.time, point: shape.root },
    })),
  };
  const lift: number = float.value;

  if (stroke === undefined) {
    const afloat: IAutoMovieMotionHumanPosture = {
      ...shape,
      root: { ...shape.root, y: shape.root.y + lift },
    };
    return { success: true, value: prepareHumanPlan({
      end: duration,
      events: [{ name: "afloat", time: 0 }],
      contacts: [],
      hands: ["left", "right"],
      base: entry.base,
      posture: speed === 0 ? () => afloat : prepareCoast(afloat, lift),
    }) };
  }

  const direction: IAutoMovieVector3 = humanFrameForward(shape.yaw);
  const progress: (t: number) => number =
    prepareScalarProgress({
      from: 0,
      to: duration,
      shape: "linear",
    });
  const keyEnd: number = keys.end;
  const keyScale: number = duration / keyEnd;
  const keyAt: IAutoMovieMotionHumanActionPlan.Read = (
    t: number,
    projection?: IAutoMovieMotionHumanPosture.Projection,
  ): IAutoMovieMotionHumanPosture =>
    keys.posture(progress(t) * keyEnd, projection);
  const integrated: ReturnType<ReturnType<typeof humanWaterPrepareStroke>> =
    humanWaterPrepareStroke(body, waterAt(lift))({
      duration,
      direction,
      bonesAt: (t: number): IAutoMovieResolvedBones =>
        t === 0 ? bones : bonesOf(resolve(keyAt(t)).pose),
    });
  if (!integrated.success) return integrated;
  const trajectory: IAutoMovieIntegrateMotionTrajectory.ITrajectory = integrated.value;
  return { ...integrated, value: prepareHumanPlan({
    end: duration,
    events: keys.events.map(
      (event: IAutoMovieMotionEvent): IAutoMovieMotionEvent => ({
        ...event,
        time: event.time === keyEnd ? duration : event.time * keyScale,
      }),
    ),
    contacts: [],
    hands: ["left", "right"],
    base: entry.base,
    posture(
      t: number,
      projection?: IAutoMovieMotionHumanPosture.Projection,
    ): IAutoMovieMotionHumanPosture {
      const key: IAutoMovieMotionHumanPosture = keyAt(t, projection);
      return {
        ...key,
        root: AutoMovieEngineVector3.add(
          { ...key.root, y: key.root.y + lift },
          AutoMovieEngineVector3.scale(direction, trajectory.at(t).x[0]!),
        ),
      };
    },
  }) };

  /** Keep drag depths in the unlifted shape's frame. */
  function waterAt(height: number): IAutoMovieMotionHumanWater {
    return { ...water, surface: water.surface - height, density };
  }

  /** Prepare drag along the held shape's head-first heading. */
  function prepareCoast(
    afloat: IAutoMovieMotionHumanPosture,
    height: number,
  ): (t: number) => IAutoMovieMotionHumanPosture {
    const direction: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
      humanFrameForward(afloat.yaw),
      -1,
    );
    const drag: IAutoMovieVector3 = humanWaterPrepareSum(body, waterAt(height))(
      bones,
      direction,
    ).drag;
    const factor: number = -AutoMovieEngineVector3.dot(drag, direction) /
      body.profile.mass;
    const coast: (t: number) => AutoMovieEngineMotionBallistic.ICoast =
      AutoMovieEngineMotionBallistic.prepareDragCoast(speed, factor);
    return (t: number): IAutoMovieMotionHumanPosture => ({
      ...afloat,
      root: AutoMovieEngineVector3.add(
        afloat.root,
        AutoMovieEngineVector3.scale(direction, coast(t).distance),
      ),
    });
  }
}
