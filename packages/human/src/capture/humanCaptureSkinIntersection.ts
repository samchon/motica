import type { IAutoMovieHumanPreparedSkin } from "@automovie/interface";
import * as THREE from "three";

/** First skin exit at the palm or knee, outer skin beyond the facial and torso cavities. */
export function humanCaptureSkinIntersection(
  prepared: IAutoMovieHumanPreparedSkin,
  point: THREE.Vector3,
  direction: THREE.Vector3,
  region: "palm" | "cheek" | "chest" | "knee",
): THREE.Vector3 {
  const { indices, positions } = prepared.bodyMesh;
  if (indices === null) throw new Error("Skin contact landmarks need indexed skin.");
  const nearest: boolean = region === "palm" || region === "knee";
  const ray: THREE.Ray = new THREE.Ray(point, direction);
  const a: THREE.Vector3 = new THREE.Vector3();
  const b: THREE.Vector3 = new THREE.Vector3();
  const c: THREE.Vector3 = new THREE.Vector3();
  const hit: THREE.Vector3 = new THREE.Vector3();
  let distance: number | undefined;
  for (let f: number = 0; f < indices.length; f += 3) {
    a.fromArray(positions, indices[f]! * 3);
    b.fromArray(positions, indices[f + 1]! * 3);
    c.fromArray(positions, indices[f + 2]! * 3);
    if (ray.intersectTriangle(a, b, c, false, hit) === null) continue;
    const span: number = hit.distanceTo(point);
    if (distance === undefined || (nearest ? span < distance : span > distance))
      distance = span;
  }
  if (distance === undefined) throw new Error(`No skin at the ${region} landmark.`);
  return ray.at(distance, hit);
}
