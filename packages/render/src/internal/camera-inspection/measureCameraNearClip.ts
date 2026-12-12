import type { IAutoMovieNearClipError, IAutoMovieResult } from "@automovie/interface";
import {
  Box3,
  BufferAttribute,
  Frustum,
  Matrix4,
  Plane,
  Vector3,
  WebGLCoordinateSystem,
} from "three";

import type { AutoMovieRenderInspectionCamera } from "../../scene/AutoMovieRenderInspectionCamera";
import { supportsStockDisplayedSurface } from "../displayed-geometry/supportsStockDisplayedSurface";
import { isAutoMovieSkinnedMesh } from "../three-kinds/isAutoMovieSkinnedMesh";
import type { IDrawnMaterialRange } from "./IDrawnMaterialRange";
import type { IMeasureCameraFrameEdgeSurfaceSelectedItem } from "./IMeasureCameraFrameEdgeSurfaceSelectedItem";
import type { IMeasureCameraNearClipDeepest } from "./IMeasureCameraNearClipDeepest";
import { clipInspectionPolygon } from "./clipInspectionPolygon";
import { flipCameraPlane } from "./flipCameraPlane";
import { inspectionPlaneRoundingSlack } from "./inspectionPlaneRoundingSlack";
import { leastDistance } from "./leastDistance";
import { prepareCameraWorldVertices } from "./prepareCameraWorldVertices";
import { readDrawnRanges } from "./readDrawnRanges";
import { refuseCameraMeasurement } from "./refuseCameraMeasurement";

/**
 * Measure how far a required subject's drawn surface reaches in front of the
 * delivery near plane inside the delivered frame.
 *
 * The GPU clips every triangle against the near plane, so any part of the
 * subject's surface that lies inside the four side planes and on the camera
 * side of the near plane is cut out of the delivered picture: the camera has
 * entered the subject. Each drawn triangle is clipped to the four side planes
 * (Sutherland-Hodgman); signed distance to the near plane is linear over the
 * remaining convex polygon, so its deepest point is a polygon vertex.
 *
 * @param props Delivery camera, admitted subject meshes and the triangle
 *   budget.
 * @returns `clear` when no drawn surface crosses, `clipped` with the deepest
 *   intrusion in metres, its world surface point and the near-plane point at
 *   the same delivered pixel, `over-budget` when the triangles to examine
 *   exceed the budget, or `unmeasured` with the reason the subject cannot be
 *   checked.
 */
export function measureCameraNearClip(
  props: AutoMovieRenderInspectionCamera.INearClipProps,
  shareVertices?: Parameters<typeof prepareCameraWorldVertices>[2],
): IAutoMovieResult<AutoMovieRenderInspectionCamera.INearClipClear | AutoMovieRenderInspectionCamera.INearClipClipped, IAutoMovieNearClipError, null> {
  const { camera, meshes, triangleBudget } = props;
  if (triangleBudget < 0)
    return refuseCameraMeasurement(
      "near-clip", "unmeasured", "$input.triangleBudget", triangleBudget,
      "Invalid near-clip triangle budget.", "Give a nonnegative triangle budget.",
    );
  const projection: Matrix4 = new Matrix4().multiplyMatrices(
    camera.projectionMatrix,
    camera.matrixWorldInverse,
  );
  const frustum: Frustum = new Frustum().setFromProjectionMatrix(
    projection,
    camera.coordinateSystem,
    camera.reversedDepth,
  );

  // Three orders the normalized inward planes right, left, bottom, top, far, near.
  const sides: Plane[] = frustum.planes.slice(0, 4);
  const near: Plane = frustum.planes[5]!;
  const world: Box3 = new Box3();
  function excluded(box: Box3): boolean {
    return (
      leastDistance(box, near) >= 0 ||
      sides.some((plane: Plane): boolean => leastDistance(box, flipCameraPlane(plane)) > 0)
    );
  }

  // 0. A certified envelope beyond the near plane or out of frame settles it.
  if (props.bounds !== undefined) {
    const { min, max } = props.bounds;
    world.min.set(min.x, min.y, min.z);
    world.max.set(max.x, max.y, max.z);
    if (!world.isEmpty() && excluded(world))
      return { success: true, value: { type: "clear", triangles: 0 } };
  }
  if (meshes === undefined)
    return refuseCameraMeasurement(
      "near-clip", "unmeasured", "$input.meshes", null,
      "A drawable of the subject has vertices the CPU cannot reproduce.",
      "Supply meshes whose displayed vertices can be read.",
    );

  // 1. Keep meshes whose world box can reach in front of the near plane in view.
  const selected: IMeasureCameraFrameEdgeSurfaceSelectedItem[] = [];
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
    if (excluded(world)) continue;
    const ranges: IDrawnMaterialRange[] = readDrawnRanges(mesh);
    for (const range of ranges)
      triangles += Math.floor((range.end - range.start) / 3);
    if (triangles > triangleBudget)
      return refuseCameraMeasurement(
        "near-clip", "over-budget", "$input.triangleBudget", triangleBudget,
        `Near-clip check needs more than ${triangleBudget} triangles.`,
        "Increase the triangle budget for the near-clip measurement.",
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

  // 2. Clip each drawn triangle to the frame and find its deepest near intrusion.
  const deepestPoint: Vector3 = new Vector3();
  let deepest: IMeasureCameraNearClipDeepest | undefined;
  const corners: Vector3[] = [new Vector3(), new Vector3(), new Vector3()];
  const polygon: Vector3[] = Array.from({ length: 8 }, () => new Vector3());
  const scratch: Vector3[] = Array.from({ length: 8 }, () => new Vector3());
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
        let count: number = 3;
        for (let k: number = 0; k < 3; ++k) polygon[k]!.copy(corners[k]!);
        for (const plane of sides) {
          count = clipInspectionPolygon(polygon, count, plane, scratch);
          if (count === 0) break;
          for (let k: number = 0; k < count; ++k) polygon[k]!.copy(scratch[k]!);
        }
        for (let k: number = 0; k < count; ++k) {
          const point: Vector3 = polygon[k]!;
          const distance: number = near.distanceToPoint(point);
          const tolerance: number =
            slack + inspectionPlaneRoundingSlack(near, point);
          if (distance >= -tolerance) continue;
          const depth: number = -distance;
          if (
            deepest === undefined ||
            (opaque && !deepest.opaque) ||
            (opaque === deepest.opaque && depth > deepest.depth)
          )
            deepest = { depth, point: deepestPoint.copy(point), opaque };
        }
      }
    }
  }
  if (deepest === undefined) return { success: true, value: { type: "clear", triangles } };

  // The same delivered pixel on the near plane: unproject at near-plane depth.
  const nearDepth: number = camera.reversedDepth
    ? 1
    : camera.coordinateSystem === WebGLCoordinateSystem
      ? -1
      : 0;
  const pixel: Vector3 = deepest.point.clone().applyMatrix4(projection);
  pixel.z = nearDepth;
  const cut: Vector3 = pixel.applyMatrix4(
    new Matrix4().copy(projection).invert(),
  );
  return {
    success: true,
    value: {
      type: "clipped",
      triangles,
      depth: deepest.depth,
      point: { x: deepest.point.x, y: deepest.point.y, z: deepest.point.z },
      cut: { x: cut.x, y: cut.y, z: cut.z },
      opaque: deepest.opaque,
    },
  };
}
