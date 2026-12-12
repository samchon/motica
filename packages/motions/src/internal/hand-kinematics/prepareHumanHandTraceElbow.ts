import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineRomTolerance,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanReach,
  IAutoMoviePose,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
  IAutoMovieSwivelSeed,
  IAutoMovieVector3,
  IAutoMovieMotionError,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanBend } from "../../authoring/AutoMovieMotionHumanBend";
import { locateHumanBend } from "../bend-search/locateHumanBend";
import { prepareFitHumanLimb } from "../arm-pose-planning/prepareFitHumanLimb";
import { HUMAN_ARM_TRAJECTORY_DEPTH } from "../body-kinematics/HUMAN_ARM_TRAJECTORY_DEPTH";
import { prepareAssembleHumanPosture } from "../body-kinematics/prepareAssembleHumanPosture";
import { prepareHumanJointRom } from "../body-kinematics/prepareHumanJointRom";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareArm as autoMovieMotionHumanAuditTanglePrepareArm } from "../collider-audit/auto-movie-motion-human-audit-tangle/prepareArm";
import { preparePoint as humanHandPreparePoint } from "../hand-placement/human-hand/preparePoint";
import { prepareLiveHumanFrame } from "../reference-frames/prepareLiveHumanFrame";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Bind an explicit elbow rule to the wrist and hand surface Trace displays.
 *
 * The material point is a position constraint and the elbow has its own
 * ranking, as in Drake InverseKinematics AddPositionConstraint and
 * AddPositionCost. The prepared limb closure supplies the pose to measure.
 */
export function prepareHumanHandTraceElbow(
  context: IAutoMovieMotionHumanActionContext,
  side: AutoMovieHumanSide,
  surface: IAutoMovieMotionHumanHand.Surface,
  rule: IAutoMovieMotionHumanReach.IElbow,
): (posture: IAutoMovieMotionHumanPosture, time: number) => IAutoMovieResult<ITraceElbowAt, IAutoMovieMotionError, null> {
  const { body } = context;
  const limb = `${side}Arm` as const;
  const chain = body.chains[limb]!.chain;
  const fitWrist: ReturnType<typeof prepareFitHumanLimb> = prepareFitHumanLimb(body, limb);
  const upper: number = AutoMovieEngineBoneIndex[chain.upper];
  const lower: number = AutoMovieEngineBoneIndex[chain.lower];
  const hand: number = AutoMovieEngineBoneIndex[chain.effector];
  const assemble = prepareAssembleHumanPosture(body);
  const bonesOf = preparePoseBones(body);
  const pointOf = humanHandPreparePoint(body, side, surface);
  const outside = prepareHumanJointRom(body);
  const ranges = [chain.upper, chain.lower, chain.effector].map(
    (bone) => [bone, outside(bone)] as const,
  );
  const collisionBones = body.tangle.parts.map(({ bone }) => bone);
  const tangle = autoMovieMotionHumanAuditTanglePrepareArm(body, side, {
    segments: collisionBones,
    obstacles: collisionBones,
    allowance: HUMAN_ARM_TRAJECTORY_DEPTH,
  });
  const fixed = { body, side };
  const preset = rule.type === "preset"
    ? AutoMovieMotionHumanBend.prepareArm(body, side, rule.preset)
    : undefined;
  const pole = rule.type === "pole"
    ? prepareLiveHumanFrame(context, rule.target)
    : undefined;
  const strain = rule.type === "strain"
    ? AutoMovieMotionHumanBend.prepareSolveAt(fixed)
    : undefined;
  const level = rule.type === "level"
    ? AutoMovieMotionHumanBend.prepareLevel(fixed)
    : rule.type === "forearmLevel"
      ? AutoMovieMotionHumanBend.prepareForearmLevel(fixed)
      : undefined;
  function read(laid: IAutoMovieMotionHumanPosture): ITraceArmRead {
    const bones: IAutoMovieResolvedBones = bonesOf(assemble(laid).pose);
    const wrist = bones[hand]!;
    return {
      bones,
      point: pointOf(bones),
      wrist: { position: wrist.worldPosition, rotation: wrist.worldRotation },
    };
  }
  return (
    posture: IAutoMovieMotionHumanPosture,
    time: number,
  ): IAutoMovieResult<ITraceElbowAt, IAutoMovieMotionError, null> => {
    const placed: ReturnType<NonNullable<typeof pole>["at"]> | undefined =
      pole?.at((): IAutoMovieMotionHumanPosture => posture, time);
    if (placed?.success === false) return placed;
    const hint: IAutoMovieVector3 | undefined =
      preset?.(posture) ?? placed?.value.position;
    const rank: ReturnType<NonNullable<typeof strain>> | undefined = strain?.({ posture });
    function bend({ position, rotation }: IAutoMovieRigidTransform): ReturnType<typeof locateHumanBend> {
      if (hint !== undefined) return { success: true, value: hint };
      return locateHumanBend(rank?.({ point: position, rotation }) ??
        level!({ posture, point: position, rotation }), context, time, position);
    }
    return { success: true, ...(placed?.warnings === undefined ? {} : { warnings: placed.warnings }), value: {
      bend,
      fit(
        pose: IAutoMoviePose,
        wrist: IAutoMovieRigidTransform,
        branch: number | undefined,
        lay: (seed: IAutoMovieSwivelSeed) => IAutoMovieMotionHumanPosture,
      ): IAutoMovieResult<ITraceArmTrial, IAutoMovieMotionError, null> {
        const desired: IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null> = bend(wrist);
        if (!desired.success) return desired;
        const trial: ReturnType<typeof at> = at(desired.value);
        if (!trial.success || hint !== undefined) return withContactWarnings(trial, desired);
        // A projected hand can give way in rotation. Refit the elbow under
        // the attained turn before the caller measures the material point.
        const reached: IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null> = bend({
          position: wrist.position,
          rotation: trial.value.shown.wrist.rotation,
        });
        if (!reached.success) return withContactWarnings(reached, desired, trial);
        return AutoMovieEngineVector3.distance(desired.value, reached.value) >
          AutoMovieEngineFilmTolerance.REFINEMENT / 2
          ? withContactWarnings(at(reached.value), desired, trial, reached)
          : withContactWarnings({ success: true, value: trial.value }, desired, trial, reached);

        function at(bend: IAutoMovieVector3): IAutoMovieResult<ITraceArmTrial, IAutoMovieMotionError, null> {
          context.work?.({
            kind: "fit",
            operation: "fitHumanLimb",
            command: "AutoMovieMotionHumanTrace.along",
          });
          const fitted: ReturnType<typeof fitWrist> = fitWrist(
            pose,
            { point: wrist.position, rotation: wrist.rotation, bend, elbow: "placed" },
            [],
            undefined, undefined, context.offset + time,
          );
          if (!fitted.success) return fitted;
          const seed: IAutoMovieSwivelSeed | null = fitted.value.seed;
          if (seed === null || (branch !== undefined && seed.branch !== branch))
            return withContactWarnings(refuseHumanMotion({
              performer: context.subject,
              kind: "reach",
              axis: "elbow",
              value: time,
              reason: `the fitted ${limb} leaves its hinged branch at ${time.toFixed(4)} s`,
              fix: "move the course so one elbow branch can follow it",
            }, context.offset + time, wrist.position), fitted);
          const laid: IAutoMovieMotionHumanPosture = lay(seed);
          return { ...fitted, value: { seed, laid, shown: read(laid) } };
        }
      },
      read,
      problem(
        laid: IAutoMovieMotionHumanPosture,
        { bones, wrist }: ITraceArmRead,
      ): IAutoMovieResult<string | readonly IAutoMovieMotionError[] | undefined, IAutoMovieMotionError, null> {
        if (ranges.some(([bone, range]) =>
          range(laid.joints[bone]!) > AutoMovieEngineRomTolerance,
        ))
          return { success: true, value: "a displayed joint leaves its range of motion" };
        const shoulder: IAutoMovieVector3 = bones[upper]!.worldPosition;
        const elbow: IAutoMovieVector3 = bones[lower]!.worldPosition;
        let gap: number;
        let warnings: readonly IAutoMovieMotionError[] | undefined;
        if (hint !== undefined)
          gap = poleGap(shoulder, wrist.position, elbow, hint);
        else {
          const placed: IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null> = bend(wrist);
          if (!placed.success) {
            if (placed.errors.some(({ kind }: IAutoMovieMotionError): boolean => kind !== "reach")) return placed;
            // The caller can refine an intermediate pose before refusing the course.
            return withContactWarnings({ success: true, value: placed.errors }, placed);
          }
          warnings = placed.warnings;
          gap = AutoMovieEngineVector3.distance(elbow, placed.value);
        }
        if (gap > AutoMovieEngineFilmTolerance.REFINEMENT)
          return { success: true, value: `the displayed elbow misses the ${rule.type} rule by ${(gap * 1000).toFixed(3)} mm`, ...(warnings === undefined ? {} : { warnings }) };
        if (tangle(bones) > 0) return { success: true, value: "the displayed arm crosses the body's clearance", ...(warnings === undefined ? {} : { warnings }) };
        return { success: true, value: undefined, ...(warnings === undefined ? {} : { warnings }) };
      },
    } };
  };
}

interface ITraceArmRead {
  bones: IAutoMovieResolvedBones;
  point: IAutoMovieVector3;
  wrist: IAutoMovieRigidTransform;
}

interface ITraceElbowAt {
  bend: (wrist: IAutoMovieRigidTransform) => ReturnType<typeof locateHumanBend>;
  fit: (
    pose: IAutoMoviePose,
    wrist: IAutoMovieRigidTransform,
    branch: number | undefined,
    lay: (seed: IAutoMovieSwivelSeed) => IAutoMovieMotionHumanPosture,
  ) => IAutoMovieResult<ITraceArmTrial, IAutoMovieMotionError, null>;
  read: (laid: IAutoMovieMotionHumanPosture) => ITraceArmRead;
  problem: (laid: IAutoMovieMotionHumanPosture, shown: ITraceArmRead) => IAutoMovieResult<string | readonly IAutoMovieMotionError[] | undefined, IAutoMovieMotionError, null>;
}

interface ITraceArmTrial {
  seed: IAutoMovieSwivelSeed;
  laid: IAutoMovieMotionHumanPosture;
  shown: ITraceArmRead;
}

/**
 * Distance on the displayed elbow circle to the directed pole plane.
 *
 * The target line and pole determine the plane as in ozz-animation
 * 744eb9d, src/animation/runtime/ik_two_bone_job.cc. Projecting both radial
 * directions also distinguishes an elbow on the opposite side of the plane.
 */
function poleGap(
  shoulder: IAutoMovieVector3,
  wrist: IAutoMovieVector3,
  elbow: IAutoMovieVector3,
  pole: IAutoMovieVector3,
): number {
  const line: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    wrist,
    shoulder,
  );
  if (AutoMovieEngineVector3.length(line) <= Number.EPSILON) return Infinity;
  const axis: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(line);
  const fromElbow: IAutoMovieVector3 = radial(elbow);
  const fromPole: IAutoMovieVector3 = radial(pole);
  const radius: number = AutoMovieEngineVector3.length(fromElbow);
  const lever: number = AutoMovieEngineVector3.length(fromPole);
  if (lever <= Number.EPSILON) return Infinity;
  return AutoMovieEngineVector3.distance(
    fromElbow,
    AutoMovieEngineVector3.scale(fromPole, radius / lever),
  );

  function radial(point: IAutoMovieVector3): IAutoMovieVector3 {
    const offset: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      point,
      shoulder,
    );
    return AutoMovieEngineVector3.addScaled(
      offset,
      axis,
      -AutoMovieEngineVector3.dot(offset, axis),
    );
  }
}
