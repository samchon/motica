import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanBodyFitTypes,
  IAutoMovieMotionHumanColliders,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
} from "@automovie/interface";

import { readHumanBone } from "../../body-kinematics/readHumanBone";
import { prepareHumanColliderPlacementPlace } from "../../collider-placement/prepareHumanColliderPlacementPlace";
import { HUMAN_BODY_FIT_REQUIRED_TOLERANCE } from "../HUMAN_BODY_FIT_REQUIRED_TOLERANCE";
import { NEAR } from "../prepare-human-body-fit-fit/NEAR";
import type { IHumanBodyFitExterior } from "./IHumanBodyFitExterior";
import type { IHumanFitExteriorPair } from "./IHumanFitExteriorPair";
import { humanFitExteriorPrepare } from "./humanFitExteriorPrepare";

/** Bind the fixed material and moving profile before any trial or retry of the fit. */
export function prepareHumanBodyFitExterior(
  body: IAutoMovieMotionHumanBody,
  exterior: IAutoMovieMotionHumanBodyFitTypes.IExterior,
): IAutoMovieResult<IHumanBodyFitExterior, IAutoMovieMotionError> {
  const segments: IAutoMovieMotionHumanColliders.ISegment[] = [];
  const moving: Pick<IAutoMovieMotionHumanColliders.IPlaced, "bone" | "shapes">[] = [];
  for (const segment of body.colliders.segments) {
    const bone: AutoMovieHumanoidBone | undefined = exterior.bones.find(
      (name: AutoMovieHumanoidBone): boolean => name === segment.bone,
    );
    if (bone === undefined || readHumanBone(body, bone) === undefined) continue;
    segments.push(segment);
    moving.push({ bone, shapes: segment.shapes });
  }
  const place: ReturnType<typeof prepareHumanColliderPlacementPlace<undefined>> =
    prepareHumanColliderPlacementPlace(segments);
  const binding: ReturnType<ReturnType<typeof humanFitExteriorPrepare>> = humanFitExteriorPrepare(
    exterior.obstacles,
    NEAR,
    exterior.contacts,
    exterior.clearanceBones === undefined
      ? undefined
      : { bones: exterior.clearanceBones, distance: HUMAN_BODY_FIT_REQUIRED_TOLERANCE },
  )(moving);
  const value: IHumanBodyFitExterior = {
    bones: moving.map(
      (segment: (typeof moving)[number]): AutoMovieHumanoidBone => segment.bone,
    ),
    read: (bones: IAutoMovieResolvedBones): IHumanFitExteriorPair[] => binding.value(place(bones)),
  };
  return { ...binding, value };
}
