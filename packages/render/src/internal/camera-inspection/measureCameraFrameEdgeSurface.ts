import type { IAutoMovieFrameEdgeError, IAutoMovieResult } from "@automovie/interface";
import { Box3, BufferAttribute, Vector3 } from "three";

import type { AutoMovieRenderInspectionCamera } from "../../scene/AutoMovieRenderInspectionCamera";
import { supportsStockDisplayedSurface } from "../displayed-geometry/supportsStockDisplayedSurface";
import { isAutoMovieSkinnedMesh } from "../three-kinds/isAutoMovieSkinnedMesh";
import type { IDrawnMaterialRange } from "./IDrawnMaterialRange";
import type { IMeasureCameraFrameEdgeSurfaceCut } from "./IMeasureCameraFrameEdgeSurfaceCut";
import type { IMeasureCameraFrameEdgeSurfaceProps } from "./IMeasureCameraFrameEdgeSurfaceProps";
import type { IMeasureCameraFrameEdgeSurfaceSelectedItem } from "./IMeasureCameraFrameEdgeSurfaceSelectedItem";
import { clipInspectionPolygon } from "./clipInspectionPolygon";
import { innermost } from "./innermost";
import { leaves } from "./leaves";
import { prepareCameraWorldVertices } from "./prepareCameraWorldVertices";
import { projectedArea } from "./projectedArea";
import { readDrawnRanges } from "./readDrawnRanges";
import { refuseCameraMeasurement } from "./refuseCameraMeasurement";

/**
 * Check a required subject's drawn surface against the sides of the delivered
 * frame.
 *
 * Each drawn triangle of a mesh reaching beyond the near plane is clipped to
 * that plane, because the GPU draws nothing on the camera side of it. A
 * remaining vertex outside a side plane, beyond 32 ulps of the plane arithmetic
 * plus an owned skin's stated float32 tolerance, confirms the cut. The visible
 * fraction is the projected area, in normalized device units, of those clipped
 * triangles further clipped to the four side planes (Sutherland-Hodgman), over
 * their whole projected area. Front and back faces both count, so a closed
 * surface weighs its silhouette twice in both sums. The far plane is not
 * applied.
 *
 * @param props Subject meshes, frustum planes, projection and the triangle
 *   budget.
 * @returns `cut` with the triangles examined, the opacity of the cut surface
 *   and the visible fraction; `clear`; `over-budget` when the triangles to
 *   examine exceed the budget; or `unmeasured` with the reason.
 */
export function measureCameraFrameEdgeSurface(
  props: IMeasureCameraFrameEdgeSurfaceProps,
  shareVertices?: Parameters<typeof prepareCameraWorldVertices>[2],
): IAutoMovieResult<AutoMovieRenderInspectionCamera.IFrameEdgeSurfaceClear | AutoMovieRenderInspectionCamera.IFrameEdgeSurfaceCut, IAutoMovieFrameEdgeError, null> {
  const { meshes, sides, near, projection, triangleBudget }: IMeasureCameraFrameEdgeSurfaceProps = props;
  if (triangleBudget < 0)
    return refuseCameraMeasurement(
      "frame-edge", "unmeasured", "$input.triangleBudget", triangleBudget,
      "Invalid frame-edge triangle budget.", "Give a nonnegative triangle budget.",
    );

  // 1. Keep meshes that reach beyond the near plane and count their triangles.
  const selected: IMeasureCameraFrameEdgeSurfaceSelectedItem[] = [];
  const world: Box3 = new Box3();
  let triangles: number = 0;
  for (const mesh of meshes) {
    if (isAutoMovieSkinnedMesh(mesh)) mesh.computeBoundingBox();
    else if (mesh.geometry.boundingBox === null)
      mesh.geometry.computeBoundingBox();
    const local: Box3 | null = isAutoMovieSkinnedMesh(mesh)
      ? mesh.boundingBox
      : mesh.geometry.boundingBox;
    if (local === null || local.isEmpty()) continue;
    world.copy(local).applyMatrix4(mesh.matrixWorld);
    if (innermost(world, near) <= 0) continue;
    const ranges: IDrawnMaterialRange[] = readDrawnRanges(mesh);
    for (const range of ranges)
      triangles += Math.floor((range.end - range.start) / 3);
    if (triangles > triangleBudget)
      return refuseCameraMeasurement(
        "frame-edge", "over-budget", "$input.triangleBudget", triangleBudget,
        `Frame-edge check needs more than ${triangleBudget} triangles.`,
        "Increase the triangle budget for the frame-edge surface measurement.",
      );

    // The owned skin's GPU result may differ by its rounding bound, in mesh units.
    const e: readonly number[] = mesh.matrixWorld.elements;
    const scale: number = Math.max(
      Math.hypot(e[0]!, e[4]!, e[8]!),
      Math.hypot(e[1]!, e[5]!, e[9]!),
      Math.hypot(e[2]!, e[6]!, e[10]!),
    );
    const slack: number = isAutoMovieSkinnedMesh(mesh)
      ? mesh.tolerance() * scale
      : 0;
    selected.push({ mesh, ranges, slack });
  }

  // 2. Clip each triangle to the near half-space, then to the frame.
  const corners: Vector3[] = [new Vector3(), new Vector3(), new Vector3()];
  const polygon: Vector3[] = Array.from({ length: 10 }, () => new Vector3());
  const inner: Vector3[] = Array.from({ length: 10 }, () => new Vector3());
  const scratch: Vector3[] = Array.from({ length: 10 }, () => new Vector3());
  let total: number = 0;
  let inside: number = 0;
  let cut: IMeasureCameraFrameEdgeSurfaceCut | undefined;
  for (const { mesh, ranges, slack } of selected) {
    const index: BufferAttribute | null = mesh.geometry.index;
    let readVertex: ReturnType<typeof prepareCameraWorldVertices> | undefined;
    for (const range of ranges) {
      const opaque: boolean =
        isAutoMovieSkinnedMesh(mesh) ||
        supportsStockDisplayedSurface(range.material);
      for (let i: number = range.start; i + 2 < range.end; i += 3) {
        for (let k: number = 0; k < 3; ++k) {
          const vertex: number = index === null ? i + k : index.getX(i + k);
          readVertex ??= prepareCameraWorldVertices(
            mesh,
            index,
            shareVertices,
          );
          readVertex(vertex, corners[k]!);
        }
        const count: number = clipInspectionPolygon(corners, 3, near, polygon);
        if (count < 3) continue;
        if (
          (cut === undefined || (opaque && !cut.opaque)) &&
          leaves(polygon, count, sides, slack)
        )
          cut = { opaque };
        total += projectedArea(polygon, count, projection, scratch);

        let kept: number = count;
        for (let k: number = 0; k < count; ++k) inner[k]!.copy(polygon[k]!);
        for (const plane of sides) {
          kept = clipInspectionPolygon(inner, kept, plane, scratch);
          if (kept === 0) break;
          for (let k: number = 0; k < kept; ++k) inner[k]!.copy(scratch[k]!);
        }
        if (kept >= 3)
          inside += projectedArea(inner, kept, projection, scratch);
      }
    }
  }
  if (cut === undefined) return { success: true, value: { type: "clear", triangles } };
  return {
    success: true,
    value: {
      type: "cut",
      triangles,
      opaque: cut.opaque,
      ...(total > 0 ? { fraction: Math.min(1, inside / total) } : {}),
    },
  };
}
