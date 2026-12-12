import type { IAutoMovieFrameEdgeError, IAutoMovieResult } from "@automovie/interface";
import { Box3, Frustum, Matrix4, Plane, Vector3 } from "three";

import type { AutoMovieRenderInspectionCamera } from "../../scene/AutoMovieRenderInspectionCamera";
import { FRAME_EDGE_SIDES } from "./FRAME_EDGE_SIDES";
import { boundCameraSubject } from "./boundCameraSubject";
import { clipBox } from "./clipBox";
import { copyCameraSubjectBox } from "./copyCameraSubjectBox";
import { crossesFrustumPlane } from "./crossesFrustumPlane";
import { measureCameraFrameEdgeSurface } from "./measureCameraFrameEdgeSurface";
import { refuseCameraMeasurement } from "./refuseCameraMeasurement";

/**
 * Measure where the sides of the delivered frame cut a required subject.
 *
 * The subject's world box, or its certified envelope, crosses a side plane when
 * its outermost corner lies outside that plane beyond the 32-ulp slack the
 * framing grade uses. For each crossed side, the extent is how far the part of
 * the box beyond the near plane reaches past that edge, in normalized device
 * units: the frame spans -1 to 1 on each axis, crop and aspect included. It is
 * read at the vertices of the box clipped by the near plane, because a
 * perspective projection of a convex solid reaches its extremes at vertices. A
 * side crossed only on the camera side of the near plane has no extent: that
 * part is never drawn, so it cannot be cut.
 *
 * When some side has an extent and the meshes are readable,
 * AutoMovieRenderInspectionCamera.measureFrameEdgeSurface confirms or clears the cut on the
 * drawn surface and measures the visible fraction.
 *
 * @param props Delivery camera, subject bounds and meshes, and the triangle
 *   budget.
 * @returns `inside` when the bounds cross no side plane, `crossed` with the
 *   crossed sides, their extents and the surface outcome, or `unmeasured` with
 *   the reason the bounds or projection cannot be read.
 */
export function measureCameraFrameEdge(
  props: AutoMovieRenderInspectionCamera.IFrameEdgeProps,
  shareVertices?: Parameters<typeof measureCameraFrameEdgeSurface>[1],
): IAutoMovieResult<AutoMovieRenderInspectionCamera.IFrameEdgeInside | AutoMovieRenderInspectionCamera.IFrameEdgeCrossed, IAutoMovieFrameEdgeError, null> {
  const { camera, meshes, triangleBudget } = props;
  const projection: Matrix4 = new Matrix4().multiplyMatrices(
    camera.projectionMatrix,
    camera.matrixWorldInverse,
  );
  const frustum: Frustum = new Frustum().setFromProjectionMatrix(
    projection,
    camera.coordinateSystem,
    camera.reversedDepth,
  );
  const box: Box3 | undefined =
    props.bounds === undefined
      ? meshes === undefined
        ? undefined
        : boundCameraSubject(meshes)
      : copyCameraSubjectBox(props.bounds);
  if (box === undefined)
    return refuseCameraMeasurement(
      "frame-edge", "unmeasured", "$input.bounds", props.bounds ?? null,
      "No certified placed subject bounds for the delivery projection.",
      "Supply certified bounds or meshes whose displayed bounds can be measured.",
    );

  // 1. Sides whose plane the box's outermost corner lies outside.
  const sides: Plane[] = frustum.planes.slice(0, 4);
  const near: Plane = frustum.planes[5]!;
  const crossed: number[] = [];
  for (let i: number = 0; i < 4; ++i)
    if (crossesFrustumPlane(box, sides[i]!)) crossed.push(i);
  if (crossed.length === 0) return { success: true, value: { type: "inside" } };

  // 2. Extents past each crossed edge, over the box beyond the near plane.
  const reach: number[] = [-Infinity, -Infinity, -Infinity, -Infinity];
  for (const point of clipBox(box, near)) {
    const ndc: Vector3 = point.applyMatrix4(projection);
    const past: number[] = [ndc.x - 1, -1 - ndc.x, -1 - ndc.y, ndc.y - 1];

    // A corner on the edge itself may round past it by a few ulps of its coordinate.
    const slack: number[] = [ndc.x, ndc.x, ndc.y, ndc.y].map(
      (value: number): number => 32 * Number.EPSILON * (1 + Math.abs(value)),
    );
    for (let i: number = 0; i < 4; ++i)
      if (past[i]! > slack[i]!) reach[i] = Math.max(reach[i]!, past[i]!);
  }
  const crossings: AutoMovieRenderInspectionCamera.IFrameEdgeCrossing[] =
    crossed.map(
      (i: number): AutoMovieRenderInspectionCamera.IFrameEdgeCrossing =>
        reach[i] !== -Infinity
          ? { side: FRAME_EDGE_SIDES[i]!, extent: reach[i]! }
          : { side: FRAME_EDGE_SIDES[i]! },
    );

  // A box whose drawn part stays inside every edge leaves nothing for an edge to cut.
  if (
    crossings.every(
      (crossing: AutoMovieRenderInspectionCamera.IFrameEdgeCrossing): boolean =>
        crossing.extent === undefined,
    )
  )
    return {
      success: true,
      value: { type: "crossed", crossings, surface: { success: true, value: { type: "clear", triangles: 0 } } },
    };
  return {
    success: true,
    value: {
      type: "crossed",
      crossings,
      surface: meshes === undefined
        ? refuseCameraMeasurement(
            "frame-edge", "unmeasured", "$input.meshes", null,
            "A drawable of the subject has vertices the CPU cannot reproduce.",
            "Supply meshes whose displayed vertices can be read.",
          )
        : measureCameraFrameEdgeSurface(
            { meshes, sides, near, projection, triangleBudget },
            shareVertices,
          ),
    },
  };
}
