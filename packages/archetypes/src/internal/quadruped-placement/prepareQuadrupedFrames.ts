import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieModelPart,
  IAutoMovieTransform,
} from "@automovie/interface";

import { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { QuadrupedFramesModel } from "./QuadrupedFramesModel";
import { QuadrupedRecord } from "./QuadrupedRecord";

/**
 * Prepare model-space link frames directly from displayed parts. The pose
 * keeps the source model's part order and supplies the current transforms.
 * Each frame sits at its bar's joint end, the end of the bar's local -Y: a
 * rod's start, a plate's root. A face bone the source does not lay has no
 * frame.
 * @param source The model whose parts every pose keeps in order.
 * @param bones The bones to frame.
 * @returns The reader of a pose's frames, each at its bone's place in `bones`.
 * @throws {RangeError} When a laid bone part has no transform or is no bar
 * along its local Y, or a bone that every quadruped lays is missing.
 */
export function prepareQuadrupedFrames(
  source: Pick<AutoMovieArchetype, "parts">,
  bones: readonly AutoMovieArchetypeQuadrupedBody.Bone[],
): (animal: QuadrupedFramesModel) => readonly (IAutoMovieTransform | undefined)[] {
  const indices: readonly number[] = bones.map(
    (bone: AutoMovieArchetypeQuadrupedBody.Bone): number =>
      source.parts.findIndex(
        (part: IAutoMovieModelPart): boolean => part.id === bone,
      ),
  );
  return (
    animal: QuadrupedFramesModel,
  ): readonly (IAutoMovieTransform | undefined)[] => {
    const barrel: AutoMovieArchetypeQuadrupedBody.IBarrel =
      QuadrupedRecord(animal).barrel;
    return bones.map(
      (
        bone: AutoMovieArchetypeQuadrupedBody.Bone,
        index: number,
      ): IAutoMovieTransform | undefined => {
        if (
          indices[index] === -1 &&
          AutoMovieArchetypeQuadrupedBody.FACE.includes(
            bone as AutoMovieArchetypeQuadrupedBody.FaceBone,
          )
        )
          return undefined;
        const part: IAutoMovieModelPart | undefined =
          animal.parts[indices[index]!];
        if (part?.transform === undefined || part.transform === null)
          throw new RangeError(`The quadruped has no transformed ${bone} part`);
        const geometry: IAutoMovieModelPart["geometry"] = part.geometry;
        const transform: IAutoMovieTransform = part.transform;
        let half: number;
        if (bone === "trunk" || bone === "hindquarters")
          half = barrel[bone].length / 2;
        else if (
          geometry.type === "primitive" &&
          (geometry.shape.type === "cylinder" ||
            geometry.shape.type === "capsule" ||
            geometry.shape.type === "box")
        )
          half = geometry.shape.height / 2;
        else
          throw new RangeError(`The quadruped ${bone} is not an actual rigid bar`);
        return {
          translation: AutoMovieEngineVector3.subtract(
            transform.translation,
            AutoMovieEngineQuaternion.rotateVector(transform.rotation, {
              x: 0,
              y: half,
              z: 0,
            }),
          ),
          rotation: { ...transform.rotation },
          scale: { ...transform.scale },
        };
      },
    );
  };
}
