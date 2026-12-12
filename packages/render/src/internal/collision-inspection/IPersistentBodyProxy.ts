import type {
  IAutoMoviePreparePhysicalGeometry,
  IAutoMovieSceneCollision,
} from "@automovie/interface";
import type * as THREE from "three";

import type { IRigidGeometry } from "../displayed-geometry/IRigidGeometry";
import type { ICollisionPartOwner } from "./ICollisionPartOwner";
import type { ICollisionPartSurface } from "./ICollisionPartSurface";
import type { IDynamicAabbNode } from "./IDynamicAabbNode";
import type { IPersistentBroadphasePair } from "./IPersistentBroadphasePair";

/**
 * Persistent broadphase proxy for one collected collision part.
 *
 * Combines Bullet3 `btDbvtProxy` (`d3afe76132fc`,
 * `src/BulletCollision/BroadphaseCollision/btDbvtBroadphase.h:43-55`, zlib)
 * stage promotion (`DYNAMIC_SET` <-> `FIXED_SET`) with JoltPhysics
 * `BroadPhaseQuadTree::Tracking` (`7f019b736a52`, MIT) dirty-body tracking.
 */
export interface IPersistentBodyProxy {
  readonly index: number;
  readonly mesh: THREE.Mesh;
  readonly id: string;
  readonly isSkinned: boolean;
  group: IAutoMovieSceneCollision.IGroup | undefined;
  groupKey: string;
  owner: ICollisionPartOwner | undefined;
  excludedIndices: Set<number>;
  geometry: THREE.BufferGeometry;
  material: THREE.Material | THREE.Material[];
  /**
   * Whether `supportsStockDisplayedMaterial` admitted the mesh when it was
   * last placed. Its inputs are material and mesh fields three.js does not
   * version, so every synchronization reads it again.
   */
  stock: boolean;
  rigid: IRigidGeometry | undefined;
  readonly worldElements: Float64Array;
  part: IAutoMovieSceneCollision.IPart;
  surface: ICollisionPartSurface | undefined;
  reason: string | undefined;
  shapeCollider: IAutoMoviePreparePhysicalGeometry.ICollider | null;
  rawMinX: number;
  rawMinY: number;
  rawMinZ: number;
  rawMaxX: number;
  rawMaxY: number;
  rawMaxZ: number;
  padMinX: number;
  padMinY: number;
  padMinZ: number;
  padMaxX: number;
  padMaxY: number;
  padMaxZ: number;
  margin: number;
  bounded: boolean;
  leaf: IDynamicAabbNode | null;
  /** `0` or `1` while in `DYNAMIC_SET`; `2` (`STAGE_FIXED`) once promoted to `FIXED_SET`. */
  stage: number;
  /**
   * Active broadphase pairs referencing this proxy, keyed by the other proxy's
   * index, so a pair is found by integer lookup as Bullet3's
   * `btHashedOverlappingPairCache::findPair` hashes proxy uids (`d3afe76132fc`,
   * `btOverlappingPairCache.cpp:102-125`, zlib).
   */
  readonly pairs: Map<number, IPersistentBroadphasePair>;
}
