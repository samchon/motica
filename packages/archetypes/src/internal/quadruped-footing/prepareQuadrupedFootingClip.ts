import {
  AutoMovieEnginePhysics,
  AutoMovieEngineQuaternion,
  type AutoMovieEnginePhysicsFaceContactTypes,
} from "@automovie/engine";
import type {
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieArchetypeQuadrupedFooting } from "../../animals/AutoMovieArchetypeQuadrupedFooting";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { heightQuadrupedFootingPlane } from "./heightQuadrupedFootingPlane";

/*
 * The actual lowest part surface over the named finite world XZ patch.
 */
/**
 * Prepare one material surface's clearance reader for a part whose local
 * solid the caller prepared with `solid`.
 */
export function prepareQuadrupedFootingClip(
  plane: AutoMovieArchetypeQuadrupedFooting.IPlane,
  frame: IAutoMovieTransform,
): IAutoMovieResult<
  (solid: AutoMovieEnginePhysicsFaceContactTypes.Shape | undefined) =>
    (pose: IAutoMovieRigidTransform) => number,
  IAutoMovieGeometryError,
  null
> {
  const outline: IAutoMovieVector3[] = [];
  for (const [x, z] of [
    [plane.x[0], plane.z[0]],
    [plane.x[1], plane.z[0]],
    [plane.x[1], plane.z[1]],
    [plane.x[0], plane.z[1]],
  ] as const)
    outline.push(
      AutoMovieArchetypeFrame.point(frame, {
        x,
        y: heightQuadrupedFootingPlane(plane, x, z),
        z,
      }),
    );
  const face: IAutoMovieRigidTransform = {
    position: plane.origin,
    rotation: AutoMovieEngineQuaternion.inverse(frame.rotation),
  };
  const column: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    frame.rotation,
    {
      x: 0,
      y: 1,
      z: 0,
    },
  );
  const prepared = AutoMovieEnginePhysics.preparePhysicalShapeFaceContact(
    face,
    outline,
    column,
  );
  if (!prepared.success) return prepared;
  const contact = prepared.value;
  return { ...prepared, value: bind };

  function bind(solid: AutoMovieEnginePhysicsFaceContactTypes.Shape | undefined): (
    pose: IAutoMovieRigidTransform,
  ) => number {
    if (solid === undefined) return (): number => Infinity;
    const sample = contact(solid);
    return (pose: IAutoMovieRigidTransform): number =>
      sample(pose)?.clearance ?? Infinity;
  }
}
