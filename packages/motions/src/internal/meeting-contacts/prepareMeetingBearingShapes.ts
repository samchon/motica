import { AutoMovieEnginePhysics } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanColliders,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareHumanColliderPlacement } from "../collider-placement/prepareHumanColliderPlacement";
import type { IHumanMeetingBearingShape } from "./IHumanMeetingBearingShape";
import { meetingBearingRefusal } from "./meetingBearingRefusal";

export function prepareMeetingBearingShapes(body: IAutoMovieMotionHumanBody, bones: IAutoMovieResolvedBones, film: number): IAutoMovieResult<readonly IHumanMeetingBearingShape[], IAutoMovieMotionError, null> {
  const placed = prepareHumanColliderPlacement(body)(bones);
  if (placed.length !== body.colliders.segments.length || placed.length === 0)
    return meetingBearingRefusal("affordance", "holds[0]", body.skeleton.id, "the hold needs both displayed collision profiles", film);
  const value = placed.flatMap(
    ({ bone, pose, shapes }: IAutoMovieMotionHumanColliders.IPlaced): IHumanMeetingBearingShape[] =>
      shapes.map(
        (shape): IHumanMeetingBearingShape => ({
          bone,
          pose,
          shape,
          bounds: AutoMovieEnginePhysics.preparePhysicalShapeBounds(shape)(pose),
        }),
      ),
  );
  return { success: true, value };
}
