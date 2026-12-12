import * as THREE from "three";

/** Close both rings of Three.js's open tube without changing its outline. */
export function buildCappedCartoonStroke(
  points: THREE.Vector3[],
  radius: number,
): THREE.TubeGeometry {
  const segments: number = Math.max(8, points.length * 2);
  const radial: number = 5;
  const geometry: THREE.TubeGeometry = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(points),
    segments,
    radius,
    radial,
    false,
  );
  const indices: number[] = Array.from(geometry.getIndex()!.array);
  const end: number = segments * (radial + 1);
  // The tube's first ring edges run backwards, and its last ring runs forward.
  for (let edge: number = 1; edge < radial - 1; ++edge)
    indices.push(0, edge, edge + 1, end, end + edge + 1, end + edge);
  geometry.setIndex(indices);
  return geometry;
}
