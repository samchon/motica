import {
  AutoMovieEngineAir,
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineGravity,
  AutoMovieEngineKinematics,
  AutoMovieEngineMotionAirborneRotation,
  AutoMovieEngineMotionAirborneTakeoff,
  type AutoMovieEngineMotionKeyCurve,
  AutoMovieEngineMotionSampling,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieHumanoidSurfaces,
  IAutoMovieIntegrateAirborneRotation,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanExerciseKey,
  IAutoMovieMotionHumanFlight,
  IAutoMovieMotionHumanPosture,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieTrajectoryIntegrationError,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { humanPostureHeading } from "../body-kinematics/humanPostureHeading";
import { humanPostureHeadingAngles } from "../body-kinematics/humanPostureHeadingAngles";
import { prepareAssembleHumanPosture } from "../body-kinematics/prepareAssembleHumanPosture";
import { prepareHumanFloorRest } from "../body-kinematics/prepareHumanFloorRest";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareExerciseKeyFrom } from "../exercise-keys/prepareExerciseKeyFrom";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { prepareHumanShapeBlend } from "../pose-shape-blend/prepareHumanShapeBlend";
import { prepareReadPreparedVector } from "../prepared-track-sampling/prepareReadPreparedVector";
import { prepareHumanCurve } from "../prepared-tracks/prepareHumanCurve";
import { prepareHumanBeneath } from "../reference-frames/prepareHumanBeneath";
import { FLIGHT_ROTATION_SHAPES } from "./FLIGHT_ROTATION_SHAPES";
import { FLIGHT_ROTATION_SIDEWAYS } from "./FLIGHT_ROTATION_SIDEWAYS";
import { FLIGHT_ROTATION_SOMERSAULT } from "./FLIGHT_ROTATION_SOMERSAULT";
import { FLIGHT_ROTATION_TWIST } from "./FLIGHT_ROTATION_TWIST";
import type { IFlightRotationTurn } from "./IFlightRotationTurn";
import type { IFlightRotationWindow } from "./IFlightRotationWindow";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/**
 * Shoot the joint-dependent take-off with the existing Yeadon, Atha and Hales
 * (1990), doi:10.1016/0021-9290(90)90372-A, Engine solvers. Playback shares
 * the judged angular trajectory and the prepared centre-of-mass curve.
 *
 * The flight leaves from the posture beneath its window's start, or, measured
 * without a window, beneath the stated release, so a measure over the same
 * take-off part reads the geometry `rotate` flies from.
 */
export function prepareHumanFlightRotation(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanFlight.IMeasureRotate,
  purpose: "measure" | "play",
  window?: IFlightRotationWindow,
): IAutoMovieResult<IFlightRotationTurn, IAutoMovieMotionError, IFlightRotationTurn | null> {
  const { body }: IAutoMovieMotionHumanActionContext = context;
  const start: number = window?.start ?? props.release ?? 0;
  const release: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("release", start, {
    kind: "range", minimum: 0, maximum: null, unit: "s",
  });
  if (!release.success) return release;
  const entered: IAutoMovieResult<IAutoMovieMotionHumanPosture, IAutoMovieMotionError, null> =
    readHumanValidation(context, (): IAutoMovieMotionHumanPosture =>
      prepareHumanBeneath(context)(start), start,
    );
  if (!entered.success) return entered;
  const entry: IAutoMovieMotionHumanPosture = entered.value;
  const { velocity }: IAutoMovieMotionHumanFlight.IMeasureRotate = props;
  const g: number = AutoMovieEngineGravity.STANDARD;
  const targetOf: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAtResult>> | undefined =
    props.land === undefined
      ? undefined
      : AutoMovieMotionHumanFrame.prepareAtResult(context, { target: props.land })(start);
  if (targetOf?.success === false) return targetOf;
  const target: IAutoMovieVector3 | undefined = targetOf?.value.position;

  const assemble: ReturnType<typeof prepareAssembleHumanPosture> =
    prepareAssembleHumanPosture(body);
  const bonesAt: ReturnType<typeof preparePoseBones> = preparePoseBones(body);
  const flat: IAutoMovieMotionHumanPosture = {
    ...entry,
    root: { x: 0, y: 0, z: 0 },
    yaw: 0,
    pitch: 0,
    roll: 0,
  };
  const first: IAutoMovieResolvedBones = bonesAt(assemble(flat).pose);
  const firstCentre: IAutoMovieVector3 =
    AutoMovieEngineKinematics.prepareResolveAutoMovieCenterOfMassPlace(
      body.massModel,
    )(first);
  const q0: IAutoMovieQuaternion = humanPostureHeading(entry);
  const origin: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    entry.root,
    AutoMovieEngineQuaternion.rotateVector(q0, firstCentre),
  );
  const twist: number = props.twists ?? 0;
  const frame: IAutoMovieQuaternion | undefined =
    props.axis === "sagittal" ? FLIGHT_ROTATION_SIDEWAYS : undefined;
  // The endpoint shape reopens into the launch joints. Its terminal
  // attitude determines the chosen bearing height relative to the centre.
  const rest = target !== undefined && props.landing === "body" ? prepareHumanFloorRest(body) : undefined;
  const lower: ((orientation: IAutoMovieQuaternion) => number) | undefined =
    target === undefined
      ? undefined
      : rest === undefined
        ? prepareLowerFoot()
        : (orientation: IAutoMovieQuaternion): number => {
            const posed: ReturnType<typeof rest> =
              rest({ ...flat, ...humanPostureHeadingAngles(orientation), limbs: {} });
            return -posed.floor - AutoMovieEngineQuaternion.rotateVector(orientation, firstCentre).y;
          };
  const drop: number =
    target === undefined ? 0 : origin.y - target.y + lower!(requested());
  const discriminant: number = velocity.y ** 2 + 2 * g * drop;
  if (discriminant < 0) return withContactWarnings(refuseLanding(discriminant, start, target ?? origin), targetOf);
  const landingSpeed: number = Math.sqrt(discriminant);
  const duration: number = velocity.y < 0 && drop > 0
    ? (2 * drop) / (landingSpeed - velocity.y)
    : (velocity.y + landingSpeed) / g;
  if (duration <= 0) return withContactWarnings(refuseLanding(duration, start, target ?? origin), targetOf);
  const end: number = window?.end ?? start + duration;
  const expected: number = start + duration;
  if (Math.abs(end - expected) > 16 * Number.EPSILON * Math.max(1, end, expected))
    return withContactWarnings(refuseHumanMotion({
      kind: "parameter",
      axis: "end",
      value: end,
      feasible: { kind: "range", minimum: expected, maximum: expected, unit: "s" },
      reason: "the rotation window must end at the ballistic touchdown second",
      fix: "use the duration returned by measureRotate",
    }, context.offset + end), targetOf);
  const closed: number = window?.closed ?? start + duration / 5;
  const open: number = window?.open ?? end - duration / 5;
  const close: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("closed", closed, {
    kind: "range", minimum: start, maximum: end, unit: "s", open: "both",
  });
  if (!close.success) return withContactWarnings(close, targetOf);
  const reopen: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("open", open, {
    kind: "range", minimum: closed, maximum: end, unit: "s", open: "maximum",
  });
  if (!reopen.success) return withContactWarnings(reopen, targetOf);

  const apex: number = Math.max(0, Math.min(duration, velocity.y / g));
  const projectile: ReturnType<typeof AutoMovieEngineAir.prepareProjectile> =
    AutoMovieEngineAir.prepareProjectile({
      origin,
      velocity: { ...velocity },
      gravity: { x: 0, y: -g, z: 0 },
    });
  const joints: (time: number) => IAutoMovieMotionHumanPosture["joints"] =
    prepareJoints();
  const initial: IAutoMovieIntegrateAirborneRotation.IHistory | undefined =
    props.shape === "straight"
      ? AutoMovieEngineMotionAirborneRotation.prepareFixed(
          body.massModel,
          body.skeleton,
          first,
          { start, end },
        )
      : undefined;
  const intervalCount: number = Math.max(4, Math.ceil(duration * 120));
  if (!Number.isSafeInteger(intervalCount)) return withContactWarnings(refuseHumanMotion({
    kind: "parameter", axis: "duration", value: duration,
    reason: "the turning flight has no representable pose sample count",
    fix: "shorten the ballistic flight",
  }, context.offset + start, origin), targetOf);
  const step: number = (end - start) / intervalCount;
  const centres: IAutoMovieVector3[] = [];
  const history: IAutoMovieIntegrateAirborneRotation.IHistory = initial ??
    AutoMovieEngineMotionAirborneRotation.prepareTabulated(
      body.massModel,
      (time: number): IAutoMovieResolvedBones =>
        time === start || time === end || props.shape === "straight"
          ? first
          : bonesAt(assemble({ ...flat, joints: joints(time) }).pose),
      { start, end, step },
      purpose === "measure"
        ? undefined
        : (index: number, centre: IAutoMovieVector3): void => {
            centres[index] = centre;
          },
    );
  const solution: ReturnType<typeof AutoMovieEngineMotionAirborneTakeoff.prepareSolve> =
    AutoMovieEngineMotionAirborneTakeoff.prepareSolve({
      history,
      start,
      end,
      q0,
      ...(frame === undefined ? {} : { frame }),
      somersault: props.somersaults,
      twist,
      tolerance: (AutoMovieEngineFilmTolerance.REFINEMENT_ANGLE * Math.PI) / 180,
    });
  const candidate: typeof solution.value = solution.value;
  const centre: (time: number) => IAutoMovieVector3 =
    centres.length === 0
      ? (): IAutoMovieVector3 => firstCentre
      : prepareReadPreparedVector(
          prepareHumanCurve({
            type: "vector",
            keys: centres.map((value: IAutoMovieVector3, i: number): AutoMovieEngineMotionKeyCurve.IVectorKey => ({
              time: i === centres.length - 1 ? end : start + i * step,
              type: "pass",
              value,
            })),
          }),
        );
  const value: IFlightRotationTurn = {
    measure: {
      duration,
      momentum: AutoMovieEngineVector3.length(candidate.momentum),
      apex: velocity.y * apex - (g / 2) * apex ** 2,
    },
    closed,
    apex: start + apex,
    open,
    end: candidate.flight.end,
    read: (time: number): IAutoMovieMotionHumanPosture => {
      const orientation: IAutoMovieQuaternion = candidate.flight.orientation(time);
      return {
        ...humanPostureHeadingAngles(orientation),
        root: AutoMovieEngineVector3.subtract(
          projectile(time - start).position,
          AutoMovieEngineQuaternion.rotateVector(orientation, centre(time)),
        ),
        joints: joints(time),
        limbs: {},
      };
    },
  };
  function finding(source: IAutoMovieTrajectoryIntegrationError): IAutoMovieMotionError {
    return toHumanMotionError({
      kind: "reach", axis: "rotation", value: source.time, reason: source.reason, fix: source.fix, source,
    }, context.offset + source.time, value.read(source.time).root, source.severity);
  }
  const warnings: IAutoMovieMotionError[] = [
    ...(targetOf?.warnings ?? []),
    ...(solution.warnings?.map(finding) ?? []),
  ];
  const notices: Pick<ReturnType<typeof prepareHumanFlightRotation>, "warnings"> =
    warnings.length === 0 ? {} : { warnings };
  if (!solution.success) return {
    success: false,
    value: value.end > start ? value : null,
    errors: solution.errors.map(finding),
    ...notices,
  };
  if (!solution.value.met) {
    const { residual } = solution.value;
    const refusal = refuseHumanMotion({
      kind: "parameter",
      axis: Math.abs(residual.twist) > Math.abs(residual.somersault) ? "twists" : "somersaults",
      value: [props.somersaults, twist],
      reason: "the take-off solver could not reach the requested terminal attitude",
      fix: "reduce the turns or increase the flight duration",
    }, context.offset + end, value.read(end).root);
    return { ...refusal, value, ...notices };
  }
  if (target !== undefined) {
    const arrived: IAutoMovieVector3 = projectile(duration).position;
    const orientation: IAutoMovieQuaternion = candidate.flight.orientation(end);
    const height: number = arrived.y + lower!(orientation) - target.y;
    const miss: number = props.landingPlacement === "height" ? Math.abs(height) : frameMiss(arrived, orientation, target, height);
    if (miss > AutoMovieEngineFilmTolerance.SITE)
      return { ...refuseLanding(miss, end, value.read(end).root), value, ...notices };
  }
  return { success: true, value, ...notices };

  function frameMiss(
    arrived: IAutoMovieVector3,
    orientation: IAutoMovieQuaternion,
    destination: IAutoMovieVector3,
    height: number,
  ): number {
    const terminal: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      arrived,
      AutoMovieEngineQuaternion.rotateVector(orientation, firstCentre),
    );
    return Math.hypot(terminal.x - destination.x, height, terminal.z - destination.z);
  }

  function requested(): IAutoMovieQuaternion {
    const multiply: typeof AutoMovieEngineQuaternion.multiply =
      AutoMovieEngineQuaternion.multiply;
    const turn: IAutoMovieQuaternion = multiply(
      FLIGHT_ROTATION_SOMERSAULT(360 * props.somersaults),
      FLIGHT_ROTATION_TWIST(360 * twist),
    );
    return multiply(
      q0,
      frame === undefined
        ? turn
        : multiply(
            multiply(frame, turn),
            AutoMovieEngineQuaternion.inverse(frame),
          ),
    );
  }

  function prepareLowerFoot(): (orientation: IAutoMovieQuaternion) => number {
    // The ball and heel are the same material points checked by the landing
    // law. A raised heel must not put the neutral ankle height on the floor.
    const sole: IAutoMovieVector3[] = (["ballLeft", "heelLeft", "ballRight", "heelRight"] as const)
      .map((name): IAutoMovieVector3 => {
        const socket: IAutoMovieHumanoidSurfaces.IFrame = body.surfaces.sockets[name];
        const point: IAutoMovieVector3 =
          AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(socket)(first[AutoMovieEngineBoneIndex[socket.bone]]!);
        return AutoMovieEngineVector3.subtract(point, firstCentre);
      });
    return (orientation: IAutoMovieQuaternion): number =>
      Math.min(...sole.map((point: IAutoMovieVector3): number =>
        AutoMovieEngineQuaternion.rotateVector(orientation, point).y,
      ));
  }

  function prepareJoints(): (time: number) => IAutoMovieMotionHumanPosture["joints"] {
    if (props.shape === "straight") return () => ({ ...entry.joints });
    const key: ReturnType<typeof prepareExerciseKeyFrom> = prepareExerciseKeyFrom(
      body,
    );
    const shape: IAutoMovieMotionHumanExerciseKey.IKey = props.shape === "arch"
      // AutoMovie eb9a001caed3a263b994c92a27c0cd49d8ac988f,
      // sport/internal/AutoMovieMotionHumanHighJump.ts, arched.
      ? key({ spine: [-25, 0, 0], chest: [-20, 0, 0], neck: -30 },
          { hip: -20, knee: 80, ankle: -20, shoulder: 10, raise: 15, elbow: 20 })
      : key({}, FLIGHT_ROTATION_SHAPES[props.shape]);
    const blend: ReturnType<typeof prepareHumanShapeBlend> =
      prepareHumanShapeBlend(entry.joints, {
        ...entry.joints,
        ...shape.joints,
      });
    const { share }: AutoMovieEngineMotionSampling.IMinimumJerk =
      AutoMovieEngineMotionSampling.prepareMinimumJerk();
    const closingRate: number = 1 / (closed - start);
    const openingRate: number = 1 / (end - open);
    return (time: number): IAutoMovieMotionHumanPosture["joints"] =>
      blend(
        time < closed
          ? share((time - start) * closingRate)
          : time <= open
            ? 1
            : share((end - time) * openingRate),
      );
  }

  function refuseLanding(value: number, time: number, point: IAutoMovieVector3): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
    return refuseHumanMotion({
      kind: "reach",
      axis: "land",
      value,
      reason: "the turning flight has no descending arrival at its landing target",
      fix: "choose a landing on the ballistic path or change the take-off velocity",
    }, context.offset + time, point);
  }
}
