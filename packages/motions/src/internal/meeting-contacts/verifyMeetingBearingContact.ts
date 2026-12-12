import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanBoneSurfaceFrame } from "../reference-frames/prepareHumanBoneSurfaceFrame";
import type { IHumanMeetingBearingSites } from "./IHumanMeetingBearingSites";
import { checkMeetingBearingMaterial } from "./checkMeetingBearingMaterial";
import { meetingBearingNormal } from "./meetingBearingNormal";
import { meetingBearingRefusal } from "./meetingBearingRefusal";
import { prepareMeetingBearingShapes } from "./prepareMeetingBearingShapes";

export function verifyMeetingBearingContact(
  body: IAutoMovieMotionHumanBody,
  other: IAutoMovieMotionHumanBody,
  bones: IAutoMovieResolvedBones,
  partnerBones: IAutoMovieResolvedBones,
  { local, receiving, region }: IHumanMeetingBearingSites,
  film: number,
): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> | undefined {
  const a: IAutoMovieRigidTransform = prepareHumanBoneSurfaceFrame(local)(
    bones[AutoMovieEngineBoneIndex[local.bone]]!,
  );
  const b: IAutoMovieRigidTransform = prepareHumanBoneSurfaceFrame(receiving)(
    partnerBones[AutoMovieEngineBoneIndex[receiving.bone]]!,
  );
  const gap: number = AutoMovieEngineVector3.distance(a.position, b.position);
  const normalA: IAutoMovieVector3 = meetingBearingNormal(a);
  const normalB: IAutoMovieVector3 = meetingBearingNormal(b);
  const facing: number = AutoMovieEngineVector3.dot(normalA, normalB);
  if (gap > AutoMovieEngineFilmTolerance.SITE || !(facing < 0))
    return meetingBearingRefusal(
      "reach", "holds[0]", { gap, facing },
      `the displayed ${region} and target need coincident points and opposed normals (gap ${(gap * 1000).toFixed(3)} mm, normal dot ${facing.toFixed(4)})`,
      film, a.position,
    );
  const actor = prepareMeetingBearingShapes(body, bones, film);
  if (!actor.success) return actor;
  const partner = prepareMeetingBearingShapes(other, partnerBones, film);
  if (!partner.success) return partner;
  return checkMeetingBearingMaterial(
    actor.value,
    partner.value,
    local.bone,
    receiving.bone,
    a.position,
    b.position,
    normalA,
    normalB,
    film,
  );
}
