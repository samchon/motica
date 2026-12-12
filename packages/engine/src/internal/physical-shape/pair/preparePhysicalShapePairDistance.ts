import type {
  IAutoMoviePhysicalShape,
  IAutoMoviePhysicalShapeBounds,
  IAutoMoviePhysicalShapeHull,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieEngineMath } from "../../../math/AutoMovieEngineMath";
import { AutoMovieEngineRigidTransform } from "../../../math/AutoMovieEngineRigidTransform";
import type { AutoMovieEnginePhysics } from "../../../physics/AutoMovieEnginePhysics";
import type { AutoMovieEnginePhysicsPairDistanceTypes } from "../../../physics/AutoMovieEnginePhysicsPairDistanceTypes";
import { readPhysicalShapeHull } from "../../convex-hull/physical-hull/readPhysicalShapeHull";
import { preparePhysicalShapeBoundsFromFrame } from "../../physical-bounds/preparePhysicalShapeBoundsFromFrame";
import { add as addVector3 } from "../../vectors/vector3/add";
import { distance as distanceVector3 } from "../../vectors/vector3/distance";
import { scale as scaleVector3 } from "../../vectors/vector3/scale";
import type { IPhysicalShapeFrame } from "../frame/IPhysicalShapeFrame";
import { preparePhysicalShapeFrame } from "../frame/preparePhysicalShapeFrame";
import { preparePhysicalShapeDistanceFromFrame } from "../query/preparePhysicalShapeDistanceFromFrame";
import { physicalBoxEdges } from "./physicalBoxEdges";
import { readPhysicalBoxCorner } from "./readPhysicalBoxCorner";
import { readPhysicalShapeWires } from "./readPhysicalShapeWires";

/**
 * Prepare the signed distance of two placed shapes.
 *
 * Both shapes' wires and solid readers are bound before placement; the
 * returned reader carries `best` as the minimum found so far.
 */
export function preparePhysicalShapePairDistance(
  shapeA: IAutoMoviePhysicalShape,
  shapeB: IAutoMoviePhysicalShape,
): (
  poseA: IAutoMovieRigidTransform,
  poseB: IAutoMovieRigidTransform,
  best?: number,
) => number {
  const solidA: IAutoMoviePhysicalShape = bind(shapeA);
  const solidB: IAutoMoviePhysicalShape = bind(shapeB);
  const a: IShapeDistance = prepareShapeDistance(solidA);
  const b: IShapeDistance = prepareShapeDistance(solidB);
  return (poseA, poseB, best = Infinity) =>
    readShapePairDistance(a, b, poseA, poseB, best);
}

/**
 * Build a hull shape's hull once, so both wire passes share it.
 *
 * As in `GodotConvexPolygonShape3D::_setup`, one built hull supplies the
 * fixed support data.
 */
function bind(shape: IAutoMoviePhysicalShape): IAutoMoviePhysicalShape {
  if (shape.kind !== "hull" || shape.hull !== undefined) return shape;
  const prepared: IAutoMoviePhysicalShapeHull = {
    kind: "hull",
    id: shape.id,
    material: shape.material,
    transform: shape.transform,
    points: shape.points,
  };
  prepared.hull = readPhysicalShapeHull(prepared);
  return prepared;
}

/** Prepare a shape's fixed geometry, as either the wires or the solid. */
function prepareShapeDistance(shape: IAutoMoviePhysicalShape): IShapeDistance {
  const frame: IShapeDistance["frame"] =
    preparePhysicalShapeFrame(shape);
  let wires: IShapeDistance["wires"];
  if (shape.kind === "box") {
    const half: IAutoMovieVector3 = shape.halfExtents;
    wires = {
      corners: Array.from(
        { length: 8 },
        (_: unknown, corner: number): IAutoMovieVector3 =>
          readPhysicalBoxCorner(half, corner),
      ),
      radius: 0,
    };
  } else wires = readPhysicalShapeWires(shape);
  return {
    frame,
    wires,
    bounds:
      preparePhysicalShapeBoundsFromFrame(shape),
    distance: preparePhysicalShapeDistanceFromFrame(shape),
  };
}

/**
 * Read a placed pair's distance, carrying one minimum through both sides.
 *
 * FCL's dynamic AABB tree likewise passes `min_dist` through
 * `distanceRecurse` (df2702ca5e703dec, BSD-3-Clause,
 * `include/fcl/broadphase/broadphase_dynamic_AABB_tree-inl.h`). The signed
 * wire bound still applies after a pair penetrates.
 */
function readShapePairDistance(
  a: IShapeDistance,
  b: IShapeDistance,
  poseA: IAutoMovieRigidTransform,
  poseB: IAutoMovieRigidTransform,
  best: number,
): number {
  const frameA: IPhysicalShapeFrame = a.frame(poseA);
  const frameB: IPhysicalShapeFrame = b.frame(poseB);
  return readSide(b, a, frameB, frameA, readSide(a, b, frameA, frameB, best));
}

/** Read one shape's wires against the other shape, in their original order. */
function readSide(
  own: IShapeDistance,
  other: IShapeDistance,
  { centre, rotation }: IPhysicalShapeFrame,
  otherFrame: IPhysicalShapeFrame,
  found: number,
): number {
  const { wires }: IShapeDistance = own;
  const radius: number = wires.radius;
  let least: number = found;
  const world: ReturnType<typeof AutoMovieEngineRigidTransform.preparePoint> =
    AutoMovieEngineRigidTransform.preparePoint({ position: centre, rotation });

  // The other shape lies inside the sphere about its bounds, so a wire is
  // no nearer it than the wire is to that sphere, inside the shape or out.
  const bounds: IAutoMoviePhysicalShapeBounds.IResult = other.bounds(
    otherFrame.centre,
    otherFrame.rotation,
  );
  const middle: IAutoMovieVector3 = scaleVector3(
    addVector3(bounds.min, bounds.max),
    0.5,
  );
  const around: number = distanceVector3(middle, bounds.max);
  const distance: AutoMovieEnginePhysics.SegmentDistance =
    other.distance(otherFrame);
  if ("corners" in wires) {
    const corners: IAutoMovieVector3[] = wires.corners.map(world);
    for (const [a, b] of physicalBoxEdges) read(corners[a]!, corners[b]!);
  } else {
    for (const [a, b] of wires.segments) {
      const from: IAutoMovieVector3 = world(a);
      read(from, a === b ? from : world(b));
    }
  }
  return least;

  function read(from: IAutoMovieVector3, to: IAutoMovieVector3): void {
    const bound: number = least + around + radius;
    if (bound <= 0) return;

    // Keep the segment projection's admission in world coordinates. An
    // overflowing or subnormal squared bound cannot certify pruning, so read
    // the wire against the solid in those cases.
    const squaredDistance: number =
      AutoMovieEngineMath.preparePointSegmentDistanceSquared(from, to)(middle);
    const squaredBound: number = bound * bound;
    if (
      squaredDistance >= squaredBound &&
      squaredBound >= MINIMUM_NORMAL &&
      squaredBound <= Number.MAX_VALUE
    )
      return;

    // The wire has one radius, so widening follows the bare segment minimum.
    least = Math.min(least, distance(from, to) - radius);
  }
}

/** Smallest normal double. */
const MINIMUM_NORMAL: number = 2 ** -1022;

/** A shape's frame, wires, bounds and distance readers. */
interface IShapeDistance {
  frame: ReturnType<typeof preparePhysicalShapeFrame>;
  wires: AutoMovieEnginePhysicsPairDistanceTypes.IWires | IBoxWires;
  bounds: ReturnType<
    typeof preparePhysicalShapeBoundsFromFrame
  >;
  distance: ReturnType<
    typeof preparePhysicalShapeDistanceFromFrame
  >;
}

/** Box wires, whose edges share signed corners through a fixed topology. */
interface IBoxWires {
  corners: readonly IAutoMovieVector3[];
  radius: 0;
}
