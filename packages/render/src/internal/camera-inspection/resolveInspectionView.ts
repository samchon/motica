import type {
  IAutoMovieInspectionView,
  IAutoMovieVector3,
} from "@automovie/interface";
import * as THREE from "three";

import type { IAutoMovieRenderDrawView } from "../../draw/IAutoMovieRenderDrawView";
import type { AutoMovieRenderInspectionCamera } from "../../scene/AutoMovieRenderInspectionCamera";
import type { IAutoMovieRenderViewerSubjectPose } from "../../scene/IAutoMovieRenderViewerSubjectPose";
import type { IAutoMovieRenderViewerViewpoint } from "../../scene/IAutoMovieRenderViewerViewpoint";
import { INSPECTION_NAMED_VIEWPOINTS } from "./INSPECTION_NAMED_VIEWPOINTS";
import type { IViewCameras } from "./IViewCameras";
import { aimInspectionCamera } from "./aimInspectionCamera";
import { frameViewerSubject } from "./frameViewerSubject";
import { framingRadius } from "./framingRadius";
import { perspectiveViewCamera } from "./perspectiveViewCamera";
import { resolveInspectionViewRecord } from "./resolveInspectionViewRecord";
import { upOf } from "./upOf";

/**
 * Resolve an inspection view to the camera that draws it and its record.
 *
 * The film view draws the delivery camera as it is. A fixed view or a
 * subject's own view stands at its position and looks at its target, with
 * perspective unless a fixed view gives a scale. A named viewpoint fits the
 * drawn bounds, in perspective through the framing owner or orthographically
 * around the box's projected corners.
 *
 * @param props The view, the delivery camera, the raster and the bounds.
 * @param cameras The session's reusable perspective and orthographic cameras.
 * @returns The camera to draw with and its record.
 * @throws When the raster is not positive, a subject's view takes a switch, a
 *   name matches no view, or a fitted view has nothing to frame.
 */
export function resolveInspectionView(
  props: AutoMovieRenderInspectionCamera.IResolveViewProps,
  cameras: IViewCameras,
): AutoMovieRenderInspectionCamera.IResolveViewResult {
  if (props.width <= 0 || props.height <= 0)
    throw new Error(
      `Inspection picture ${props.width} x ${props.height} is not a positive size`,
    );
  const aspect: number = props.width / props.height;
  const view: IAutoMovieInspectionView = props.view;

  // The film camera is drawn as it is.
  if (view.type === "film")
    return {
      camera: props.camera,
      record: resolveInspectionViewRecord(props.text, props.camera, props),
    };

  // A fixed camera and a subject's view are a position and a target.
  const own: ((seconds: number) => IAutoMovieRenderDrawView) | undefined =
    view.type === "named" ? props.views?.[view.name] : undefined;
  if (view.type === "fixed" || own !== undefined) {
    if (
      view.type === "named" &&
      (view.orthographic || view.follow || view.focus !== null)
    )
      throw new Error(
        `Inspection view "${props.text}" is the subject's own view, which takes no switch`,
      );
    const placed: IAutoMovieRenderDrawView =
      view.type === "fixed" ? view : own!(props.seconds);
    const up: IAutoMovieVector3 =
      view.type === "fixed" && view.up !== null
        ? view.up
        : { x: 0, y: 1, z: 0 };

    // A fixed orthographic camera: its scale as written, its clips a quarter and three and a half times the eye's distance, a fitted orthographic view's own clips.
    if (view.type === "fixed" && view.metresPerPixel !== null) {
      const distance: number = Math.hypot(
        placed.target.x - placed.position.x,
        placed.target.y - placed.position.y,
        placed.target.z - placed.position.z,
      );
      const half: number = (view.metresPerPixel * props.height) / 2;
      const camera: THREE.OrthographicCamera =
        (cameras.orthographic ??= new THREE.OrthographicCamera());
      camera.left = -half * aspect;
      camera.right = half * aspect;
      camera.top = half;
      camera.bottom = -half;
      camera.near = distance / 4;
      camera.far = distance * 3.5;
      camera.updateProjectionMatrix();
      aimInspectionCamera(camera, placed.position, placed.target, up);
      return {
        camera,
        record: resolveInspectionViewRecord(
          props.text,
          camera,
          props,
          placed.target,
        ),
      };
    }
    const camera: THREE.PerspectiveCamera = perspectiveViewCamera(
      cameras,
      props.camera.fov,
      aspect,
      props.camera.near,
      props.camera.far,
    );
    aimInspectionCamera(camera, placed.position, placed.target, up);
    return {
      camera,
      record: resolveInspectionViewRecord(
        props.text,
        camera,
        props,
        placed.target,
      ),
    };
  }

  // A named viewpoint is fitted to the bounds.
  const viewpoint: IAutoMovieRenderViewerViewpoint | undefined =
    INSPECTION_NAMED_VIEWPOINTS.find(
      (candidate: IAutoMovieRenderViewerViewpoint): boolean =>
        candidate.id === view.name,
    );
  if (viewpoint === undefined)
    throw new Error(
      `Inspection view "${props.text}" names no view; the names are ${[
        ...Object.keys(props.views ?? {}),
        ...INSPECTION_NAMED_VIEWPOINTS.map(
          (candidate: IAutoMovieRenderViewerViewpoint): string => candidate.id,
        ),
      ].join(", ")}, besides film and x,y,z:tx,ty,tz`,
    );
  if (props.bounds === null)
    throw new Error(
      `Inspection view "${props.text}" has nothing to frame: nothing is drawn`,
    );
  const up: IAutoMovieVector3 = upOf(viewpoint);
  if (!view.orthographic) {
    const pose: IAutoMovieRenderViewerSubjectPose = frameViewerSubject(
      props.bounds,
      viewpoint,
      { fovDeg: props.camera.fov, aspect },
    );
    const camera: THREE.PerspectiveCamera = perspectiveViewCamera(
      cameras,
      props.camera.fov,
      aspect,
      pose.near,
      pose.far,
    );
    aimInspectionCamera(camera, pose.position, pose.target, up);
    return {
      camera,
      record: resolveInspectionViewRecord(
        props.text,
        camera,
        props,
        pose.target,
      ),
    };
  }

  // Orthographic: stand back along the direction, then fit the frame to the box's corners on the picture plane.
  const min: IAutoMovieVector3 = props.bounds.min;
  const max: IAutoMovieVector3 = props.bounds.max;
  const centre: THREE.Vector3 = new THREE.Vector3(
    (min.x + max.x) / 2,
    (min.y + max.y) / 2,
    (min.z + max.z) / 2,
  );
  const halfExtent: IAutoMovieVector3 = {
    x: (max.x - min.x) / 2,
    y: (max.y - min.y) / 2,
    z: (max.z - min.z) / 2,
  };
  const radius: number = framingRadius(halfExtent);
  const azimuth: number = THREE.MathUtils.degToRad(viewpoint.azimuthDeg);
  const elevation: number = THREE.MathUtils.degToRad(viewpoint.elevationDeg);
  const direction: THREE.Vector3 = new THREE.Vector3(
    Math.sin(azimuth) * Math.cos(elevation),
    Math.sin(elevation),
    Math.cos(azimuth) * Math.cos(elevation),
  );
  const camera: THREE.OrthographicCamera =
    (cameras.orthographic ??= new THREE.OrthographicCamera());
  camera.near = radius / 2;
  camera.far = radius * 7;
  aimInspectionCamera(
    camera,
    {
      x: centre.x + direction.x * radius * 2,
      y: centre.y + direction.y * radius * 2,
      z: centre.z + direction.z * radius * 2,
    },
    { x: centre.x, y: centre.y, z: centre.z },
    up,
  );
  const axis: THREE.Vector3 = new THREE.Vector3();
  function halfAlong(column: number): number {
    axis.setFromMatrixColumn(camera.matrixWorld, column);
    // The support distance of an axis-aligned box along this camera axis.
    return Math.abs(axis.x) * halfExtent.x +
      Math.abs(axis.y) * halfExtent.y + Math.abs(axis.z) * halfExtent.z;
  }
  const fit: number = Math.max(halfAlong(1), halfAlong(0) / aspect);
  // Use a neighborhood when a point or an end-on line has no projected extent.
  const half: number = (fit > Number.EPSILON * radius ? fit : radius) *
    viewpoint.distanceFactor;
  camera.top = half;
  camera.bottom = -half;
  camera.right = half * aspect;
  camera.left = -half * aspect;
  camera.updateProjectionMatrix();
  return {
    camera,
    record: resolveInspectionViewRecord(props.text, camera, props, {
      x: centre.x,
      y: centre.y,
      z: centre.z,
    }),
  };
}
