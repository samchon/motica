import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineKinematics,
  AutoMovieEngineMath,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieJointPose,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanJacobian,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResolveCenterOfMass,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareReadHumanJacobian } from "../arm-trajectory/kinematics/prepareReadHumanJacobian";
import { humanFootBones } from "../foot-support/humanFootBones";
import { prepareReadHumanFoot } from "../foot-support/prepareReadHumanFoot";
import { unsupported as humanPhysicsUnsupported } from "../law/human-physics/unsupported";
import type { IHumanPoseBones } from "./IHumanPoseBones";
import type { Balance } from "./prepare-human-trunk-balance/Balance";
import { FLEXION } from "./prepare-human-trunk-balance/FLEXION";
import type { IArc } from "./prepare-human-trunk-balance/IArc";
import type { ISupport as IPrepareHumanTrunkBalanceSupport } from "./prepare-human-trunk-balance/ISupport";
import { crossings } from "./prepare-human-trunk-balance/crossings";
import { preparePoseBones } from "./preparePoseBones";
import { prepareResolveHumanPosture } from "./prepareResolveHumanPosture";

/**
 * Tilt a supported trunk only enough to put its centre over its actual foot
 * support (Hof, Gazendam and Sinke 2005), by the spine's flexion axis. The body
 * below the spine is fixed. Rodrigues' formula gives the moved mass centre at
 * the intersection of its arc with a support edge.
 * Parameter body: The body whose segment masses, lumbar axis and sole frames are
 * read.
 * Returns: One instantaneous closed-form shift, scaled by the caller's weight.
 */
export function prepareHumanTrunkBalance(
  body: IAutoMovieMotionHumanBody,
  support?: IPrepareHumanTrunkBalanceSupport,
): IAutoMovieResult<Balance, IAutoMovieMotionError, null> {
  if (body.bones[AutoMovieEngineBoneIndex.spine] === undefined)
    return humanPhysicsUnsupported(
      "trunk",
      "the body has no lumbar joint for the requested trunk correction",
    );
  const model: IAutoMovieResolveCenterOfMass.IModel = body.massModel;
  const names: readonly AutoMovieHumanoidBone[] = [
    "spine",
    ...humanFootBones(body),
    ...(support?.bones ?? []),
    ...model.segments.map(
      (
        segment: IAutoMovieResolveCenterOfMass.ISegment,
      ): AutoMovieHumanoidBone => segment.bone,
    ),
  ];
  const readPose: IHumanPoseBones = preparePoseBones(body, names);
  const mean: ReturnType<
    typeof AutoMovieEngineKinematics.prepareResolveAutoMovieCenterOfMassMean
  > = AutoMovieEngineKinematics.prepareResolveAutoMovieCenterOfMassMean(model);
  const indices: readonly number[] = model.segments.map(
    (segment: IAutoMovieResolveCenterOfMass.ISegment): number =>
      AutoMovieEngineBoneIndex[segment.bone],
  );
  const pointsOf: readonly ReturnType<
    typeof AutoMovieEngineKinematics.prepareResolveAutoMovieCenterOfMassPoint
  >[] = model.segments.map((segment: IAutoMovieResolveCenterOfMass.ISegment) =>
    AutoMovieEngineKinematics.prepareResolveAutoMovieCenterOfMassPoint(segment),
  );
  const resolve: ReturnType<typeof prepareResolveHumanPosture> =
    prepareResolveHumanPosture(body, names);
  const readFoot: ReturnType<typeof prepareReadHumanFoot> =
    prepareReadHumanFoot(body);
  const jacobian: ReturnType<typeof prepareReadHumanJacobian> =
    prepareReadHumanJacobian(body, [FLEXION], body.projection.joints);
  // The bones the flexion moves, by bone; none when it moves every bone.
  const moved: Partial<Record<AutoMovieHumanoidBone, true>> = {};
  for (const bone of jacobian.moves[0] ?? []) moved[bone] = true;
  const hullOf: (points: readonly IAutoMovieVector3[]) => IAutoMovieVector3[] =
    AutoMovieEngineMath.prepareConvexHull2D();
  const value: Balance = (
    posture: IAutoMovieMotionHumanPosture,
    weight: number,
    _projection?: IAutoMovieMotionHumanPosture.Projection | undefined,
    sides?: readonly AutoMovieHumanSide[],
    ratio: number = 0,
  ): IAutoMovieMotionHumanPosture => {
    if (weight <= 0) return posture;
    const bones: IAutoMovieResolvedBones = readPose(resolve(posture).pose);
    const hull: IAutoMovieVector3[] = hullOf(
      support === undefined
        ? readFoot(bones).base(sides)
        : support.points(bones, ratio),
    );
    if (hull.length < 3) return posture;
    const pivot: IAutoMovieVector3 =
      bones[AutoMovieEngineBoneIndex.spine]!.worldPosition;
    const joint: ReturnType<typeof jacobian.read> = jacobian.read(
      posture,
      bones,
    );
    const inHull: ReturnType<typeof AutoMovieEngineMath.preparePointInHull> =
      AutoMovieEngineMath.preparePointInHull(hull);
    const motion: IAutoMovieMotionHumanJacobian.IMotion = joint.motions[0]!;
    const placed: IAutoMovieVector3[] = pointsOf.map(
      (
        place: (typeof pointsOf)[number],
        at: number,
      ): IAutoMovieVector3 => place(bones[indices[at]!]!),
    );
    const centre: IAutoMovieVector3 = mean(
      (_segment: IAutoMovieResolveCenterOfMass.ISegment, at: number) =>
        placed[at]!,
    );
    // The mass-weighted offset from the pivot of the segments the joint moves,
    // summed in segment order.
    let spunX: number = 0;
    let spunY: number = 0;
    let spunZ: number = 0;
    model.segments.forEach(
      (segment: IAutoMovieResolveCenterOfMass.ISegment, at: number): void => {
        if (moved[segment.bone] !== true) return;
        const point: IAutoMovieVector3 = placed[at]!;
        const portion: number = segment.mass / model.mass;
        spunX += portion * (point.x - pivot.x);
        spunY += portion * (point.y - pivot.y);
        spunZ += portion * (point.z - pivot.z);
      },
    );
    const spun: IAutoMovieVector3 = { x: spunX, y: spunY, z: spunZ };
    if (inHull(centre)) return posture;
    const angular: number = AutoMovieEngineVector3.length(motion.angular);
    if (angular === 0) return posture;
    const axis: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
      motion.angular,
      1 / angular,
    );
    const radial: IAutoMovieVector3 = AutoMovieEngineVector3.addScaled(
      spun,
      axis,
      -AutoMovieEngineVector3.dot(spun, axis),
    );
    const arc: IArc = {
      fixed: AutoMovieEngineVector3.subtract(centre, radial),
      radial,
      tangent: AutoMovieEngineVector3.cross(axis, radial),
    };
    const clamped: IAutoMovieJointPose = joint.clamped[0]!;
    const flexion: number = clamped.flexion ?? 0;
    let nearest: number = Infinity;
    for (const radians of crossings(arc, hull)) {
      const degrees: number = radians / angular;
      if (Math.abs(degrees) >= Math.abs(nearest)) continue;
      const trial: IAutoMovieJointPose = body.projection.joints.values(
        "spine",
        flexion + degrees,
        clamped.abduction,
        clamped.twist,
      );
      if (
        trial.flexion !== flexion + degrees ||
        trial.abduction !== clamped.abduction ||
        trial.twist !== clamped.twist
      )
        continue;
      const place: IAutoMovieVector3 = AutoMovieEngineVector3.addScaled(
        AutoMovieEngineVector3.addScaled(
          arc.fixed,
          arc.radial,
          Math.cos(radians),
        ),
        arc.tangent,
        Math.sin(radians),
      );
      if (inHull(place)) nearest = degrees;
    }
    if (nearest === Infinity) return posture;
    return {
      ...posture,
      joints: {
        ...posture.joints,
        spine: [
          flexion + nearest * weight,
          clamped.abduction ?? 0,
          clamped.twist ?? 0,
        ],
      },
    };
  };
  return { success: true, value };
}
