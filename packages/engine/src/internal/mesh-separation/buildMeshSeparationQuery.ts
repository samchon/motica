import type {
  IAutoMovieGeometryError,
  IAutoMovieMeshAttachmentCap,
  IAutoMovieMeshSeparationAttachment,
  IAutoMovieMeshSeparationOptions,
  IAutoMovieMeshSeparationQuery,
  IAutoMovieMeshSeparationResult,
  IAutoMovieMeshSeparationVerdict,
  IAutoMovieResult,
  IAutoMovieTriangleAttachmentContactBound,
  IAutoMovieVector3,
} from "@automovie/interface";

import { refuseGeometry } from "../geometry-result/refuseGeometry";
import { interpolateTrianglePoint } from "../interpolation/interpolation/interpolateTrianglePoint";
import { AXES } from "../vectors/vector3/AXES";
import type { IPreparedSeparationNode } from "./IPreparedSeparationNode";
import type { IResidentTriangle } from "./IResidentTriangle";
import type { ISeparationProjection } from "./ISeparationProjection";
import { UNIT_AXES } from "./UNIT_AXES";
import { boundTriangleAttachmentContact } from "./boundTriangleAttachmentContact";
import { buildSeparationHierarchy } from "./buildSeparationHierarchy";
import { finiteVertex } from "./finiteVertex";
import { measureProjectionInterval } from "./measureProjectionInterval";
import { measureConvexSeparation } from "./measureConvexSeparation";
import { prepareSeparationProjection } from "./prepareSeparationProjection";
import { projectionSeparationGap } from "./projectionSeparationGap";

/**
 * Build the resident snapshot from an admitted triangle run.
 *
 * A full read returns the target-capped bound and any attachments. The decision
 * read stops when the first triangle refutes the required separation.
 */
export function buildMeshSeparationQuery(
  positions: readonly number[],
  indices: readonly number[],
  representation: "source" | "float32",
): IAutoMovieResult<IAutoMovieMeshSeparationQuery, IAutoMovieGeometryError, null> {
  if (indices.length === 0)
    return refuseGeometry("mesh", "Mesh separation requires a nonempty resident surface.", {
      path: "$input.indices",
      value: indices,
    });
  function represent(p: IAutoMovieVector3): IAutoMovieVector3 {
    return representation === "float32"
      ? { x: Math.fround(p.x), y: Math.fround(p.y), z: Math.fround(p.z) }
      : { ...p };
  }
  const triangles: IResidentTriangle[] = [];
  for (let at: number = 0; at < indices.length; at += 3) {
    const reference: IAutoMovieVector3[] = [];
    for (let corner: number = at; corner < at + 3; ++corner) {
      const offset: number = 3 * indices[corner]!;
      reference.push({
        x: positions[offset]!,
        y: positions[offset + 1]!,
        z: positions[offset + 2]!,
      });
    }
    const vertices: IAutoMovieVector3[] = reference.map(represent);
    // Float32 rounding of a finite binary64 coordinate can overflow.
    if (representation === "float32" && !vertices.every(finiteVertex))
      return refuseGeometry("mesh", "Mesh separation needs represented resident vertices.", {
        path: "$input.positions",
        value: reference,
      });
    const low: number[] = AXES.map((axis: keyof IAutoMovieVector3): number =>
      Math.min(vertices[0]![axis], vertices[1]![axis], vertices[2]![axis]),
    );
    const high: number[] = AXES.map((axis: keyof IAutoMovieVector3): number =>
      Math.max(vertices[0]![axis], vertices[1]![axis], vertices[2]![axis]),
    );
    triangles.push({
      id: at / 3,
      vertices,
      reference,
      low,
      high,
      centre: low.map(
        (value: number, axis: number): number => value / 2 + high[axis]! / 2,
      ),
    });
  }
  const root: IPreparedSeparationNode = buildSeparationHierarchy(triangles);
  // One walk serves both operations; `refute` only ends it once the decision
  // is settled, so the two never compute certification differently.
  function walk(
    vertices: readonly IAutoMovieVector3[],
    options: IAutoMovieMeshSeparationOptions,
    refute: boolean,
  ): IAutoMovieResult<IAutoMovieMeshSeparationResult, IAutoMovieGeometryError, null> {
    if (vertices.length === 0)
      return refuseGeometry("mesh", "Mesh separation needs a nonempty query vertex run.", {
        path: "$input.vertices",
        value: vertices,
      });
    const clearance: number = options.clearance;
    if (clearance < 0)
      return refuseGeometry("mesh",
        "Mesh separation needs a nonnegative requested clearance.",
        { path: "$input.options.clearance", value: clearance },
      );
    if (options.budget.remaining < 0)
      return refuseGeometry("mesh", "Mesh separation needs a nonnegative shared budget.", {
        path: "$input.options.budget.remaining",
        value: options.budget.remaining,
      });
    // Any positive represented lower bound suffices for strict-zero admission.
    // MIN_VALUE is the first such value, not a spatial tolerance or gap reduction.
    const sufficient: number = clearance === 0 ? Number.MIN_VALUE : clearance;
    let lowerBound: number = sufficient;
    let triangle: number = -1;
    let examined: number = 0;
    function spend(): boolean {
      if (options.budget.remaining === 0) return false;
      options.budget.remaining--;
      examined++;
      return true;
    }
    function exhausted(): IAutoMovieResult.IFailure<null, IAutoMovieGeometryError> {
      return refuseGeometry("mesh", "Mesh separation exhausted its shared geometry budget.", {
        path: "$input.options.budget.remaining",
        value: { remaining: options.budget.remaining, examined },
      });
    }
    const allowed: Set<number> = new Set();
    const attachmentCaps: IAutoMovieMeshAttachmentCap[] = [];
    if (options.attachment !== undefined) {
      const metadata: IAutoMovieMeshSeparationAttachment = options.attachment;
      if (
        clearance !== 0 ||
        vertices.length !== 3 ||
        metadata.supports.length === 0 ||
        !metadata.supports.includes(metadata.triangle)
      )
        return refuseGeometry("mesh",
          "Mesh attachment requires canonical source triangle, weights and complete support metadata at zero clearance.",
          { path: "$input.options.attachment", value: metadata },
        );
      const primary: IResidentTriangle | undefined =
        triangles[metadata.triangle];
      if (primary === undefined)
        return refuseGeometry("mesh", "Mesh attachment source triangle is not resident.", {
          path: "$input.options.attachment.triangle", value: metadata.triangle,
        });
      if (!spend()) return exhausted();
      const expected: IAutoMovieVector3 = represent(
        interpolateTrianglePoint(primary.reference, metadata.weights),
      );
      const root: IAutoMovieVector3 = vertices[0]!;
      if (
        root.x !== expected.x ||
        root.y !== expected.y ||
        root.z !== expected.z
      )
        return refuseGeometry("mesh",
          "Mesh attachment root differs from its canonical source seat representation.",
          { path: "$input.vertices[0]", value: root },
        );
      const support: IAutoMovieVector3[] = primary.reference.filter(
        (_corner: IAutoMovieVector3, at: number): boolean =>
          metadata.weights[at]! > 0,
      );
      for (const id of metadata.supports) {
        const host: IResidentTriangle | undefined = triangles[id];
        if (
          host === undefined ||
          !support.every((p: IAutoMovieVector3): boolean =>
            host.reference.some(
              (v: IAutoMovieVector3): boolean =>
                p.x === v.x && p.y === v.y && p.z === v.z,
            ),
          )
        )
          return refuseGeometry("mesh",
            "Mesh attachment support is not incident on its original sampler feature.",
            { path: "$input.options.attachment.supports", value: id },
          );
        if (!spend()) return exhausted();
        const proof: IAutoMovieTriangleAttachmentContactBound =
          boundTriangleAttachmentContact(vertices, host.vertices);
        if (!proof.proved)
          return {
            success: true,
            value: {
              certified: false,
              lowerBound: 0,
              triangle: id,
              examined,
              attachmentCaps,
            },
          };
        allowed.add(id);
        attachmentCaps.push({ triangle: id, cap: proof.cap });
      }
    }
    const projected: ISeparationProjection[] = [];
    const origin: IAutoMovieVector3 = vertices[0]!;
    function visit(
      node: IPreparedSeparationNode,
    ): IAutoMovieResult.IFailure<null, IAutoMovieGeometryError> | null {
      if (refute && lowerBound < sufficient) return null;
      if (!spend()) return exhausted();
      for (let axis: number = 0; axis < UNIT_AXES.length; ++axis) {
        const direction: IAutoMovieVector3 = UNIT_AXES[axis]!;
        const query: ISeparationProjection = projected[axis] ??=
          prepareSeparationProjection(vertices, origin, direction);
        const first: [number, number] = measureProjectionInterval(
          node.corners[0],
          direction,
          origin,
        );
        const second: [number, number] = measureProjectionInterval(
          node.corners[1],
          direction,
          origin,
        );
        const gap: number = projectionSeparationGap(
          query.low,
          query.high,
          Math.min(first[0], second[0]),
          Math.max(first[1], second[1]),
          query.normUpper,
        );
        // lowerBound starts at the target and only decreases. A box that
        // already proves the captured target cannot lower that global minimum.
        if (gap > 0 && gap >= clearance) return null;
      }
      if (node.type !== "leaf") return visit(node.left) ?? visit(node.right);
      for (const t of node.triangles) {
        if (allowed.has(t.id)) continue;
        if (!spend()) return exhausted();
        const bound = measureConvexSeparation(
          vertices,
          t.vertices,
          sufficient,
          spend,
        );
        if (bound === null) return exhausted();
        if (typeof bound !== "number") return bound;
        if (
          bound < lowerBound ||
          (bound === lowerBound && triangle !== -1 && t.id < triangle)
        ) {
          lowerBound = bound;
          triangle = t.id;
          if (refute && lowerBound < sufficient) return null;
        }
      }
      return null;
    }
    const failure = visit(root);
    if (failure !== null) return failure;
    return {
      success: true,
      value: {
        certified: lowerBound > 0 && lowerBound >= clearance,
        lowerBound: options.attachment === undefined ? lowerBound : 0,
        triangle,
        examined,
        attachmentCaps,
      },
    };
  }
  const query: IAutoMovieMeshSeparationQuery = Object.assign(
    (
      vertices: readonly IAutoMovieVector3[],
      options: IAutoMovieMeshSeparationOptions,
    ): IAutoMovieResult<IAutoMovieMeshSeparationResult, IAutoMovieGeometryError, null> =>
      walk(vertices, options, false),
    {
      separated: (
        vertices: readonly IAutoMovieVector3[],
        options: IAutoMovieMeshSeparationOptions,
      ): IAutoMovieResult<IAutoMovieMeshSeparationVerdict, IAutoMovieGeometryError, null> => {
        const result = walk(
          vertices,
          options,
          true,
        );
        if (!result.success) return result;
        return {
          success: true,
          value: {
            certified: result.value.certified,
            witness: result.value.certified ? -1 : result.value.triangle,
          },
        };
      },
    },
  );
  return { success: true, value: query };
}
