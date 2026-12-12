import { AutoMovieEngineTransform } from "@automovie/engine";
import type {
  IAutoMovieModelPart,
  IAutoMoviePrimitiveShape,
  IAutoMovieTransform,
} from "@automovie/interface";

/**
 * A round part, a nostril, with its radius grown by a fraction through its
 * transform's scale, its rest geometry kept: a sphere on every axis, a capsule
 * or a cylinder across its local Y axis.
 */
export function widenedEquineBreathing(
  part: IAutoMovieModelPart,
  fraction: number,
): IAutoMovieModelPart {
  if (part.geometry.type !== "primitive" || fraction === 0) return part;
  const shape: IAutoMoviePrimitiveShape = part.geometry.shape;
  const across: number = 1 + fraction;
  const along: number | null =
    shape.type === "sphere"
      ? across
      : shape.type === "capsule" || shape.type === "cylinder"
        ? 1
        : null;
  if (along === null) return part;
  const frame: IAutoMovieTransform =
    part.transform ?? AutoMovieEngineTransform.identity();
  return {
    ...part,
    transform: {
      ...frame,
      scale: {
        x: frame.scale.x * across,
        y: frame.scale.y * along,
        z: frame.scale.z * across,
      },
    },
  };
}
