import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanColliders,
  IAutoMovieMotionHumanGrasp,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanPosture,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanBend } from "../../authoring/AutoMovieMotionHumanBend";
import { prepareHumanGraspSearch } from "../body-kinematics/prepareHumanGraspSearch";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareHumanGraspReachStanding } from "../grasp/prepareHumanGraspReachStanding";
import { prepareHumanHandAlignment } from "../hand-kinematics/prepareHumanHandAlignment";
import { prepareOffset as humanHandPrepareOffset } from "../hand-placement/human-hand/prepareOffset";
import { preparePlaceHumanHandSurface } from "../hand-placement/preparePlaceHumanHandSurface";
import { bones as humanClaspClearanceBones } from "../meeting-contacts/human-clasp-clearance/bones";
import { REACHED as HUMAN_CLASP_REACHED } from "../meeting-contacts/human-clasp/REACHED";
import { TURNS as HUMAN_CLASP_TURNS } from "../meeting-contacts/human-clasp/TURNS";
import { open as humanClaspOpen } from "../meeting-contacts/human-clasp/open";
import { humanMeetingClaspForward } from "../meeting-contacts/humanMeetingClaspForward";
import type { IMeetingClaspCandidate } from "./IMeetingClaspCandidate";
import type { IMeetingClaspCandidates } from "./IMeetingClaspCandidates";
import type { IMeetingClaspPalm } from "./IMeetingClaspPalm";
import { prepareHumanColliderPlacementPlace } from "./prepareHumanColliderPlacementPlace";

/** Fit and place each turn once, before comparing it with the other hand. */
export function meetingClaspCandidates(
  { role, side, surface }: IMeetingClaspPalm,
  amplitude: number,
): IMeetingClaspCandidates {
  const { body } = role;
  const entered: IAutoMovieMotionHumanPosture =
    role.entry?.posture ?? prepareHumanGraspReachStanding(body)(role.bones);
  const posture: IAutoMovieMotionHumanPosture = {
    ...entered,
    joints: { ...entered.joints, ...humanClaspOpen(body, side) },
  };
  const bend: IAutoMovieVector3 = AutoMovieMotionHumanBend.prepareHang(
    body,
    side,
  )(posture);
  const search: ReturnType<ReturnType<typeof prepareHumanGraspSearch>> =
    prepareHumanGraspSearch(body, side)(posture, bend);
  const palm: IAutoMovieMotionHumanHand.IFrame = humanHandPrepareOffset(
    body,
    side,
    "palm",
    "flat",
  )();
  const align: ReturnType<typeof prepareHumanHandAlignment> =
    prepareHumanHandAlignment(palm);
  const facing: IAutoMovieQuaternion = align({
    normal: surface.normal,
    forward: humanMeetingClaspForward(surface.normal, side),
  });
  const about: ReturnType<typeof AutoMovieEngineQuaternion.prepareAxisAngle> =
    AutoMovieEngineQuaternion.prepareAxisAngle(surface.normal);
  const wristAt: ReturnType<typeof preparePlaceHumanHandSurface> =
    preparePlaceHumanHandSurface(palm.point);
  const bones: ReturnType<typeof humanClaspClearanceBones> =
    humanClaspClearanceBones(side);
  const shoulder: IAutoMovieVector3 = role.bones[AutoMovieEngineBoneIndex[`${side}UpperArm`]]!.worldPosition;
  const elbow: number = AutoMovieEngineBoneIndex[`${side}LowerArm`];
  const read: ReturnType<typeof preparePoseBones> = preparePoseBones(
    body,
    bones,
  );
  const segments: readonly IAutoMovieMotionHumanColliders.ISegment[] =
    body.colliders.segments.filter((segment) =>
      bones.some((bone) => bone === segment.bone),
    );
  const place: ReturnType<typeof prepareHumanColliderPlacementPlace<undefined>> =
    prepareHumanColliderPlacementPlace(segments);
  const stroke: readonly number[] = [-amplitude, amplitude];
  const fits: IMeetingClaspCandidate[] = [];
  for (const turn of HUMAN_CLASP_TURNS) {
    const reach: IAutoMovieMotionHumanGrasp.IReach = search(
      (angle: number): IAutoMovieMotionHumanHand.IWrist =>
        wristAt(
          surface.point,
          AutoMovieEngineQuaternion.multiply(about(angle), facing),
        ),
      [0],
      (wrist: IAutoMovieMotionHumanHand.IWrist): IAutoMovieMotionHumanGrasp.IKey[] =>
        stroke.map(
          (lift: number): IAutoMovieMotionHumanGrasp.IKey => ({
            posture,
            wrist: {
              ...wrist,
              point: { ...wrist.point, y: wrist.point.y + lift },
            },
            bend,
          }),
        ),
      [turn],
    );
    if (reach.miss > HUMAN_CLASP_REACHED) continue;
    const placed = read(reach.pose);
    const upper: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(placed[elbow]!.worldPosition, shoulder);
    fits.push({
      reach,
      palm: AutoMovieEngineVector3.add(
        reach.shown.point,
        AutoMovieEngineQuaternion.rotateVector(reach.shown.rotation, palm.point),
      ),
      elevation: Math.atan2(Math.hypot(upper.x, upper.z), -upper.y) * 180 / Math.PI,
      segments: place(placed),
    });
  }
  return { segments, fits };
}
