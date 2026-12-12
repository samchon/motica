import {
  AutoMovieEnginePhysicalHullFaces,
  AutoMovieEngineQuaternion,
  type AutoMovieEnginePhysicsFaceContactTypes,
} from "@automovie/engine";
import type {
  IAutoMovieModelPart,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieArchetypeConvexCell } from "../../core/AutoMovieArchetypeConvexCell";
import { skinnedArchetypePart } from "../model-assembly/skinnedArchetypePart";

/**
 * Prepare a part's local collider, matching the visible solid's bounds
 * including flat ends; none for a plane or a part skin.
 */
export function solidQuadrupedFootingClip(
  part: IAutoMovieModelPart,
  cells: AutoMovieArchetypeConvexCell.Table | undefined,
): AutoMovieEnginePhysicsFaceContactTypes.Shape | undefined {
  const transform: IAutoMovieRigidTransform = {
    position: { x: 0, y: 0, z: 0 },
    rotation: AutoMovieEngineQuaternion.identity(),
  };
  const base = { id: part.id, material: "footing", transform };
  // A part skin's joint parts are its solids.
  if (skinnedArchetypePart(part)) return undefined;
  if (part.geometry.type !== "primitive") {
    const cell: AutoMovieArchetypeConvexCell.ICell | undefined = cells?.get(
      part.id,
    );
    if (cell === undefined || cell.geometry !== part.geometry)
      throw new RangeError("Footing requires a matching convex cell");
    const points: IAutoMovieVector3[] = [...cell.points];
    return {
      ...base,
      kind: "hull",
      points,
      hull: AutoMovieEnginePhysicalHullFaces.build(points),
    };
  }
  const primitive = part.geometry.shape;
  if (primitive.type === "plane") return undefined;
  if (primitive.type === "sphere")
    return { ...base, kind: "sphere", radius: primitive.radius };
  if (primitive.type === "capsule")
    return {
      ...base,
      kind: "capsule",
      radius: primitive.radius,
      halfLength: primitive.height / 2,
    };
  if (primitive.type === "box")
    return {
      ...base,
      kind: "box",
      halfExtents: {
        x: primitive.width / 2,
        y: primitive.height / 2,
        z: primitive.depth / 2,
      },
    };
  return {
    kind: primitive.type,
    transform,
    height: primitive.height,
    radius: primitive.radius,
  };
}
