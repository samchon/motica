import type { IAutoMovieCameraInspection } from "@automovie/interface";
import {
  Box3,
  Matrix4,
  Mesh,
  Object3D,
  Raycaster,
  Vector3,
  WebGLCoordinateSystem,
  type Intersection,
} from "three";

import { isLine } from "../three-kinds/isLine";
import { isMesh } from "../three-kinds/isMesh";
import { isPoints } from "../three-kinds/isPoints";
import { isSprite } from "../three-kinds/isSprite";
import type { ICameraPixelRectangle } from "./ICameraPixelRectangle";
import type { ISampleCameraOcclusionProps } from "./ISampleCameraOcclusionProps";
import { SAMPLE_OFFSETS } from "./SAMPLE_OFFSETS";
import { projectedRectangle } from "./projectedRectangle";
import { readRenderInspectionEntityPath } from "../inspection-identity/readRenderInspectionEntityPath";
import { supportsRay } from "./supportsRay";

/**
 * Finds bounded depth-order witnesses on ordinary rigid, opaque mesh surfaces.
 */
export function sampleCameraOcclusion(
  props: ISampleCameraOcclusionProps,
): IAutoMovieCameraInspection.IWitnesses | undefined {
  const { scene, camera, target, bounds, projection, frustum, triangleBudget } =
    props;
  if (scene.overrideMaterial !== null) return undefined;

  const rectangle: ICameraPixelRectangle = projectedRectangle(
    bounds,
    projection,
  );
  const candidates: Mesh[] = [];
  const targetMeshes: Set<Object3D> = new Set();
  target.traverse((object: Object3D): void => {
    targetMeshes.add(object);
  });

  if (props.worldCurrent !== true) scene.updateMatrixWorld();
  const world: Box3 = new Box3();
  const uncertainBounds: Box3[] = [];
  let triangles: number = 0;
  let supportedTarget: boolean = true;
  let unsupportedBlocker: boolean = false;
  function overlaps(region: ICameraPixelRectangle): boolean {
    return region.maxX >= rectangle.minX && region.minX <= rectangle.maxX &&
      region.maxY >= rectangle.minY && region.minY <= rectangle.maxY;
  }
  if (props.cameraScene !== undefined) {
    for (const candidate of props.cameraScene.candidates) {
      if (candidate.projected !== undefined && !overlaps(candidate.projected)) continue;
      const onTarget: boolean = targetMeshes.has(candidate.object);
      if (candidate.mesh === undefined) {
        if (onTarget) supportedTarget = false;
        else if (candidate.bounds === undefined) unsupportedBlocker = true;
        else uncertainBounds.push(candidate.bounds);
      } else {
        triangles += candidate.triangles;
        if (triangles > triangleBudget) return undefined;
        candidates.push(candidate.mesh);
      }
    }
  } else scene.traverseVisible((object: Object3D): void => {
    if (triangles > triangleBudget || !object.layers.test(camera.layers))
      return;
    if (
      !isMesh(object) &&
      !isLine(object) &&
      !isPoints(object) &&
      !isSprite(object)
    )
      return;
    const onTarget: boolean = targetMeshes.has(object);
    if (!isMesh(object) || !supportsRay(object)) {
      if (onTarget) supportedTarget = false;
      else unsupportedBlocker = true;
      return;
    }
    const entries: number =
      object.geometry.index?.count ??
      object.geometry.getAttribute("position").count;
    const cost: number = Math.ceil(entries / 3);
    if (object.geometry.boundingBox === null) {
      if (triangles + cost > triangleBudget) {
        triangles += cost;
        return;
      }
      object.geometry.computeBoundingBox();
    }
    const local: Box3 | null = object.geometry.boundingBox;
    if (local === null || local.isEmpty()) return;
    world.copy(local).applyMatrix4(object.matrixWorld);
    if (!frustum.intersectsBox(world)) return;
    const region: ICameraPixelRectangle = projectedRectangle(world, projection);
    if (!overlaps(region)) return;
    triangles += cost;
    candidates.push(object);
  });
  if (!supportedTarget || triangles > triangleBudget || candidates.length === 0)
    return undefined;

  const raycaster: Raycaster = new Raycaster();
  raycaster.layers.mask = camera.layers.mask;
  const inverse: Matrix4 = props.cameraScene?.inverse ?? new Matrix4().copy(projection).invert();
  const nearDepth: number = camera.reversedDepth
    ? 1
    : camera.coordinateSystem === WebGLCoordinateSystem
      ? -1
      : 0;
  const innerDepth: number = nearDepth === 1 ? 0.5 : (1 + nearDepth) / 2;
  const interior: Vector3 = new Vector3();
  const unknownHit: Vector3 = new Vector3();
  const witnesses: IAutoMovieCameraInspection.IWitnesses = {
    blocked: 0,
    clear: 0,
  };
  for (const u of SAMPLE_OFFSETS)
    for (const v of SAMPLE_OFFSETS) {
      const x: number = rectangle.minX + u * (rectangle.maxX - rectangle.minX);
      const y: number = rectangle.minY + v * (rectangle.maxY - rectangle.minY);
      raycaster.ray.origin.set(x, y, nearDepth).applyMatrix4(inverse);
      interior.set(x, y, innerDepth).applyMatrix4(inverse);
      raycaster.ray.direction
        .subVectors(interior, raycaster.ray.origin)
        .normalize();
      if (raycaster.ray.direction.lengthSq() === 0) continue;
      const intersections: Intersection[] = [];
      // Match Three's nonrecursive raycast order so ties keep the first hit.
      for (const mesh of candidates)
        if (mesh.layers.test(raycaster.layers))
          mesh.raycast(raycaster, intersections);
      let subject: Intersection | undefined;
      let blocker: Intersection | undefined;
      for (const hit of intersections) {
        if (!frustum.containsPoint(hit.point)) continue;
        if (targetMeshes.has(hit.object)) {
          if (subject === undefined || hit.distance < subject.distance)
            subject = hit;
        } else if (blocker === undefined || hit.distance < blocker.distance)
          blocker = hit;
      }
      if (subject === undefined) continue;
      const subjectDistance: number = subject.distance;
      const epsilon: number =
        32 * Number.EPSILON * Math.max(1, subjectDistance);
      if (
        blocker !== undefined &&
        blocker.distance < subjectDistance - epsilon
      ) {
        ++witnesses.blocked;
        if (witnesses.blocker === undefined) {
          witnesses.blocker = {
            x: blocker.point.x,
            y: blocker.point.y,
            z: blocker.point.z,
          };
          witnesses.blockerPath = readRenderInspectionEntityPath({ root: scene, object: blocker.object });
        }
      } else if (
        !unsupportedBlocker &&
        !uncertainBounds.some((bounds: Box3): boolean =>
          bounds.containsPoint(raycaster.ray.origin) ||
          (raycaster.ray.intersectBox(bounds, unknownHit) !== null &&
            unknownHit.distanceTo(raycaster.ray.origin) <= subjectDistance + epsilon),
        ) &&
        (blocker === undefined || blocker.distance > subjectDistance + epsilon)
      ) {
        ++witnesses.clear;
      } else witnesses.uncertain = (witnesses.uncertain ?? 0) + 1;
    }
  return witnesses;
}
