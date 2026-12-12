import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieModelPart,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { IQuadrupedTailBar } from "./IQuadrupedTailBar";

/**
 * Prepare the reading of a model's caudal bars from the dock out: each bar
 * runs along its own `+Y` from its joint, as the skeleton's frames read it.
 * @param source The model whose part order every read model keeps.
 * @returns The reader of a model's bars in its own frame, none when one of
 * them is missing, untransformed or no capsule or cylinder; or none when the
 * source lacks a caudal bar.
 */
export function readQuadrupedTailBars(
  source: readonly IAutoMovieModelPart[],
): ((parts: readonly IAutoMovieModelPart[]) => IQuadrupedTailBar[] | undefined) | undefined {
  const places: readonly number[] = AutoMovieArchetypeQuadrupedBody.TAIL.map(
    (bone: AutoMovieArchetypeQuadrupedBody.Bone): number =>
      source.findIndex((part: IAutoMovieModelPart): boolean => part.id === bone),
  );
  if (places.some((place: number): boolean => place < 0)) return undefined;
  return (parts: readonly IAutoMovieModelPart[]): IQuadrupedTailBar[] | undefined => {
    const bars: IQuadrupedTailBar[] = [];
    for (const place of places) {
      const bar: IAutoMovieModelPart | undefined = parts[place];
      const geometry: IAutoMovieModelPart["geometry"] | undefined = bar?.geometry;
      if (
        bar?.transform === undefined ||
        bar.transform === null ||
        geometry?.type !== "primitive" ||
        (geometry.shape.type !== "capsule" && geometry.shape.type !== "cylinder")
      )
        return undefined;
      const half: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
        bar.transform.rotation,
        { x: 0, y: geometry.shape.height / 2, z: 0 },
      );
      bars.push({
        base: AutoMovieEngineVector3.subtract(bar.transform.translation, half),
        tip: AutoMovieEngineVector3.add(bar.transform.translation, half),
        radius: geometry.shape.radius,
      });
    }
    return bars;
  };
}
