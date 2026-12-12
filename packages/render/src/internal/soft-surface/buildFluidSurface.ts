import type {
  IAutoMovieFluidSurface,
  IAutoMovieFluidSurfaceBounds,
} from "@automovie/interface";
import * as THREE from "three";

import type { IAutoMovieRenderFluidSurfaceObject } from "../../scene/IAutoMovieRenderFluidSurfaceObject";
import { reportSceneRetirement } from "../scene-assembly/reportSceneRetirement";
import type { IBuildFluidSurfaceObjectProps } from "./IBuildFluidSurfaceObjectProps";
import { prepareFluidSurfaceAttribute } from "./prepareFluidSurfaceAttribute";
import { prepareFluidSurfaceIndex } from "./prepareFluidSurfaceIndex";

/**
 * Project one engine-derived free surface into a `three.js` mesh.
 *
 * Positions, normals, UVs, the per-vertex flow vector and triangle indices
 * come from the Engine surface. Each update copies their values into
 * compatible owned buffers when available. A supplied shader can read
 * `aFlow` and `flowing`.
 *
 * Framing and culling use the supplied wet bounds at each update.
 */
export function buildFluidSurface(
  props: IBuildFluidSurfaceObjectProps,
): IAutoMovieRenderFluidSurfaceObject {
  const geometry: THREE.BufferGeometry<
    THREE.NormalBufferAttributes,
    THREE.BufferGeometryEventMap
  > = new THREE.BufferGeometry();
  const box: THREE.Box3 = new THREE.Box3();
  const sphere: THREE.Sphere = new THREE.Sphere();
  geometry.boundingBox = box;
  geometry.boundingSphere = sphere;
  const owned: boolean = props.material === undefined;
  const material: THREE.Material<THREE.MaterialEventMap> =
    props.material ??
    new THREE.MeshStandardMaterial({
      color: 0x2f6f8f,
      roughness: 0.1,
      metalness: 0,
      transparent: true,
      opacity: 0.8,
      side: THREE.DoubleSide,
    });
  const mesh: THREE.Mesh<
    THREE.BufferGeometry<
      THREE.NormalBufferAttributes,
      THREE.BufferGeometryEventMap
    >,
    THREE.Material<THREE.MaterialEventMap>,
    THREE.Object3DEventMap
  > = new THREE.Mesh(geometry, material);
  const domain: string = props.surface.domain;
  mesh.name = `water:${domain}`;
  const uploadPosition: (values: number[] | null) => void =
    prepareFluidSurfaceAttribute(geometry, "position", 3);
  const uploadNormal: (values: number[] | null) => void =
    prepareFluidSurfaceAttribute(geometry, "normal", 3);
  const uploadUv: (values: number[] | null) => void =
    prepareFluidSurfaceAttribute(geometry, "uv", 2);
  const uploadFlow: (values: number[] | null) => void =
    prepareFluidSurfaceAttribute(geometry, "aFlow", 2);
  const uploadIndex: (values: number[] | null) => void =
    prepareFluidSurfaceIndex(geometry);
  function upload(surface: IAutoMovieFluidSurface): void {
    if (surface.domain !== domain)
      throw new Error(
        `water surface object of "${domain}" cannot upload a surface of "${surface.domain}"`,
      );
    uploadPosition(surface.mesh.positions);
    uploadNormal(surface.mesh.normals);
    uploadUv(surface.mesh.uvs);
    uploadFlow(surface.flow);
    uploadIndex(surface.mesh.indices);
    // Keep both Three bounds current when the owned buffers are reused.
    const bounds: IAutoMovieFluidSurfaceBounds | null = surface.bounds;
    if (bounds === null) {
      box.makeEmpty();
      sphere.center.set(0, 0, 0);
      sphere.radius = 0;
      mesh.visible = false;
    } else {
      box.min.set(bounds.min.x, bounds.min.y, bounds.min.z);
      box.max.set(bounds.max.x, bounds.max.y, bounds.max.z);
      box.getBoundingSphere(sphere);
      mesh.visible = true;
    }
    mesh.userData.domain = surface.domain;
    mesh.userData.step = surface.step;
  }
  upload(props.surface);
  mesh.userData.flowing = props.mode === "flowing";
  return {
    object: mesh,
    update: upload,
    dispose: (): void => {
      reportSceneRetirement([
        (): void => {
          geometry.dispose();
        },
        (): void => {
          if (owned) material.dispose();
        },
      ]);
    },
  };
}
