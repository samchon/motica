import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineMotionSampling,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  AutoMovieHumanLimb,
  AutoMovieHumanoidBone,
  AutoMovieHumanoidSocket,
  IAutoMovieHumanLimbGoal,
  IAutoMovieJointPose,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanContactWindowGround,
  IAutoMovieMotionHumanFoot,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMoviePose,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { HUMAN_CHANNEL_ORDER } from "../action-channels/HUMAN_CHANNEL_ORDER";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { prepareHumanFlightIncoming } from "../airborne-motion/prepareHumanFlightIncoming";
import { humanPostureHeading } from "../body-kinematics/humanPostureHeading";
import { prepareAssembleHumanPosture } from "../body-kinematics/prepareAssembleHumanPosture";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareResolveHumanPosture } from "../body-kinematics/prepareResolveHumanPosture";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { UP } from "../reference-frames/UP";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { humanBeneathPosed } from "../reference-frames/humanBeneathPosed";
import { prepareHipJoints } from "../rider-placement/equestrian/prepareHipJoints";
import type { IOneFootRoll } from "./IOneFootRoll";
import type { IOneFootRootCourse } from "./IOneFootRootCourse";
import type { IOneFootSupport } from "./IOneFootSupport";
import { JUMP_PUSH_SPEED_LIMIT } from "./JUMP_PUSH_SPEED_LIMIT";
import { ONE_FOOT_UP_LIMIT } from "./ONE_FOOT_UP_LIMIT";
import { oneFootReachRefusal } from "./oneFootReachRefusal";
import { prepareHumanFlightPushArms } from "./prepareHumanFlightPushArms";
import { prepareHumanFootOffset } from "./prepareHumanFootOffset";
import { prepareHumanPostureShort } from "./prepareHumanPostureShort";
import { prepareOneFootLandingCourse } from "./prepareOneFootLandingCourse";
import { prepareOneFootPushCourse } from "./prepareOneFootPushCourse";
import { prepareOneFootRocker } from "./prepareOneFootRocker";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";

/** Prepare a single displayed support through absorption or ball-pivot push. */
export function prepareHumanFlightOneFootSupport(
  context: IAutoMovieMotionHumanActionContext,
  props: IOneFootSupport,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const { start, end, clockEnd, side, height }: IOneFootSupport = props;
  const { body, entry }: IAutoMovieMotionHumanActionContext = context;
  const takeoff: boolean = props.type === "takeoff";
  const landing: boolean = props.type === "landing";
  const ranges = props.type === "landing" ? [
    ["start", start, 0, clockEnd, "s", undefined],
    ["end", end, start, clockEnd, "s", "minimum"],
    ["depth", props.depth, 0, 130, "deg", undefined],
  ] as const : [
    ["start", start, 0, clockEnd, "s", undefined],
    ["pivot", props.pivot, start, clockEnd, "s", "both"],
    ["end", end, props.pivot, clockEnd, "s", "minimum"],
    ["depth", props.type === "rebound" ? props.depth : undefined, 0, null, "m", "minimum"],
    ["heel", props.heel, 0, 45, "deg", "minimum"],
    ["velocity.y", props.velocity.y, 0, null, "m/s", "minimum"],
  ] as const;
  for (const [axis, value, minimum, maximum, unit, open] of ranges) {
    if (value === undefined) continue;
    const admitted = admitHumanNumericRange(axis, value, {
      kind: "range", minimum, maximum, unit, ...(open === undefined ? {} : { open }),
    });
    if (!admitted.success) return admitted;
  }
  const arrivedAt =
    takeoff ? undefined : prepareHumanFlightIncoming(context, start);
  if (arrivedAt?.success === false) return arrivedAt;
  const incoming = arrivedAt?.value;
  const posture: IAutoMovieMotionHumanPosture =
    incoming?.posture ?? humanBeneathPosed(context.entry.pose, context.entry.posture);
  if (!takeoff && incoming?.motion === undefined && entry.base.kind !== "airborne")
    return withContactWarnings(oneFootReachRefusal("start", start, "touchdown needs a descending displayed approach", context.offset + start, posture.root), arrivedAt);
  const v0: IAutoMovieVector3 = incoming?.motion?.((pose: IAutoMovieMotionHumanPosture): IAutoMovieVector3 => pose.root) ?? entry.velocity.linear;
  if (!takeoff) {
    const descending = admitHumanNumericRange("incoming descent", -v0.y, {
      kind: "range", minimum: 0, maximum: null, unit: "m/s", open: "minimum",
    });
    if (!descending.success) return withContactWarnings(descending, arrivedAt);
  }

  const foot: AutoMovieHumanoidBone = `${side}Foot`;
  const toes: AutoMovieHumanoidBone = `${side}Toes`;
  const knee: AutoMovieHumanoidBone = `${side}LowerLeg`;
  const limb: AutoMovieHumanLimb = `${side}Leg`;
  const suffix: "Left" | "Right" = side === "left" ? "Left" : "Right";
  const free: "Left" | "Right" = side === "left" ? "Right" : "Left";
  const soleSocket: AutoMovieHumanoidSocket = `sole${suffix}`;
  const ballSocket: AutoMovieHumanoidSocket = `ball${suffix}`;
  const plate: readonly AutoMovieHumanoidSocket[] = [
    `heel${suffix}`,
    soleSocket,
    ballSocket,
  ];
  const toeSocket: AutoMovieHumanoidSocket = `toe${suffix}`;
  const freeSole: readonly AutoMovieHumanoidSocket[] = [
    `heel${free}`,
    `ball${free}`,
    `toe${free}`,
  ];
  const assemble: ReturnType<typeof prepareAssembleHumanPosture> = prepareAssembleHumanPosture(
    body,
  );
  const bonesAt: ReturnType<typeof preparePoseBones> = preparePoseBones(body, [
    foot,
    knee,
    ...[...plate, toeSocket, ...freeSole].map((socket) => body.surfaces.sockets[socket].bone),
  ]);
  const admitted: IAutoMoviePose = assemble(posture).pose;
  const shown: IAutoMovieResolvedBones = bonesAt(admitted);
  const ankle: IAutoMovieResolvedBone = shown[AutoMovieEngineBoneIndex[foot]]!;
  const up: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    ankle.worldRotation,
    UP,
  );
  if (up.y < ONE_FOOT_UP_LIMIT)
    return withContactWarnings(oneFootReachRefusal("support", up.y, "the bearing foot must arrive level", context.offset + start, ankle.worldPosition), arrivedAt);
  for (const socket of plate) {
    const shownPoint = point(shown, socket);
    const clearance: number = shownPoint.y - height;
    if (Math.abs(clearance) > AutoMovieEngineFilmTolerance.SITE)
      return withContactWarnings(oneFootReachRefusal(socket, clearance, "the displayed foot must arrive on its declared plane", context.offset + start, shownPoint), arrivedAt);
  }

  const toe: IAutoMovieJointPose | undefined = admitted.joints.find(
    (joint: IAutoMovieJointPose): boolean => joint.bone === toes,
  );
  const angles: readonly [number, number, number] = [
    toe?.flexion ?? 0,
    toe?.abduction ?? 0,
    toe?.twist ?? 0,
  ];
  const sole: IAutoMovieVector3 = prepareHumanFootOffset(body, side, "sole")(
    angles[0],
  );
  const arrived: IAutoMovieVector3 = point(shown, soleSocket);
  const target: IAutoMovieRigidTransform | undefined = props.type === "landing"
    ? props.target
    : undefined;
  if (target !== undefined && (
    AutoMovieEngineVector3.distance(target.position, arrived) > AutoMovieEngineFilmTolerance.SITE ||
    AutoMovieEngineQuaternion.angle(target.rotation, ankle.worldRotation) * 180 / Math.PI > AutoMovieEngineFilmTolerance.SITE_ATTITUDE ||
    AutoMovieEngineQuaternion.rotateVector(target.rotation, UP).y < ONE_FOOT_UP_LIMIT
  ))
    return withContactWarnings(oneFootReachRefusal("target", target.position, "the displayed sole must meet its fixed, level landing target", context.offset + start, arrived), arrivedAt);
  const fixedSole: IAutoMovieVector3 = target?.position ?? (landing ? { ...arrived, y: height } : arrived);
  const rotation: IAutoMovieRigidTransform["rotation"] = target?.rotation ?? ankle.worldRotation;
  const flat: IAutoMovieMotionHumanFoot.IPlacement = !landing
    ? { ankle: ankle.worldPosition, rotation: ankle.worldRotation }
    : {
        ankle: AutoMovieEngineVector3.subtract(
          fixedSole,
          AutoMovieEngineQuaternion.rotateVector(rotation, sole),
        ),
        rotation,
      };
  const fixedBall: IAutoMovieVector3 | undefined = landing
    ? undefined
    : point(shown, ballSocket);
  const rocker: ((weight: number) => IOneFootRoll) | undefined = props.type === "landing"
    ? undefined
    : prepareOneFootRocker(body, side, flat, fixedBall!, angles, props.heel);
  const hip: IAutoMovieVector3 | undefined = props.type === "rebound" ||
    (props.type === "landing" && props.depth === undefined)
    ? undefined
    : prepareHipJoints(body)(posture.root, humanPostureHeading(posture), posture.joints.hips)[side];
  const depth: number = props.type === "rebound"
    ? props.depth
    : props.depth === undefined
      ? 0.12 * body.measure.hipHeight
      : prepareHumanPostureShort(body)(props.depth)(
          hip!,
          flat.ankle,
        );
  if (props.type !== "rebound") {
    const compression = admitHumanNumericRange("depth", depth, {
      kind: "range", minimum: 0, maximum: null, unit: "m", open: "minimum",
    });
    if (!compression.success) return withContactWarnings(compression, arrivedAt);
  }
  const { share }: AutoMovieEngineMotionSampling.IMinimumJerk = AutoMovieEngineMotionSampling.prepareMinimumJerk();
  const lifted: IAutoMovieVector3 | undefined = rocker?.(1).placement.ankle;
  let rise: number = lifted === undefined ? 0 : lifted.y - flat.ankle.y;
  let advance: IAutoMovieVector3 | undefined;
  if (props.type === "takeoff" && v0.x === 0 && v0.z === 0) {
    // The stationary quintic in prepareHumanFlightTakeoff (23f45cfe81)
    // starts horizontal travel at the bottom. Its minimum course leaves
    // the planted leg enough span to pivot on the ball at the chosen rate.
    const seconds: number = (end - props.pivot) / JUMP_PUSH_SPEED_LIMIT;
    advance = { x: props.velocity.x * seconds, y: 0, z: props.velocity.z * seconds };
    const span: number = AutoMovieEngineVector3.distance(hip!, flat.ankle);
    const x: number = hip!.x + advance.x - lifted!.x;
    const z: number = hip!.z + advance.z - lifted!.z;
    const vertical: number = span * span - x * x - z * z;
    if (vertical <= 0)
      return withContactWarnings(oneFootReachRefusal("velocity", props.velocity, "the planted leg cannot span the push", context.offset + end, hip!), arrivedAt);
    rise = Math.min(rise, lifted!.y + Math.sqrt(vertical) - hip!.y);
  }
  const prepared: ReturnType<typeof prepareOneFootPushCourse> = props.type === "landing"
    ? prepareOneFootLandingCourse(posture.root, v0, start, end, depth, share)
    : prepareOneFootPushCourse(
        posture.root,
        v0,
        props,
        depth,
        rise,
        share,
        advance,
      );
  if (!prepared.success) return withContactWarnings(prepared, arrivedAt);
  const course: IOneFootRootCourse = prepared.value;
  const swing: ReturnType<typeof prepareHumanFlightPushArms> = prepareHumanFlightPushArms(
    posture.joints,
    props.type === "takeoff" && props.arms,
  );
  const kneeOffset: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    shown[AutoMovieEngineBoneIndex[knee]]!.worldPosition,
    posture.root,
  );
  const resolve: ReturnType<typeof prepareResolveHumanPosture> = prepareResolveHumanPosture(
    body,
  );
  const channels: typeof HUMAN_CHANNEL_ORDER = HUMAN_CHANNEL_ORDER;
  const name: string = `flightOneFoot${takeoff ? "Takeoff" : landing ? "Landing" : "Support"}:${side}:${start}:${end}`;
  // A placed action can round its closing second past this local endpoint.
  // Hold the outgoing posture there so the next action reads its release.
  const exit: IAutoMovieMotionHumanPosture = sample(end);
  const past: IAutoMovieMotionHumanPosture = end === clockEnd ? exit : posture;
  let terminal: IAutoMoviePose | undefined;
  let compressed: IAutoMovieResolvedBones | undefined;
  for (const time of [start, course.bottom, end]) {
    const fitted: IAutoMovieResult<IAutoMoviePose, IAutoMovieMotionError, null> =
      readHumanValidation(
        context,
        (): IAutoMoviePose => resolve(read(time)).pose,
        time,
      );
    if (!fitted.success) return withContactWarnings(fitted, arrivedAt);
    terminal = fitted.value;
    const displayed: IAutoMovieResolvedBones = bonesAt(terminal);
    if (time === course.bottom) compressed = displayed;
    const pivot: boolean = !landing && time >= course.bottom;
    const socket: AutoMovieHumanoidSocket = pivot ? ballSocket : soleSocket;
    const fixed: IAutoMovieVector3 = pivot ? fixedBall! : fixedSole;
    const bearing = point(displayed, socket);
    const error: number = AutoMovieEngineVector3.distance(
      bearing,
      fixed,
    );
    if (error > AutoMovieEngineFilmTolerance.SITE)
      return withContactWarnings(oneFootReachRefusal(socket, error, "the fitted support must keep its displayed contact", context.offset + time, bearing), arrivedAt);
    const toePoint = point(displayed, toeSocket);
    const toeClearance: number = toePoint.y - height;
    if (toeClearance < -AutoMovieEngineFilmTolerance.RIGID)
      return withContactWarnings(oneFootReachRefusal(toeSocket, toeClearance, "the toe must articulate above the floor as the heel rises", context.offset + time, toePoint), arrivedAt);
  }
  // The swing leg keeps its displayed angles, so its lowest world clearance
  // occurs exactly where the root reaches its deepest compression.
  for (const socket of freeSole) {
    const shownPoint = point(compressed!, socket);
    const clearance: number = shownPoint.y - height;
    if (clearance <= AutoMovieEngineFilmTolerance.RIGID)
      return withContactWarnings(oneFootReachRefusal(socket, clearance, "the other leg must clear the support throughout compression", context.offset + course.bottom, shownPoint), arrivedAt);
  }
  const tracks: IAutoMovieMotionHumanPreparedPart["tracks"][number][] = [
    {
      type: "posture",
      name,
      slot: 0,
      start,
      end,
      over: true,
      channels,
      driven: channels,
      read,
    },
    { type: "goals", of: name, slot: 0, start, end },
  ];
  if (!landing && end < clockEnd) {
    const joints: IAutoMovieMotionHumanPosture["joints"] = { ...exit.joints };
    for (const { bone, flexion, abduction, twist } of terminal!.joints)
      joints[bone] = [flexion ?? 0, abduction ?? 0, twist ?? 0];
    const lifted: IAutoMovieMotionHumanPosture = { ...exit, joints, limbs: {} };
    tracks.push({
      type: "posture",
      name: `${name}:released`,
      slot: 0,
      start: end,
      end: clockEnd,
      over: false,
      channels,
      driven: channels,
      read: (): IAutoMovieMotionHumanPosture => lifted,
    });
  }
  const support: IAutoMovieMotionHumanContactWindowGround = {
    kind: "ground",
    height,
  };
  const plantEnd: number = landing ? end : course.bottom;
  const value = prepareHumanPart({
    tracks,
    contacts: [
      { part: foot, kind: "plant", socket: { type: "point", point: sole }, start: start / clockEnd, end: plantEnd / clockEnd, support },
      ...(landing ? [] : [{ part: foot, kind: "pivot" as const, socket: "ball" as const, start: plantEnd / clockEnd, end: end / clockEnd, support }]),
    ],
    events: props.type === "takeoff"
      ? [{ name: "takeoff", time: end }]
      : props.type === "landing"
        ? [{ name: "touchdown", time: start }, { name: "stood", time: end }]
        : [{ name: "touchdown", time: start }, { name: "ballPivot", time: course.bottom }, { name: "takeoff", time: end }],
    ...(landing ? { ends: { kind: "standing" as const } }
      : takeoff || end === clockEnd ? { ends: { kind: "airborne" as const } } : {}),
  });
  return withContactWarnings({ ...prepared, value }, arrivedAt);

  function point(bones: IAutoMovieResolvedBones, socket: AutoMovieHumanoidSocket): IAutoMovieVector3 {
    const site: IAutoMovieMotionHumanBody["surfaces"]["sockets"][AutoMovieHumanoidSocket] =
      body.surfaces.sockets[socket];
    const from: IAutoMovieResolvedBone = bones[AutoMovieEngineBoneIndex[site.bone]]!;
    return AutoMovieEngineVector3.add(
      from.worldPosition,
      AutoMovieEngineQuaternion.rotateVector(from.worldRotation, site.point),
    );
  }

  function read(t: number): IAutoMovieMotionHumanPosture {
    if (t < end) return sample(t);
    return t === end ? exit : past;
  }

  function sample(t: number): IAutoMovieMotionHumanPosture {
    if (t < start) return posture;
    const root: IAutoMovieVector3 = course.position(t);
    const weight: number = course.rock(t);
    const roll: IOneFootRoll | undefined = !landing && t >= course.bottom
      ? rocker!(weight)
      : undefined;
    const placement: IAutoMovieMotionHumanFoot.IPlacement = roll?.placement ?? flat;
    const arms: IAutoMovieMotionHumanPosture["joints"] = swing(weight);
    const goal: IAutoMovieHumanLimbGoal = {
      point: placement.ankle,
      rotation: placement.rotation,
      bend: AutoMovieEngineVector3.add(root, kneeOffset),
      contact: roll?.offset ?? sole,
      planted: true,
      reach: "exact",
    };
    return {
      ...posture,
      root,
      joints: roll === undefined || weight === 0
        ? arms
        : { ...arms, [toes]: [roll.flexion, angles[1], angles[2]] },
      limbs: { [limb]: goal },
    };
  }
}
