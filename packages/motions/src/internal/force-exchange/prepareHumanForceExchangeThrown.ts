import {
  AutoMovieEngineGravity,
  AutoMovieEngineKinematics,
  AutoMovieEngineMotionAirborneRotation,
  AutoMovieEngineMotionTrajectory,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieIntegrateAirborneRotation,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanForce,
  IAutoMovieMotionHumanPerformerReader,
  IAutoMovieMotionHumanPosture,
  IAutoMovieQuaternion,
  IAutoMovieResolveCenterOfMass,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieTrajectoryIntegrationError,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanPostureHeading } from "../body-kinematics/humanPostureHeading";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareResolveHumanPosture } from "../body-kinematics/prepareResolveHumanPosture";
import type { IHumanForceExchangeAnswer } from "./IHumanForceExchangeAnswer";
import type { IHumanForceExchangeSwing } from "./IHumanForceExchangeSwing";
import type { IHumanForceExchangeSwingState } from "./IHumanForceExchangeSwingState";
import type { IHumanForceExchangeThrow } from "./IHumanForceExchangeThrow";
import { applyForceExchange } from "./applyForceExchange";
import { forceExchangeComponent } from "./forceExchangeComponent";
import { prepareForceExchangeLowest } from "./prepareForceExchangeLowest";
import { prepareForceExchangePath } from "./prepareForceExchangePath";
import { prepareForceExchangeTurnAt } from "./prepareForceExchangeTurnAt";
import { prepareForceExchangeTurnIn } from "./prepareForceExchangeTurnIn";
import { prepareHumanForceExchangeFrozen } from "./prepareHumanForceExchangeFrozen";
import { prepareHumanForceExchangeSite } from "./prepareHumanForceExchangeSite";
import { prepareHumanForceExchangeSwing } from "./prepareHumanForceExchangeSwing";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/**
 * A drawn body's throw over a thrower's fulcrum from its break.
 *
 * Refuses with `participant` on `fulcrum` when the thrower is not placed at
 * the break, and with `parameter` on `outcome` when the swing stops before
 * the vertical.
 */
export function prepareHumanForceExchangeThrown(
  context: IAutoMovieMotionHumanActionContext,
  answered: IHumanForceExchangeAnswer,
  props: IAutoMovieMotionHumanForce.IFulcrum,
  actionStart: number,
): IAutoMovieResult<IHumanForceExchangeThrow, IAutoMovieMotionError, IHumanForceExchangeThrow | null> {
  const body: IAutoMovieMotionHumanBody = context.body;
  const model: IAutoMovieResolveCenterOfMass.IModel = answered.stance.model;
  const direction: IAutoMovieVector3 = answered.direction;
  const broken: number = answered.broken;
  const thrower: IAutoMovieMotionHumanPerformerReader = context.performer(
    props.by,
  );
  const frozen: IAutoMovieMotionHumanPosture = prepareHumanForceExchangeFrozen(
    body,
  )(answered.move(context.entry.posture, broken));
  const point: IAutoMovieVector3 = prepareHumanForceExchangeSite(thrower.body, {
    type: "region",
    region: props.fulcrum,
  })(thrower.prepareBones()(context.offset + actionStart + broken));

  // The swing's plane holds the vertical and the pull; its axis turns the
  // vertical toward the pull.
  const up: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };
  const axis: IAutoMovieVector3 = AutoMovieEngineVector3.cross(up, direction);
  const resolve: ReturnType<typeof prepareResolveHumanPosture> =
    prepareResolveHumanPosture(body);
  const read: ReturnType<typeof preparePoseBones> = preparePoseBones(body);
  const shape: IAutoMovieResolvedBones = read(resolve(frozen).pose);
  const centre: IAutoMovieVector3 =
    AutoMovieEngineKinematics.prepareResolveAutoMovieCenterOfMassPlace(model)(
      shape,
    );
  const r: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(centre, point);
  const radius: number = Math.hypot(
    AutoMovieEngineVector3.dot(r, direction),
    AutoMovieEngineVector3.dot(r, up),
  );
  const start: number = Math.atan2(
    AutoMovieEngineVector3.dot(r, direction),
    AutoMovieEngineVector3.dot(r, up),
  );
  const tangent: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    AutoMovieEngineVector3.scale(direction, Math.cos(start)),
    AutoMovieEngineVector3.scale(up, -Math.sin(start)),
  );
  const tensor: number[][] =
    AutoMovieEngineKinematics.prepareResolveAutoMovieMomentumInertia(model)(
      shape,
    );
  const about: number = [0, 1, 2].reduce(
    (s: number, i: number): number =>
      s +
      [0, 1, 2].reduce(
        (row: number, j: number): number =>
          row + forceExchangeComponent(axis, i) * tensor[i]![j]! * forceExchangeComponent(axis, j),
        0,
      ),
    0,
  );
  const rate0: number =
    (answered.speed * AutoMovieEngineVector3.dot(direction, tangent)) / radius;
  const swing: IHumanForceExchangeSwing | null = prepareHumanForceExchangeSwing({
    mass: model.mass,
    inertia: about,
    radius,
    angle: start,
    rate: rate0,
    // A horizontal pull at the grips turns the body about the fulcrum by its
    // force times the grips' height above it.
    torque: answered.force * (answered.grip - point.y),
    end: answered.span - (broken - answered.onset),
  });
  if (swing === null)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "outcome",
      value: "drawn",
      feasible: null,
      reason: `the momentum the pull left does not carry the body over ${props.by}'s ${props.fulcrum}: at the break the centre stands ${(centre.y - point.y).toFixed(3)} m above the fulcrum and ${AutoMovieEngineVector3.dot(r, direction).toFixed(3)} m along the pull, ${((start * 180) / Math.PI).toFixed(1)} degrees from its vertical, turning at ${rate0.toFixed(3)} rad/s`,
      fix: "pull harder, or bring the fulcrum under the body's centre",
    }, context.offset + broken, point);
  const turnAt: (angle: number) => IAutoMovieQuaternion = prepareForceExchangeTurnAt(
    axis,
    start,
  );
  const state: IHumanForceExchangeSwingState = swing.sample(swing.release);
  const turned: IAutoMovieQuaternion = turnAt(state.angle);
  const from: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    point,
    AutoMovieEngineQuaternion.rotateVector(turned, r),
  );
  const velocity: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
    AutoMovieEngineVector3.cross(
      axis,
      AutoMovieEngineQuaternion.rotateVector(turned, r),
    ),
    state.rate,
  );
  const g: number = AutoMovieEngineGravity.STANDARD;

  // The flight lasts at most until the centre itself reaches the floor.
  const fall: number =
    (velocity.y + Math.sqrt(velocity.y * velocity.y + 2 * g * from.y)) / g;
  const path: (flown: number) => IAutoMovieVector3 = prepareForceExchangePath(
    from,
    velocity,
    g,
  );
  const heading: IAutoMovieQuaternion = humanPostureHeading(frozen);
  const inverse: IAutoMovieQuaternion =
    AutoMovieEngineQuaternion.inverse(heading);
  const local: IAutoMovieResolvedBones = read(
    resolve({
      ...frozen,
      root: { x: 0, y: 0, z: 0 },
      yaw: 0,
      pitch: 0,
      roll: 0,
    }).pose,
  );
  const momentum: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
    AutoMovieEngineQuaternion.rotateVector(
      turned,
      applyForceExchange(tensor, axis),
    ),
    state.rate,
  );

  // The rigid flight holds this geometry, every history read on the same
  // resolved bone frames.
  const end: number = Math.max(
    fall,
    AutoMovieEngineMotionTrajectory.integrateMotionTrajectoryStep(),
  );
  // A history the engine cannot hold fixed over the window is read once at its
  // start, the body being rigid.
  const fixed: IAutoMovieIntegrateAirborneRotation.IHistory | undefined =
    AutoMovieEngineMotionAirborneRotation.prepareFixed(
      model,
      body.skeleton,
      local,
      { start: 0, end },
    );
  const rigid: IAutoMovieIntegrateAirborneRotation.IInstant | undefined =
    fixed === undefined
      ? AutoMovieEngineMotionAirborneRotation.prepareHistory(
          model,
          (): IAutoMovieResolvedBones => local,
        )(0)
      : undefined;
  const rotation: ReturnType<typeof AutoMovieEngineMotionAirborneRotation.prepareIntegrate> =
    AutoMovieEngineMotionAirborneRotation.prepareIntegrate({
      history:
        fixed ?? ((): IAutoMovieIntegrateAirborneRotation.IInstant => rigid!),
      start: 0,
      end,
      q0: AutoMovieEngineQuaternion.normalize(
        AutoMovieEngineQuaternion.multiply(turned, heading),
      ),
      momentum,
    });
  const flight: IAutoMovieIntegrateAirborneRotation.IFlight = rotation.value;
  const turnIn: (flown: number) => IAutoMovieQuaternion = prepareForceExchangeTurnIn(
    flight,
    inverse,
  );

  // The landing: the first step at which the lowest joint reaches the floor.
  const offsets: IAutoMovieVector3[] = shape.flatMap(
    (bone: IAutoMovieResolvedBone | undefined): IAutoMovieVector3[] =>
      bone === undefined
        ? []
        : [AutoMovieEngineVector3.subtract(bone.worldPosition, centre)],
  );
  const lowest: (flown: number) => number = prepareForceExchangeLowest(
    offsets,
    path,
    turnIn,
  );
  const available: number = Math.min(fall, flight.end);
  let shown: number = available;
  let landed: boolean = false;
  for (
    let flown: number = 0;
    flown <= available;
    flown += AutoMovieEngineMotionTrajectory.integrateMotionTrajectoryStep()
  )
    if (lowest(flown) <= 0) {
      shown = flown;
      landed = true;
      break;
    }
  if (!landed && lowest(available) <= 0) landed = true;
  const flownMost: number = shown;
  const value: IHumanForceExchangeThrow = {
    release: swing.release,
    end: swing.release + shown,
    posture: (t: number): IAutoMovieMotionHumanPosture => {
      if (t < swing.release)
        return {
          ...frozen,
          rotation: {
            about: point,
            turn: turnAt(swing.sample(Math.max(0, t)).angle),
          },
        };
      const flown: number = Math.min(flownMost, t - swing.release);
      const c: IAutoMovieVector3 = path(flown);
      return {
        ...frozen,
        root: AutoMovieEngineVector3.add(
          frozen.root,
          AutoMovieEngineVector3.subtract(c, centre),
        ),
        rotation: { about: c, turn: turnIn(flown) },
      };
    },
  };
  const warnings: IAutoMovieMotionError[] = (rotation.warnings ?? []).map(report);
  const notices: Pick<ReturnType<typeof prepareHumanForceExchangeThrown>, "warnings"> =
    warnings.length === 0 ? {} : { warnings };
  if (rotation.success || landed) return { success: true, value, ...notices };
  return { success: false, value, errors: rotation.errors.map(report), ...notices };

  function report(source: IAutoMovieTrajectoryIntegrationError): IAutoMovieMotionError {
    return toHumanMotionError({
      kind: "reach", axis: "rotation", value: source.time,
      reason: source.reason, fix: source.fix, source,
    }, context.offset + actionStart + broken + swing!.release + source.time, path(source.time), source.severity);
  }
}
