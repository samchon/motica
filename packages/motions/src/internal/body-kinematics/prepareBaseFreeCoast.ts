import {
  AutoMovieEngineAir,
  AutoMovieEngineKinematics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanPlan } from "../action-preparation/prepareHumanPlan";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import { prepareHumanBeneathObservation } from "../reference-frames/prepareHumanBeneathObservation";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { humanPostureHeading } from "./humanPostureHeading";
import { preparePoseBones } from "./preparePoseBones";
import { prepareRailCatch } from "./prepareRailCatch";
import { prepareResolveHumanPosture } from "./prepareResolveHumanPosture";

/** Prepare weightless drift and its optional fixed-rail arrest. */
export function prepareBaseFreeCoast<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.ICoast<Instant>,
): ReturnType<typeof prepareRailCatch<Instant>> {
  const { body, entry } = context;
  const { end } = props.phases;
  const timed: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("end", end, {
    kind: "range", minimum: 0, maximum: null, open: "minimum", unit: "s",
  });
  if (!timed.success) return timed;
  if (props.push !== undefined)
    return humanValidationFailure(context, [{
      kind: "affordance",
      axis: "push",
      value: props.push,
      reason: "a weightless push needs a fitted contact and release law",
      fix: "enter the coast already drifting",
    }], 0, entry.posture.root);
  if (entry.base.kind !== "airborne" && entry.base.kind !== "immersed")
    return humanValidationFailure(context, [{
      kind: "base",
      axis: "base",
      value: entry.base.kind,
      reason: "free drift starts without a bearing contact",
      fix: "enter airborne or immersed",
    }], 0, entry.posture.root);
  if ((context.beneath?.length ?? 0) !== 0)
    return humanValidationFailure(context, [{
      kind: "base",
      axis: "base",
      value: entry.base.kind,
      reason: "a preceding track would supply an independent drift trajectory",
      fix: "use free drift as the base",
    }], 0, entry.posture.root);
  const reading: ReturnType<ReturnType<typeof prepareHumanBeneathObservation>> =
    prepareHumanBeneathObservation(context)(0);
  if (!reading.success) return reading;
  const pose: IAutoMovieMotionHumanPosture = reading.value;
  if (props.catch !== undefined)
    return withContactWarnings(prepareRailCatch(context, props.phases, props.catch, pose, props.spin), reading);
  const attitude: IAutoMovieQuaternion =
    entry.pose.root?.rotation ?? humanPostureHeading(pose);
  const angular: IAutoMovieVector3 =
    props.spin === undefined
      ? { x: 0, y: 0, z: 0 }
      : AutoMovieEngineQuaternion.rotateVector(
          attitude,
          AutoMovieEngineVector3.scale(props.spin, (2 * Math.PI) / end),
        );
  const rate: number = AutoMovieEngineVector3.length(angular);
  const turn: ((degrees: number) => IAutoMovieQuaternion) | undefined =
    rate === 0
      ? undefined
      : AutoMovieEngineQuaternion.prepareAxisAngle(
          AutoMovieEngineVector3.scale(angular, 1 / rate),
        );
  const centre: IAutoMovieVector3 =
    turn === undefined
      ? pose.root
      : AutoMovieEngineKinematics.prepareResolveAutoMovieCenterOfMassPlace(
          body.massModel,
        )(
          preparePoseBones(body)(
            prepareResolveHumanPosture(body)(pose).pose,
          ),
        );
  const lever: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    centre,
    pose.root,
  );
  const velocity: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    entry.velocity.linear,
    AutoMovieEngineVector3.cross(angular, lever),
  );
  const at: ReturnType<typeof AutoMovieEngineAir.prepareProjectile> =
    AutoMovieEngineAir.prepareProjectile({
      origin: centre,
      velocity,
      gravity: { x: 0, y: 0, z: 0 },
    });
  const degreesPerSecond: number = rate / AutoMovieEngineQuaternion.DEG2RAD;
  const value: IAutoMovieMotionHumanPreparedPart = prepareHumanPlan({
    end,
    events: [],
    contacts: [],
    hands: ["left", "right"],
    base: entry.base,
    posture(t): IAutoMovieMotionHumanPosture {
      if (t === 0) return pose;
      const { position } = at(t);
      if (turn === undefined) return { ...pose, root: position };
      const rotation: IAutoMovieQuaternion = turn(degreesPerSecond * t);
      return {
        ...pose,
        root: AutoMovieEngineVector3.subtract(position, lever),
        rotation: { about: position, turn: rotation },
      };
    },
  });
  return { ...reading, value };
}
