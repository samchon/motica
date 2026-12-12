import { AutoMovieEnginePhysics } from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanColliders,
  IAutoMoviePhysicalShape,
  IAutoMoviePhysicalShapeBounds,
  IAutoMovieResolvedBones,
} from "@automovie/interface";

import { HUMAN_ARM_OBSTACLE_BONES_TRUNK } from "../../arm-clearance/obstacles/HUMAN_ARM_OBSTACLE_BONES_TRUNK";
import { humanArmTrajectoryBoxGap } from "../../arm-trajectory/clearance/humanArmTrajectoryBoxGap";
import type { IHumanColliderPlacementPlaced } from "../../collider-placement/IHumanColliderPlacementPlaced";
import { prepareHumanColliderPlacementPlace } from "../../collider-placement/prepareHumanColliderPlacementPlace";

/** The exact forearm and palm contacts with the trunk during relaxed stance fitting. */
export function prepareHangingArmPenetration(
  body: IAutoMovieMotionHumanBody,
): (
  trunkBones: IAutoMovieResolvedBones,
) => (arms: IAutoMovieResolvedBones) => boolean {
  const arms: IAutoMovieMotionHumanColliders.ISegment[] =
    body.colliders.segments.filter(
      ({ bone }: IAutoMovieMotionHumanColliders.ISegment): boolean =>
        bone === "leftLowerArm" || bone === "leftHand" ||
        bone === "rightLowerArm" || bone === "rightHand",
    );
  const trunk: IAutoMovieMotionHumanColliders.ISegment[] =
    body.colliders.segments.filter(
      (segment: IAutoMovieMotionHumanColliders.ISegment): boolean =>
        HUMAN_ARM_OBSTACLE_BONES_TRUNK.some(
          (bone: AutoMovieHumanoidBone): boolean => bone === segment.bone,
        ),
    );
  const placeArms: ReturnType<typeof prepareHumanColliderPlacementPlace<number>> =
    prepareHumanColliderPlacementPlace(arms, (_segment, index: number): number => index);
  const placeTrunk: ReturnType<typeof prepareHumanColliderPlacementPlace<number>> =
    prepareHumanColliderPlacementPlace(trunk, (_segment, index: number): number => index);
  const armBounds: ReturnType<typeof AutoMovieEnginePhysics.preparePhysicalShapeBounds>[][] =
    arms.map(({ shapes }) => shapes.map(AutoMovieEnginePhysics.preparePhysicalShapeBounds));
  const trunkBounds: ReturnType<typeof AutoMovieEnginePhysics.preparePhysicalShapeBounds>[][] =
    trunk.map(({ shapes }) => shapes.map(AutoMovieEnginePhysics.preparePhysicalShapeBounds));
  const pairs: ReturnType<typeof AutoMovieEnginePhysics.prepareShapePairContact>[][][][] =
    arms.map((arm: IAutoMovieMotionHumanColliders.ISegment) =>
      trunk.map((core: IAutoMovieMotionHumanColliders.ISegment) =>
        arm.shapes.map((a: IAutoMoviePhysicalShape) =>
          core.shapes.map((b: IAutoMoviePhysicalShape) =>
            AutoMovieEnginePhysics.prepareShapePairContact(a, b),
          ),
        ),
      ),
    );
  return (trunkBones: IAutoMovieResolvedBones) => {
    const placed: IHumanColliderPlacementPlaced<number>[] =
      placeTrunk(trunkBones);
    const bounds: IAutoMoviePhysicalShapeBounds.IResult[][] = placed.map(
      (core: IHumanColliderPlacementPlaced<number>): IAutoMoviePhysicalShapeBounds.IResult[] =>
        trunkBounds[core.prepared]!.map((read): IAutoMoviePhysicalShapeBounds.IResult => read(core.pose)),
    );
    return (bones: IAutoMovieResolvedBones): boolean =>
      placeArms(bones).some((arm: IHumanColliderPlacementPlaced<number>): boolean =>
        armBounds[arm.prepared]!.some((read, i: number): boolean => {
          const box: IAutoMoviePhysicalShapeBounds.IResult = read(arm.pose);
          return placed.some((core: IHumanColliderPlacementPlaced<number>, j: number): boolean =>
            bounds[j]!.some((fixed: IAutoMoviePhysicalShapeBounds.IResult, k: number): boolean =>
              humanArmTrajectoryBoxGap(box, fixed) <= 0 &&
              pairs[arm.prepared]![core.prepared]![i]![k]!(arm.pose, core.pose).distance < 0,
            ),
          );
        }),
      );
  };
}
