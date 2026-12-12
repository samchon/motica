import type * as THREE from "three";

import type { AutoMovieRenderHumanPolygon } from "../../scene/AutoMovieRenderHumanPolygon";
import { readBufferAttribute } from "../scene-assembly/readBufferAttribute";

/**
 * Bake one cartoon mark onto the actual polygon front.
 */
export function mountHumanCartoonMark(
  part: THREE.Mesh,
  head: Pick<
    AutoMovieRenderHumanPolygon.IDrawing["head"],
    "min" | "max" | "frontAt"
  >,
): void {
  const minY: number = head.min[1];
  const maxY: number = head.max[1];
  const maxX: number = head.max[0];
  const centreZ: number = (head.min[2] + head.max[2]) / 2;
  const frontAt: (y: number, z: number) => number | undefined = head.frontAt;
  part.updateMatrix();
  part.geometry.applyMatrix4(part.matrix);
  const positions: THREE.BufferAttribute = readBufferAttribute(
    part.geometry,
    "position",
  );
  const array: THREE.TypedArray = positions.array;
  const count: number = positions.count;
  for (let i: number = 0, o: number = 0; i < count; i++, o += 3) {
    const rawY: number = array[o + 1]!;
    const y: number = rawY < minY ? minY : rawY > maxY ? maxY : rawY;
    const requestedZ: number = array[o + 2]!;
    let z: number = requestedZ;
    let x: number | undefined = frontAt(y, z);
    if (x === undefined) {
      x = frontAt(y, centreZ);
      if (x === undefined)
        throw new Error(
          "Polygon front has no centre support for a cartoon mark",
        );
      z = centreZ;
      let inside: number = 0;
      let outside: number = 1;
      // Resolve the projected silhouette to one part in 2^16 of mark width.
      for (let step: number = 0; step < 16; step++) {
        const fraction: number = (inside + outside) / 2;
        const candidateZ: number =
          centreZ + (requestedZ - centreZ) * fraction;
        const candidateX: number | undefined = frontAt(y, candidateZ);
        if (candidateX === undefined) outside = fraction;
        else {
          inside = fraction;
          z = candidateZ;
          x = candidateX;
        }
      }
    }
    array[o] = x + array[o]! - maxX;
    array[o + 1] = y;
    array[o + 2] = z;
  }
  positions.needsUpdate = true;
  part.geometry.computeVertexNormals();
  part.geometry.computeBoundingBox();
  part.geometry.computeBoundingSphere();
  part.position.set(0, 0, 0);
  part.quaternion.identity();
  part.scale.set(1, 1, 1);
  part.updateMatrix();
}
