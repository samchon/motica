import {
  AutoMovieEnginePhysics,
  AutoMovieEngineQuaternion,
} from "@automovie/engine";
import type {
  IAutoMovieModelPart,
  IAutoMoviePhysicalShape,
  IAutoMoviePrimitiveShape,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieArchetypeConvexCell } from "../../core/AutoMovieArchetypeConvexCell";
import { displayQuadrupedFootingPart } from "./displayQuadrupedFootingPart";

/**
 * Prepare the exact lowest world Y of one rigid solid used by a rest cycle.
 * @param part The part, whose geometry and identity are fixed.
 * @param cells The producer-owned convex cells, when the model supplies them.
 * @param ribcage The producer's display-only ribcage joint, when present.
 * @returns The reader of the part's finite unit-scale transform: the lowest
 * surface height, metres. Drawing planes, part skins and the equid's display
 * ribcage have no physical surface here and give Infinity.
 * @throws {RangeError} For an unregistered solid or malformed
 * dimensions/transforms.
 */
export function prepareQuadrupedRestFloor(
  part: IAutoMovieModelPart,
  cells?: AutoMovieArchetypeConvexCell.Table,
  ribcage?: string,
): (transform: IAutoMovieTransform | null) => number {
  const shape: IAutoMoviePrimitiveShape | undefined =
    part.geometry.type === "primitive" ? part.geometry.shape : undefined;
  const cell: AutoMovieArchetypeConvexCell.ICell | undefined =
    shape === undefined ? cells?.get(part.id) : undefined;
  const display: boolean = displayQuadrupedFootingPart(part, cells, ribcage);
  if (shape === undefined) {
    if (!display && (cell === undefined || cell.geometry !== part.geometry))
      throw new RangeError(`Rest requires matching convex material: ${part.id}`);
  } else if (shape.type !== "plane") {
    const dimensions: readonly number[] =
      shape.type === "box"
        ? [shape.width, shape.height, shape.depth]
        : shape.type === "sphere"
          ? [shape.radius]
          : [shape.height, shape.radius];
    if (dimensions.some((value: number): boolean => value <= 0))
      throw new RangeError(`Rest requires positive dimensions: ${part.id}`);
  }
  const base: Pick<IAutoMoviePhysicalShape, "id" | "material" | "transform"> = {
    id: part.id,
    material: "rest-bound",
    transform: {
      position: { x: 0, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
    },
  };
  // The bounds of a sphere, a capsule or a box, prepared once from its geometry.
  const bounds:
    | ((pose: IAutoMovieRigidTransform) => number)
    | undefined =
    shape?.type === "sphere"
      ? AutoMovieEnginePhysics.preparePhysicalShapeBoundsLowest({
          ...base,
          kind: "sphere",
          radius: shape.radius,
        })
      : shape?.type === "capsule"
        ? AutoMovieEnginePhysics.preparePhysicalShapeBoundsLowest({
            ...base,
            kind: "capsule",
            radius: shape.radius,
            halfLength: shape.height / 2,
          })
        : shape?.type === "box"
          ? AutoMovieEnginePhysics.preparePhysicalShapeBoundsLowest({
              ...base,
              kind: "box",
              halfExtents: {
                x: shape.width / 2,
                y: shape.height / 2,
                z: shape.depth / 2,
              },
            })
          : undefined;
  return (transform: IAutoMovieTransform | null): number => {
    if (transform === null)
      throw new RangeError(
        `Rest requires transformed rigid geometry: ${part.id}`,
      );
    if (display || shape?.type === "plane") return Infinity;
    for (const axis of ["x", "y", "z"] as const)
      if (transform.scale[axis] !== 1)
        throw new RangeError(`Rest requires a rigid part: ${part.id}`);
    const rotation: IAutoMovieQuaternion = transform.rotation;
    const norm: number = Math.hypot(
      rotation.x,
      rotation.y,
      rotation.z,
      rotation.w,
    );
    if (Math.abs(norm - 1) > 64 * Number.EPSILON)
      throw new RangeError(`Rest requires a unit rotation: ${part.id}`);
    const unit: IAutoMovieQuaternion =
      AutoMovieEngineQuaternion.normalize(rotation);
    if (shape === undefined) {
      // A linear coordinate on a closed convex cell takes its minimum at a corner.
      let minimum: number = Infinity;
      for (const point of cell!.points)
        minimum = Math.min(
          minimum,
          AutoMovieEngineQuaternion.rotateVectorY(unit, point),
        );
      return transform.translation.y + minimum;
    }
    if (shape.type === "sphere" || shape.type === "capsule" || shape.type === "box")
      return bounds!({ position: transform.translation, rotation: unit });
    const axis: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      unit,
      { x: 0, y: 1, z: 0 },
    );
    const centre: number = transform.translation.y;
    const projected: number = Math.hypot(axis.x, axis.z);
    if (shape.type === "cone") {
      return Math.min(
        centre + (axis.y * shape.height) / 2 - shape.radius * projected,
        centre - (axis.y * shape.height) / 2,
      );
    }
    const extent: number =
      (Math.abs(axis.y) * shape.height) / 2 + shape.radius * projected;
    return centre - extent;
  };
}
