import { AutoMovieEngineKinematics } from "@automovie/engine";
import type { IAutoMoviePhysicalProfile } from "@automovie/interface";
import type * as THREE from "three";

import { bindCollisionJointedBody } from "../collision-inspection/bindCollisionJointedBody";

/**
 * Declare the polygon man as one jointed body for the collision check.
 *
 * The placed-scene check (`AutoMovieRenderCollisionSource.bindJointedBody`)
 * receives the parts, the part pairs the contact profile never lets collide,
 * and the human skin's give (`AutoMovieEngineKinematics.HUMANOID_SKIN_GIVE`,
 * the motion tangle audit's limit), so the check skips the excluded pairs,
 * grades every other pair of the body within the give as a resting contact
 * and beyond it as an error.
 *
 * A drawn part belongs to the profile segment carrying the collider of its
 * name (`<bone>` or `<bone>.<run>`, as the profile names the hulls of the
 * drawn rings, so a foot's subtalar and midfoot modules ride the foot segment
 * and every toe phalanx the toes), else to the segment named for its bone (a
 * finger phalanx's capsule). Two parts never collide when the profile excludes
 * their segments (`AutoMovieEnginePhysics.isPhysicalProfilePairExcluded`: one
 * segment, a joint's two segments, a declared pair), the rule the profile's
 * native filtering, goal fitting and audit share. That is MuJoCo's body pair
 * filter (`filterBodyPair`, mujoco `da8449a`,
 * `src/engine/engine_collision_driver.c:514-557`): one body's geoms, a body
 * and its parent, and the model's `<exclude>` pairs never collide. A part no
 * segment carries keeps every pair. Each distinct segment pair is judged once,
 * at build, so a frame's check only looks pairs up.
 *
 * @param root The drawing's root.
 * @param parts The drawn part mesh of each emitted bone.
 * @param profile The body's contact profile.
 */
export function declareHumanPolygonBody(
  root: THREE.Object3D,
  parts: ReadonlyMap<string, THREE.Mesh>,
  profile: IAutoMoviePhysicalProfile,
): void {
  const segmentIndex: Map<string, number> = new Map();
  let segmentCount: number = 0;
  function segmentId(name: string): number {
    let id: number | undefined = segmentIndex.get(name);
    if (id === undefined) {
      id = segmentCount++;
      segmentIndex.set(name, id);
    }
    return id;
  }
  const carrier: Map<string, number> = new Map();
  for (const segment of profile.segments) {
    const id: number = segmentId(segment.bone);
    for (const shape of segment.shapes) {
      const dot: number = shape.id.indexOf(".");
      const name: string = dot < 0 ? shape.id : shape.id.slice(0, dot);
      if (!carrier.has(name)) carrier.set(name, id);
    }
  }
  const ownedMeshes: THREE.Mesh[] = [];
  const ownedSegments: number[] = [];
  for (const [bone, mesh] of parts) {
    const seg: number | undefined =
      carrier.get(bone) ?? segmentIndex.get(bone);
    if (seg !== undefined) {
      ownedMeshes.push(mesh);
      ownedSegments.push(seg);
    }
  }

  // Pre-index excluded segment pairs into a flat symmetric byte matrix in
  // O(|joints| + |exclusions|) with zero pair-string allocations, matching
  // MuJoCo's body pair filter (`filterBodyPair`, mujoco `da8449a`,
  // `src/engine/engine_collision_driver.c:514-557`, Apache-2.0) and
  // `AutoMovieEnginePhysics.isPhysicalProfilePairExcluded`.
  const excluded: Uint8Array = new Uint8Array(segmentCount * segmentCount);
  for (let s: number = 0; s < segmentCount; ++s)
    excluded[s * segmentCount + s] = 1;
  for (const joint of profile.joints) {
    const a: number | undefined = segmentIndex.get(joint.parent);
    const b: number | undefined = segmentIndex.get(joint.child);
    if (a !== undefined && b !== undefined) {
      excluded[a * segmentCount + b] = 1;
      excluded[b * segmentCount + a] = 1;
    }
  }
  for (const pair of profile.collisionExclusions ?? []) {
    const a: number | undefined = segmentIndex.get(pair.a);
    const b: number | undefined = segmentIndex.get(pair.b);
    if (a !== undefined && b !== undefined) {
      excluded[a * segmentCount + b] = 1;
      excluded[b * segmentCount + a] = 1;
    }
  }
  const exclusions: [THREE.Object3D, THREE.Object3D][] = [];
  const ownedCount: number = ownedMeshes.length;
  for (let i: number = 0; i < ownedCount; ++i) {
    const meshA: THREE.Mesh = ownedMeshes[i]!;
    const row: number = ownedSegments[i]! * segmentCount;
    for (let j: number = i + 1; j < ownedCount; ++j)
      if (excluded[row + ownedSegments[j]!] === 1)
        exclusions.push([meshA, ownedMeshes[j]!]);
  }
  bindCollisionJointedBody(root, {
    parts: [...parts.values()],
    exclusions,
    give: AutoMovieEngineKinematics.HUMANOID_SKIN_GIVE,
  });
}
