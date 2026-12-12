import * as THREE from "three";

import { supportsStockDisplayedMaterial } from "../displayed-geometry/supportsStockDisplayedMaterial";
import { ASSEMBLY } from "./ASSEMBLY";
import type { IBoundAssemblyPart } from "./IBoundAssemblyPart";
import type { ICollisionGeometryReadings } from "./ICollisionGeometryReadings";
import type { IDynamicAabbNode } from "./IDynamicAabbNode";
import type { IPersistentAssemblyEntry } from "./IPersistentAssemblyEntry";
import type { IPersistentBodyProxy } from "./IPersistentBodyProxy";
import type { IPersistentBroadphasePair } from "./IPersistentBroadphasePair";
import type { IPersistentCollisionWorld } from "./IPersistentCollisionWorld";
import type { IPersistentSceneNode } from "./IPersistentSceneNode";
import { JOINTED } from "./JOINTED";
import { insertDynamicAabbLeaf } from "./insertDynamicAabbLeaf";
import { placePersistentProxyGeometry } from "./placePersistentProxyGeometry";
import { queryDynamicAabbTree } from "./queryDynamicAabbTree";
import { removeDynamicAabbLeaf } from "./removeDynamicAabbLeaf";
import { sameMatrix16 } from "./sameMatrix16";
import { updateDynamicAabbLeaf } from "./updateDynamicAabbLeaf";

const DYNAMIC_FAT_MARGIN: number = 0.02;
const STAGE_FIXED: number = 2;
const SCRATCH_ASM_INV: THREE.Matrix4 = new THREE.Matrix4();
const SCRATCH_ASM_CUR: THREE.Matrix4 = new THREE.Matrix4();
const SCRATCH_ASM_FIRST: THREE.Matrix4 = new THREE.Matrix4();
const SCRATCH_ASM_MOTION: THREE.Matrix4 = new THREE.Matrix4();

/**
 * Incrementally synchronize a persistent collision world with the currently
 * placed scene graph.
 *
 * Verifies scene topology in a flat zero-allocation loop, promotes stationary
 * proxies from `DYNAMIC_SET` to `FIXED_SET` (Bullet3 `btDbvtBroadphase::collide`,
 * `d3afe76132fc`, `btDbvtBroadphase.cpp:539-566`, zlib), migrates moved fixed
 * proxies back to `DYNAMIC_SET` (`btDbvtBroadphase::setAabb`, lines 324-329),
 * and queries only dirty active proxies against `fixedTree` and `dynamicTree`
 * (JoltPhysics `BroadPhaseQuadTree::FindCollidingPairs`, `7f019b736a52`,
 * `BroadPhaseQuadTree.cpp:563-600`, MIT). Static-vs-static pairs are never
 * re-tested.
 *
 * @returns `true` when incremental synchronization succeeded; `false` when
 *   scene structure or rigid-assembly grouping changed and the world must be
 *   rebuilt from scratch.
 */
export function syncPersistentCollisionWorld(
  world: IPersistentCollisionWorld,
): boolean {
  if (world.unsupportedForPersistent) return false;

  // 1. Zero-allocation structural verification over the flattened scene DFS.
  const nodes: readonly IPersistentSceneNode[] = world.nodes;
  for (let i: number = 0; i < nodes.length; ++i) {
    const snap: IPersistentSceneNode = nodes[i]!;
    const obj: THREE.Object3D = snap.object;
    if (
      obj.visible !== snap.visible ||
      obj.name !== snap.name ||
      obj.userData[ASSEMBLY] !== snap.assemblyRecord ||
      obj.userData[JOINTED] !== snap.jointedRecord
    )
      return false;
    if (snap.visible) {
      const children: readonly THREE.Object3D[] = obj.children;
      if (children.length !== snap.childCount) return false;
      for (let c: number = 0; c < snap.childCount; ++c)
        if (children[c] !== snap.children[c]) return false;
    }
  }

  // 2. Check tracked rigid-assembly roots; if any moved internally, rebuild
  // cleanly so group splits and hinged contacts remain exact.
  const assemblies: readonly IPersistentAssemblyEntry[] = world.assemblies;
  for (let i: number = 0; i < assemblies.length; ++i) {
    if (!sameAssemblyMatrices(assemblies[i]!)) return false;
  }

  // 3. Detect dirty proxies and migrate between `DYNAMIC_SET` and `FIXED_SET`.
  const proxies: readonly IPersistentBodyProxy[] = world.proxies;
  const dirtyProxies: number[] = world.dirtyProxies;
  dirtyProxies.length = 0;
  const dirtyPairs: Set<IPersistentBroadphasePair> = world.dirtyPairs;
  dirtyPairs.clear();
  const readings: ICollisionGeometryReadings = world.readings;
  let boundedChanged: boolean = false;

  for (let i: number = 0; i < proxies.length; ++i) {
    const p: IPersistentBodyProxy = proxies[i]!;
    const mesh: THREE.Mesh = p.mesh;
    // A material edited in place can change collision admission without a
    // new material object. Reuse that decision when replacing the proxy.
    const stock: boolean = supportsStockDisplayedMaterial(mesh, "collision");
    const changed: boolean =
      p.isSkinned ||
      mesh.geometry !== p.geometry ||
      mesh.material !== p.material ||
      !sameMatrix16(p.worldElements, mesh.matrixWorld.elements) ||
      stock !== p.stock ||
      (p.rigid !== undefined &&
        (readings.readRigid === undefined ||
          readings.readRigid(mesh.geometry) !== p.rigid));

    if (!changed) {
      if (p.bounded && p.stage < STAGE_FIXED) {
        ++p.stage;
        if (p.stage === STAGE_FIXED && p.leaf !== null) {
          removeDynamicAabbLeaf(world.dynamicTree, p.leaf);
          p.leaf = insertDynamicAabbLeaf(
            world.fixedTree,
            p.padMinX,
            p.padMinY,
            p.padMinZ,
            p.padMaxX,
            p.padMaxY,
            p.padMaxZ,
            i,
          );
        }
      }
      continue;
    }

    const wasBounded: boolean = p.bounded;
    placePersistentProxyGeometry(p, readings, stock);
    if (wasBounded !== p.bounded) boundedChanged = true;

    if (p.bounded) {
      if (p.stage === STAGE_FIXED && p.leaf !== null) {
        // Fixed -> dynamic promotion (Bullet3 `btDbvtBroadphase::setAabb`).
        removeDynamicAabbLeaf(world.fixedTree, p.leaf);
        p.leaf = insertDynamicAabbLeaf(
          world.dynamicTree,
          p.padMinX - DYNAMIC_FAT_MARGIN,
          p.padMinY - DYNAMIC_FAT_MARGIN,
          p.padMinZ - DYNAMIC_FAT_MARGIN,
          p.padMaxX + DYNAMIC_FAT_MARGIN,
          p.padMaxY + DYNAMIC_FAT_MARGIN,
          p.padMaxZ + DYNAMIC_FAT_MARGIN,
          i,
        );
      } else if (p.leaf !== null) {
        p.leaf = updateDynamicAabbLeaf(
          world.dynamicTree,
          p.leaf,
          p.padMinX,
          p.padMinY,
          p.padMinZ,
          p.padMaxX,
          p.padMaxY,
          p.padMaxZ,
          DYNAMIC_FAT_MARGIN,
        );
      } else {
        p.leaf = insertDynamicAabbLeaf(
          world.dynamicTree,
          p.padMinX - DYNAMIC_FAT_MARGIN,
          p.padMinY - DYNAMIC_FAT_MARGIN,
          p.padMinZ - DYNAMIC_FAT_MARGIN,
          p.padMaxX + DYNAMIC_FAT_MARGIN,
          p.padMaxY + DYNAMIC_FAT_MARGIN,
          p.padMaxZ + DYNAMIC_FAT_MARGIN,
          i,
        );
      }
      p.stage = 0;
    } else if (p.leaf !== null) {
      removeDynamicAabbLeaf(
        p.stage === STAGE_FIXED ? world.fixedTree : world.dynamicTree,
        p.leaf,
      );
      p.leaf = null;
      p.stage = 0;
    }
    dirtyProxies.push(i);
  }

  if (boundedChanged) {
    const unbounded: string[] = [];
    const proxyList: string[] = [];
    for (let i: number = 0; i < proxies.length; ++i) {
      const p: IPersistentBodyProxy = proxies[i]!;
      if (!p.bounded) unbounded.push(p.id);
      if (
        p.part.geometry?.kind === "shape" &&
        p.part.geometry.basis === "proxy"
      )
        proxyList.push(p.id);
    }
    unbounded.sort(compareCodeUnits);
    proxyList.sort(compareCodeUnits);
    world.unboundedParts = unbounded;
    world.proxyParts = proxyList;
  }

  // 4. Revalidate existing pairs touching any dirty proxy (prune separated,
  // mark surviving overlaps dirty). Static-vs-static pairs are untouched.
  const pairCache: Map<string, IPersistentBroadphasePair> = world.pairCache;
  for (let d: number = 0; d < dirtyProxies.length; ++d) {
    const p: IPersistentBodyProxy = proxies[dirtyProxies[d]!]!;
    for (const pair of p.pairs.values()) {
      const a: IPersistentBodyProxy = pair.first;
      const b: IPersistentBodyProxy = pair.second;
      if (
        !a.bounded ||
        !b.bounded ||
        a.padMaxX < b.padMinX ||
        b.padMaxX < a.padMinX ||
        a.padMaxY < b.padMinY ||
        b.padMaxY < a.padMinY ||
        a.padMaxZ < b.padMinZ ||
        b.padMaxZ < a.padMinZ
      ) {
        pairCache.delete(pair.key);
        a.pairs.delete(b.index);
        b.pairs.delete(a.index);
        dirtyPairs.delete(pair);
      } else {
        pair.dirty = true;
        dirtyPairs.add(pair);
      }
    }
  }

  // 5. Query `fixedTree` (DYNAMIC vs FIXED) and `dynamicTree` (DYNAMIC vs
  // DYNAMIC) for every dirty bounded proxy.
  const stack: IDynamicAabbNode[] = world.queryStack;
  // The dirty proxy being queried; one overlap visitor serves every query.
  let queried: IPersistentBodyProxy;
  function onOverlap(otherIdx: number): void {
    const p: IPersistentBodyProxy = queried;
    // A surviving pair was revalidated above; only a new overlap names its key.
    if (otherIdx === p.index || p.pairs.has(otherIdx)) return;
    const other: IPersistentBodyProxy = proxies[otherIdx]!;
    if (!other.bounded) return;
    if (p.groupKey !== "" && p.groupKey === other.groupKey) return;
    if (p.excludedIndices.has(otherIdx)) return;
    if (
      p.padMaxX < other.padMinX ||
      other.padMaxX < p.padMinX ||
      p.padMaxY < other.padMinY ||
      other.padMaxY < p.padMinY ||
      p.padMaxZ < other.padMinZ ||
      other.padMaxZ < p.padMinZ
    )
      return;
    const [first, second]: [IPersistentBodyProxy, IPersistentBodyProxy] =
      compareCodeUnits(p.id, other.id) < 0 ? [p, other] : [other, p];
    const key: string = `${first.id}\u0000${second.id}`;
    const entry: IPersistentBroadphasePair = {
      key,
      first,
      second,
      dirty: true,
      hit: null,
      unavailable: false,
      outcome: null,
      give: 0,
      topologyA: null,
      topologyB: null,
      relElements: null,
      scaleAx: 0,
      scaleAy: 0,
      scaleAz: 0,
      scaleBx: 0,
      scaleBy: 0,
      scaleBz: 0,
      certifiedGap: 0,
    };
    pairCache.set(key, entry);
    first.pairs.set(second.index, entry);
    second.pairs.set(first.index, entry);
    dirtyPairs.add(entry);
  }

  for (let d: number = 0; d < dirtyProxies.length; ++d) {
    const p: IPersistentBodyProxy = proxies[dirtyProxies[d]!]!;
    if (!p.bounded) continue;
    queried = p;
    queryDynamicAabbTree(
      world.fixedTree,
      p.padMinX,
      p.padMinY,
      p.padMinZ,
      p.padMaxX,
      p.padMaxY,
      p.padMaxZ,
      stack,
      onOverlap,
    );
    queryDynamicAabbTree(
      world.dynamicTree,
      p.padMinX,
      p.padMinY,
      p.padMinZ,
      p.padMaxX,
      p.padMaxY,
      p.padMaxZ,
      stack,
      onOverlap,
    );
  }

  return true;
}

function compareCodeUnits(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function sameAssemblyMatrices(entry: IPersistentAssemblyEntry): boolean {
  if (entry.bound === undefined) return false;
  const cached: Float64Array = entry.memberElements;
  if (sameMatrix16(entry.rootElements, entry.root.matrixWorld.elements)) {
    let allSame: boolean = true;
    for (let i: number = 0; i < entry.bound.length; ++i) {
      const elements: readonly number[] =
        entry.bound[i]!.part.matrixWorld.elements;
      const base: number = i * 16;
      for (let j: number = 0; j < 16; ++j)
        if (cached[base + j] !== elements[j]) {
          allSame = false;
          break;
        }
      if (!allSame) break;
    }
    if (allSame) return true;
  }

  // A rigid assembly that moves or spins as a single welded body keeps its
  // exact group assignment as long as every member still shares the same
  // root-relative motion (`root^-1 * part * inverseBuilt`, matching
  // `readCollisionAssemblyGroups.ts` / MuJoCo `body_weldid`).
  if (entry.hinged || Math.abs(entry.root.matrixWorld.determinant()) <= 1e-18)
    return false;
  SCRATCH_ASM_INV.copy(entry.root.matrixWorld).invert();
  const first: readonly number[] = SCRATCH_ASM_FIRST.elements;
  for (let i: number = 0; i < entry.bound.length; ++i) {
    const member: IBoundAssemblyPart = entry.bound[i]!;
    SCRATCH_ASM_CUR.multiplyMatrices(SCRATCH_ASM_INV, member.part.matrixWorld);
    if (i === 0) {
      SCRATCH_ASM_FIRST.multiplyMatrices(SCRATCH_ASM_CUR, member.inverseBuilt);
    } else {
      SCRATCH_ASM_MOTION.multiplyMatrices(SCRATCH_ASM_CUR, member.inverseBuilt);
      const moved: readonly number[] = SCRATCH_ASM_MOTION.elements;
      for (let j: number = 0; j < 16; ++j) {
        const a: number = first[j]!;
        const b: number = moved[j]!;
        if (Math.abs(a - b) > 2 ** -20 * Math.max(1, Math.abs(a), Math.abs(b)))
          return false;
      }
    }
  }
  entry.rootElements.set(entry.root.matrixWorld.elements);
  for (let i: number = 0; i < entry.bound.length; ++i)
    cached.set(entry.bound[i]!.part.matrixWorld.elements, i * 16);
  return true;
}
