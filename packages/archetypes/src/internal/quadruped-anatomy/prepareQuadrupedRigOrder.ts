import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { IQuadrupedRigOrder } from "./IQuadrupedRigOrder";
import { QUADRUPED_SKELETON_BONES } from "./QUADRUPED_SKELETON_BONES";
import { QUADRUPED_SKELETON_INDEX } from "./QUADRUPED_SKELETON_INDEX";

/**
 * Prepare the translation between the skeleton's places and a rig reader's.
 * @param bones The reader's `bones`, in its order.
 * @returns The translation both ways.
 */
export function prepareQuadrupedRigOrder(
  bones: readonly AutoMovieArchetypeQuadrupedBody.Bone[],
): IQuadrupedRigOrder {
  const places: readonly number[] = bones.map(
    (bone: AutoMovieArchetypeQuadrupedBody.Bone): number =>
      QUADRUPED_SKELETON_INDEX[bone],
  );
  return {
    skeleton<T>(values: readonly (T | undefined)[]): (T | undefined)[] {
      const result: (T | undefined)[] = [];
      result.length = QUADRUPED_SKELETON_BONES.length;
      places.forEach((place: number, at: number): void => {
        result[place] = values[at];
      });
      return result;
    },
    reader<T>(values: readonly (T | undefined)[]): (T | undefined)[] {
      return places.map((place: number): T | undefined => values[place]);
    },
  };
}
