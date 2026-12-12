import * as THREE from "three";

import type { IAutoMovieRenderModelObject } from "../../scene/IAutoMovieRenderModelObject";
import type { IAutoMovieRenderSkinReadback } from "../../scene/IAutoMovieRenderSkinReadback";
import { isMorphRegionMesh } from "../scene-assembly/isMorphRegionMesh";
import { isAutoMovieSkinnedMesh } from "../three-kinds/isAutoMovieSkinnedMesh";
import type { ISkinReadbackPiece } from "./ISkinReadbackPiece";
import type { PosedSkinnedMesh } from "./PosedSkinnedMesh";
import { createSkinReadbackPiece } from "./createSkinReadbackPiece";

/** Share one floating-point draw target across all skinning inspections. */
export function prepareSkinReadback(
  model: IAutoMovieRenderModelObject,
): IAutoMovieRenderSkinReadback {
  const meshes: [string, PosedSkinnedMesh][] = [];
  for (const [part, object] of model.parts) {
    if (!isAutoMovieSkinnedMesh(object)) continue;
    meshes.push([part, object]);
    for (const child of object.children)
      if (isMorphRegionMesh(child)) meshes.push([part, child]);
  }
  let count: number = 1;
  for (const [, mesh] of meshes)
    count = Math.max(count, mesh.geometry.getAttribute("position").count);
  const side: number = Math.ceil(Math.sqrt(count));
  const pieces: ISkinReadbackPiece[] = meshes.map(
    ([part, mesh]: [string, PosedSkinnedMesh]): ISkinReadbackPiece =>
      createSkinReadbackPiece(part, mesh, side),
  );
  const target: THREE.WebGLRenderTarget = new THREE.WebGLRenderTarget(side, side, {
    type: THREE.FloatType,
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    depthBuffer: false,
  });
  const pixels: Float32Array = new Float32Array(side * side * 4);
  const camera: THREE.Camera = new THREE.Camera();
  const clear: THREE.Color = new THREE.Color();
  let disposed: boolean = false;
  return {
    read(
      renderer: THREE.WebGLRenderer,
      visit: (part: string, mesh: THREE.SkinnedMesh, positions: Float32Array) => void,
    ): void {
      if (disposed) throw new Error("Skin readback already disposed.");
      model.object.updateWorldMatrix(true, false);
      model.object.updateMatrixWorld(true);
      const previous: THREE.WebGLRenderTarget | null = renderer.getRenderTarget();
      const face: number = renderer.getActiveCubeFace();
      const level: number = renderer.getActiveMipmapLevel();
      const alpha: number = renderer.getClearAlpha();
      renderer.getClearColor(clear);
      const auto: boolean = renderer.autoClear;
      try {
        renderer.setRenderTarget(target);
        renderer.autoClear = false;
        renderer.setClearColor(0, 0);
        for (const { part, mesh, points, positions } of pieces) {
          points.geometry = mesh.geometry;
          points.morphTargetInfluences = mesh.morphTargetInfluences;
          renderer.clear(true, false, false);
          renderer.render(points, camera);
          const rows: number = Math.ceil(positions.length / (3 * side));
          // A failed WebGL read can leave its destination untouched.
          // A previous piece's coverage must never satisfy this one.
          pixels.fill(0, 0, rows * side * 4);
          renderer.readRenderTargetPixels(target, 0, 0, side, rows, pixels);
          for (let i: number = 0, j: number = 0; i < positions.length; i += 3, j += 4) {
            if (pixels[j + 3] !== 1)
              throw new Error(`No skinning output for ${part} vertex ${i / 3}.`);
            positions[i] = pixels[j]!;
            positions[i + 1] = pixels[j + 1]!;
            positions[i + 2] = pixels[j + 2]!;
          }
          visit(part, mesh, positions);
        }
      } finally {
        renderer.setRenderTarget(previous, face, level);
        renderer.autoClear = auto;
        renderer.setClearColor(clear, alpha);
      }
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      target.dispose();
      for (const piece of pieces) piece.points.material.dispose();
    },
  };
}
