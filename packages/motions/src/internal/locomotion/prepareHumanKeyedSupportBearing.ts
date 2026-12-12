import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineKinematics,
  AutoMovieEnginePhysics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanBody,
  IAutoMoviePhysicalSegment,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import { UP } from "../reference-frames/UP";
import type { IPrepareHumanKeyedSupportGoal as IGoal } from "./IPrepareHumanKeyedSupportGoal";

type GjkSolid = ReturnType<typeof AutoMovieEnginePhysics.preparePhysicalShapeGjkSolid>;

/** Read the material patch borne by the lowest collider cores of a named bone. */
export function prepareHumanKeyedSupportBearing(
  body: IAutoMovieMotionHumanBody,
): (goal: IGoal) => (bones: IAutoMovieResolvedBones) => readonly IAutoMovieVector3[] {
  const readers: Map<AutoMovieHumanoidBone, readonly GjkSolid[]> = new Map();
  return ({ contact, frame }) => {
    const bone: AutoMovieHumanoidBone = contact.frame.bone;
    const index: number = AutoMovieEngineBoneIndex[bone];
    function solids(): readonly GjkSolid[] {
      const cached = readers.get(bone);
      if (cached !== undefined) return cached;
      const segment: IAutoMoviePhysicalSegment | undefined = body.profile.segments.find((entry) => entry.bone === bone);
      const prepared: readonly GjkSolid[] = segment?.shapes.map(AutoMovieEnginePhysics.preparePhysicalShapeGjkSolid) ?? [];
      readers.set(bone, prepared);
      return prepared;
    }
    const read: readonly GjkSolid[] = solids();
    const normal: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(frame.rotation, UP);
    return (bones) => {
      const placed = bones[index]!;
      let lowest: number = Infinity;
      const scored: IPalmBearingStation[] = [];
      for (const solid of read) {
        const { points, radius } = solid({ position: placed.worldPosition, rotation: placed.worldRotation });
        for (const core of points) {
          const point: IAutoMovieVector3 = AutoMovieEngineVector3.addScaled(core, normal, -radius);
          const height: number = AutoMovieEngineVector3.dot(point, normal);
          lowest = Math.min(lowest, height);
          scored.push({ point, height });
        }
      }
      if (scored.length === 0) return [frame.position];
      return scored.filter(({ height }) => height <= lowest + AutoMovieEngineKinematics.HUMANOID_SKIN_GIVE)
        .map(({ point }) => point);
    };
  };
}

/** The palm bearing's world point and supporting height. */
interface IPalmBearingStation {
  point: IAutoMovieVector3;
  height: number;
}
