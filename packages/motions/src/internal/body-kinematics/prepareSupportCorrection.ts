import {
  AutoMovieEngineKinematics,
  AutoMovieEngineMath,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieHullEdge,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanBalance,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanBodyFitTypes,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResult,
  IAutoMovieMotionHumanResolveHumanPosture,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanFootBones } from "../foot-support/humanFootBones";
import { prepareIntersects } from "../law/human-physics/prepareIntersects";
import { prepareWeightAt } from "../law/human-physics/prepareWeightAt";
import { unsupported as humanPhysicsUnsupported } from "../law/human-physics/unsupported";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type { IHumanPoseBones } from "./IHumanPoseBones";
import type { IContact } from "./prepare-support-correction/IContact";
import type { IPhase } from "./prepare-support-correction/IPhase";
import type { IPin } from "./prepare-support-correction/IPin";
import { prepareContact } from "./prepare-support-correction/prepareContact";
import { preparePhases } from "./prepare-support-correction/preparePhases";
import { preparePin } from "./prepare-support-correction/preparePin";
import { preparePoseBones } from "./preparePoseBones";
import { prepareResolveHumanPosture } from "./prepareResolveHumanPosture";

/**
 * Fit the requested mass displacement while preserving a support key's active
 * anchors. Only an unsupported centre starts a constrained fit. The selected
 * hips or lumbar variables and the joints of limbs pinned to their places are
 * the movable coordinates.
 */
export function prepareSupportCorrection(
  body: IAutoMovieMotionHumanBody,
  window: NonNullable<IAutoMovieMotionHumanBalance.Window>,
  plan: Pick<IAutoMovieMotionHumanActionPlan, "end"> &
    Pick<IAutoMovieMotionHumanActionPlan, "contacts">,
  offset: number,
  pins: readonly AutoMovieHumanoidBone[] = [],
): (
  posture: IAutoMovieMotionHumanPosture,
  t: number,
) => IAutoMovieResult<IAutoMovieMotionHumanPosture, IAutoMovieMotionError> {
  const intersects: ReturnType<typeof prepareIntersects> =
    prepareIntersects(window);
  const relevant: readonly IContact[] = plan.contacts
    .filter((c) => intersects(c.start * plan.end, c.end * plan.end))
    .map((c) => prepareContact(body, window, c));
  const held: readonly IPin[] = pins.map(preparePin);
  const frames: IHumanPoseBones = preparePoseBones(body, [
    ...humanFootBones(body),
    ...pins,
    ...body.massModel.segments.map((s) => s.bone),
    ...relevant.map(({ frame }: IContact) => frame.bone),
  ]);
  const resolve: ReturnType<typeof prepareResolveHumanPosture> =
    prepareResolveHumanPosture(body);
  const weightAt: (t: number) => number =
    prepareWeightAt(window);
  const centreOf: (bones: IAutoMovieResolvedBones) => IAutoMovieVector3 =
    AutoMovieEngineKinematics.prepareResolveAutoMovieCenterOfMassPlace(
      body.massModel,
    );
  const phaseAt: (ratio: number) => IPhase | undefined = preparePhases(
    body,
    window,
    relevant,
    held,
  );
  const hullOf: (points: readonly IAutoMovieVector3[]) => IAutoMovieVector3[] =
    AutoMovieEngineMath.prepareConvexHull2D();
  return (
    posture: IAutoMovieMotionHumanPosture,
    t: number,
  ): IAutoMovieResult<IAutoMovieMotionHumanPosture, IAutoMovieMotionError> => {
    const weight: number = weightAt(t);
    if (weight === 0) return { success: true, value: posture };
    const ratio: number = t / plan.end;
    const phase: IPhase | undefined = phaseAt(ratio);
    if (phase === undefined) return { success: true, value: posture };
    const solved: IAutoMovieMotionHumanResolveHumanPosture.ISeeded =
      resolve(posture);
    if (solved.admission?.success === false) return { ...solved.admission, value: posture };
    const bones: IAutoMovieResolvedBones = frames(solved.pose);
    const hull: IAutoMovieVector3[] = hullOf(
      phase.bearing.flatMap(({ patch }: IContact): IAutoMovieVector3[] =>
        patch(bones),
      ),
    );
    if (hull.length === 0) return { ...solved.admission, success: true, value: posture };
    const centre: IAutoMovieVector3 = centreOf(bones);
    if (
      hull.length >= 3 &&
      AutoMovieEngineMath.preparePointInHull(hull)(centre)
    )
      return { ...solved.admission, success: true, value: posture };
    const edge: IAutoMovieHullEdge =
      AutoMovieEngineMath.prepareNearestHullEdge(hull)(centre);
    const target: IAutoMovieVector3 =
      AutoMovieEngineMath.prepareClosestPointOnSegmentXZ(
        edge.start,
        edge.end,
      )(centre);
    const joints: IAutoMovieMotionHumanPosture["joints"] = {};
    for (const joint of solved.pose.joints)
      joints[joint.bone] = [
        joint.flexion ?? 0,
        joint.abduction ?? 0,
        joint.twist ?? 0,
      ];
    const fitted: IAutoMovieMotionHumanBodyFitTypes.IResult =
      phase.fit({
        posture: { ...posture, joints, limbs: {} },
        targets: [
          ...phase.active.map(({ target }: IContact) => target(bones)),
          ...held.map(({ target }: IPin) => target(bones)),
        ],
        centre: {
          point: AutoMovieEngineVector3.prepareLerp(centre, target)(weight),
          axes: [
            { type: "axis", axis: "x" },
            { type: "axis", axis: "z" },
          ],
        },
      });
    if (!fitted.feasible) return withContactWarnings({
      ...humanPhysicsUnsupported(
        window.by,
        "the requested mass displacement cannot retain the active support contacts and joint limits",
        offset + t,
      ),
      value: posture,
    }, solved.admission);
    return { ...solved.admission, success: true, value: fitted.posture };
  };
}
