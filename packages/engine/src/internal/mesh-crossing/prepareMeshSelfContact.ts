import type {
  IAutoMovieMesh,
  IAutoMovieMeshCrossing,
  IAutoMovieMeshFacingPair,
  IAutoMovieMeshSelfContact,
  IAutoMovieMeshSelfCrossingOptions,
} from "@automovie/interface";

import { triangleDistance2 } from "../mesh-separation/triangleDistance2";
import { refitRayHierarchyBoxes } from "../mesh-ray-query/refitRayHierarchyBoxes";
import { resolveMeshPhysicalVertices } from "../mesh-topology/physicalMeshPartition/resolveMeshPhysicalVertices";
import { triangleIndicesOf } from "../mesh-topology/triangleIndicesOf";
import type { IRayHierarchy } from "../spatial-search/IRayHierarchy";
import { buildRayHierarchy } from "../spatial-search/buildRayHierarchy";
import type { SelfContactBoxRelation } from "./SelfContactBoxRelation";
import { classifySelfContactBoxes } from "./classifySelfContactBoxes";
import { coplanarTrianglesOverlap } from "./coplanarTrianglesOverlap";
import { trianglesPierce } from "./trianglesPierce";
import { visitMeshSelfPairs } from "./visitMeshSelfPairs";

/**
 * Bind one mesh topology to a self-contact measurement of its posed positions.
 *
 * The median-split hierarchy is built once over the given positions; each
 * measurement refits its boxes to the posed positions bottom-up, as FCL refits
 * a moved model, and walks the tree against itself. A pair sharing a vertex or
 * a physical vertex (`resolveMeshPhysicalVertices`) is skipped. Every other
 * pair whose boxes meet is tested by the crossing query's strict predicate,
 * and, within `margin`, by whether the two faces point against each other and
 * lie within that distance (`triangleDistance2`).
 */
export function prepareMeshSelfContact(
  mesh: IAutoMovieMesh,
): (
  positions: ArrayLike<number>,
  options?: IAutoMovieMeshSelfCrossingOptions,
) => IAutoMovieMeshSelfContact {
  const indices: number[] = triangleIndicesOf(
    mesh,
    "Mesh self contact (complete triangle buffers)",
  );
  const identity: Int32Array = Int32Array.from(
    resolveMeshPhysicalVertices(mesh).vertices,
  );
  const built: IRayHierarchy = buildRayHierarchy(mesh.positions, indices);
  const tree: Pick<
    IRayHierarchy,
    "box" | "leftChild" | "rightChild" | "first" | "span" | "order"
  > = {
    box: built.box,
    leftChild: built.leftChild,
    rightChild: built.rightChild,
    first: built.first,
    span: built.span,
    order: built.order,
  };
  const length: number = mesh.positions.length;
  return (
    positions: ArrayLike<number>,
    options?: IAutoMovieMeshSelfCrossingOptions,
  ): IAutoMovieMeshSelfContact => {
    if (positions.length !== length)
      throw new Error(
        "Mesh self contact needs the vertex count of its prepared mesh.",
      );
    const tolerance: number = options?.interiorTolerance ?? 0;
    if (tolerance < 0 || tolerance >= 0.5)
      throw new Error("Mesh self contact interior tolerance needs a [0, 0.5) value.");
    const margin: number = options?.margin ?? 0;
    const onFacing: IAutoMovieMeshSelfCrossingOptions["onFacing"] = options?.onFacing;
    if (margin < 0)
      throw new Error("Mesh self contact needs a nonnegative margin.");
    const margin2: number = margin * margin;
    const bounds: Float64Array = new Float64Array(2 * indices.length);
    const box: Float64Array = refitRayHierarchyBoxes(tree, positions, indices, bounds);
    // A contact margin admits disjoint boxes. Those pairs can only face
    // each other, so read the two winding normals before loading corners.
    const normals: Float64Array = new Float64Array(margin > 0 ? indices.length : 0);
    for (let i: number = 0; i < normals.length; i += 3) {
      const a: number = 3 * indices[i]!;
      const b: number = 3 * indices[i + 1]!;
      const c: number = 3 * indices[i + 2]!;
      const x: number = positions[a]!;
      const y: number = positions[a + 1]!;
      const z: number = positions[a + 2]!;
      const ux: number = positions[b]! - x;
      const uy: number = positions[b + 1]! - y;
      const uz: number = positions[b + 2]! - z;
      const vx: number = positions[c]! - x;
      const vy: number = positions[c + 1]! - y;
      const vz: number = positions[c + 2]! - z;
      normals[i] = uy * vz - uz * vy;
      normals[i + 1] = uz * vx - ux * vz;
      normals[i + 2] = ux * vy - uy * vx;
    }
    const here: number[][] = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    const there: number[][] = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    const flatHere: Float64Array = new Float64Array(9);
    const flatThere: Float64Array = new Float64Array(9);
    const crossings: IAutoMovieMeshCrossing[] = [];
    const facing: IAutoMovieMeshFacingPair[] = [];
    function load(triangle: number, corners: number[][], flat: Float64Array): void {
      for (let k: number = 0; k < 3; ++k) {
        const v: number = 3 * indices[3 * triangle + k]!;
        const corner: number[] = corners[k]!;
        for (let axis: number = 0; axis < 3; ++axis) {
          corner[axis] = positions[v + axis]!;
          flat[3 * k + axis] = corner[axis]!;
        }
      }
    }
    function adjacent(s: number, t: number): boolean {
      for (let i: number = 0; i < 3; ++i) {
        const a: number = identity[indices[3 * s + i]!]!;
        for (let j: number = 0; j < 3; ++j)
          if (a === identity[indices[3 * t + j]!]!) return true;
      }
      return false;
    }
    visitMeshSelfPairs(tree, box, margin, (s: number, t: number): void => {
      const relation: SelfContactBoxRelation =
        classifySelfContactBoxes(bounds, 6 * s, 6 * t, margin);
      if (relation === "apart") return;
      const overlap: boolean = relation === "overlap";
      const opposed: boolean = margin > 0 &&
        normals[3 * s]! * normals[3 * t]! +
          normals[3 * s + 1]! * normals[3 * t + 1]! +
          normals[3 * s + 2]! * normals[3 * t + 2]! < 0;
      if ((!overlap && !opposed) || adjacent(s, t)) return;
      const triangle: number = Math.min(s, t);
      const other: number = Math.max(s, t);
      load(triangle, here, flatHere);
      load(other, there, flatThere);
      if (overlap && trianglesPierce(here, there, tolerance)) {
        crossings.push({ triangle, other, coplanar: false });
        return;
      }
      if (overlap && coplanarTrianglesOverlap(here, there)) {
        crossings.push({ triangle, other, coplanar: true });
        return;
      }
      if (!opposed) return;
      const distance2: number = triangleDistance2(flatHere, flatThere);
      if (distance2 <= margin2) {
        // As in three-mesh-bvh's bvhcast, dispatch a hit while traversing.
        // Consumers reducing a dense contact avoid a quadratic witness list.
        // https://github.com/gkjohnson/three-mesh-bvh/blob/6b3a1aaff80b1a84c2f06f7a2ec3cae0160b1425/src/core/MeshBVH.js#L679-L696
        const distance: number = Math.sqrt(distance2);
        if (onFacing === undefined) facing.push({ triangle, other, distance });
        else onFacing(triangle, other, distance);
      }
    }, normals);
    function byPair(
      a: Pick<IAutoMovieMeshCrossing, "triangle" | "other">,
      b: Pick<IAutoMovieMeshCrossing, "triangle" | "other">,
    ): number {
      return a.triangle - b.triangle || a.other - b.other;
    }
    crossings.sort(byPair);
    facing.sort(byPair);
    return { crossings, facing };
  };
}
