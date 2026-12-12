import { AutoMovieEnginePhysics } from "@automovie/engine";
import type {
  IAutoMoviePreparePhysicalGeometry,
  IAutoMovieSceneCollision,
  IAutoMovieSubjectBox,
} from "@automovie/interface";
import * as THREE from "three";

import type { IRigidGeometry } from "../displayed-geometry/IRigidGeometry";
import { placeDisplayedBox } from "../displayed-geometry/placeDisplayedBox";
import { readRigidDisplayedGeometry } from "../displayed-geometry/readRigidDisplayedGeometry";
import { readSkinnedDisplayEnvelope } from "../displayed-geometry/readSkinnedDisplayEnvelope";
import { supportsStockDisplayedMaterial } from "../displayed-geometry/supportsStockDisplayedMaterial";
import { PosedSkinnedMesh } from "../skeletal-pose/PosedSkinnedMesh";
import { isAutoMovieSkinnedMesh } from "../three-kinds/isAutoMovieSkinnedMesh";
import type { ICollectCollisionPartsBudget } from "./ICollectCollisionPartsBudget";
import type { ICollisionGeometryReadings } from "./ICollisionGeometryReadings";
import type { ICollisionTopology } from "./ICollisionTopology";
import type { IPersistentBodyProxy } from "./IPersistentBodyProxy";
import { prepareRigidCollisionSurface } from "./prepareRigidCollisionSurface";
import { readCollisionTopology } from "./readCollisionTopology";
import { readCollisionWorldBox } from "./readCollisionWorldBox";
import { readSkin } from "./readSkin";

const UNBOUNDED_SURFACE_BUDGET: ICollectCollisionPartsBudget = {
  posedVertices: Number.MAX_SAFE_INTEGER,
};

/**
 * Place a persistent proxy from its mesh's current transform, geometry and
 * material: its part, surface, unbounded reason and padded broadphase AABB.
 *
 * World creation and every incremental synchronization place proxies through
 * this one function, so a proxy reads the same whether new or moved.
 */
export function placePersistentProxyGeometry(
  proxy: IPersistentBodyProxy,
  readings: ICollisionGeometryReadings,
  stock: boolean = supportsStockDisplayedMaterial(proxy.mesh, "collision"),
): void {
  const mesh: THREE.Mesh = proxy.mesh;
  proxy.geometry = mesh.geometry;
  proxy.material = mesh.material;
  const elements: readonly number[] = mesh.matrixWorld.elements;
  for (let i: number = 0; i < 16; ++i) proxy.worldElements[i] = elements[i]!;
  proxy.shapeCollider = null;
  proxy.surface = undefined;
  proxy.reason = undefined;
  proxy.bounded = false;

  proxy.stock = stock;
  if (!proxy.stock) return setUnbounded(proxy, "custom-appearance");
  if (mesh.geometry.morphAttributes.position?.length)
    return setUnbounded(proxy, "morph-targets");
  const skin: PosedSkinnedMesh | undefined = isAutoMovieSkinnedMesh(mesh)
    ? mesh
    : undefined;
  if (skin === undefined && mesh.constructor !== THREE.Mesh)
    return setUnbounded(proxy, "custom-mesh");
  if (skin !== undefined) {
    proxy.rigid = undefined;
    const topology: ICollisionTopology | null = readCollisionTopology(
      mesh.geometry,
    );
    if (topology === null) return setUnbounded(proxy, "no-displayed-geometry");
    let admitted: boolean = false;
    const bounds: IAutoMovieSubjectBox | "budget" | null =
      readSkinnedDisplayEnvelope(skin, (): boolean => {
        admitted = true;
        return true;
      });
    if (bounds === null || bounds === "budget")
      return setUnbounded(proxy, "no-displayed-geometry");
    proxy.part = partOf(proxy, { kind: "envelope", bounds });
    proxy.surface = {
      read: readSkin(skin, topology, UNBOUNDED_SURFACE_BUDGET, admitted),
    };
    applyBounds(proxy, bounds);
    return;
  }

  let rigid: IRigidGeometry | undefined =
    readings.readRigid !== undefined
      ? readings.readRigid(mesh.geometry)
      : readings.rigid.get(mesh.geometry);
  if (rigid === undefined) {
    rigid = readRigidDisplayedGeometry(mesh.geometry);
    readings.rigid.set(mesh.geometry, rigid);
  }
  proxy.rigid = rigid;
  // Observers keep the surface of every placement, so its world matrix is a
  // copy that later placements never touch.
  const world: THREE.Matrix4 = mesh.matrixWorld.clone();
  const { topology, localBox }: IRigidGeometry = rigid;
  const box: IAutoMoviePreparePhysicalGeometry.ICollider | null =
    localBox === null ? null : placeDisplayedBox(proxy.id, localBox, world);
  if (box !== null) {
    proxy.part = partOf(proxy, {
      kind: "shape",
      basis: "displayed",
      collider: box,
    });
    proxy.surface =
      topology === null
        ? undefined
        : prepareRigidCollisionSurface(UNBOUNDED_SURFACE_BUDGET, topology, world);
    try {
      const shapeBounds: IAutoMovieSubjectBox =
        AutoMovieEnginePhysics.preparePhysicalShapeBounds(box.shape)(box.pose);
      proxy.shapeCollider = box;
      applyBounds(proxy, shapeBounds);
    } catch (_error) {
      proxy.bounded = false;
    }
    return;
  }
  if (topology === null) return setUnbounded(proxy, "no-displayed-geometry");
  if (!topology.closed) return setUnbounded(proxy, "open-surface");
  const bounds: IAutoMovieSubjectBox | null = readCollisionWorldBox(
    topology.bounds,
    world,
  );
  if (bounds === null) return setUnbounded(proxy, "no-displayed-geometry");
  proxy.part = partOf(proxy, { kind: "envelope", bounds });
  proxy.surface = prepareRigidCollisionSurface(
    UNBOUNDED_SURFACE_BUDGET,
    topology,
    world,
  );
  applyBounds(proxy, bounds);
}

/**
 * Build a placement's part in one object: observers keep the part of every
 * placement, so it is never reused.
 */
function partOf(
  proxy: IPersistentBodyProxy,
  geometry: IAutoMovieSceneCollision.IPart["geometry"],
): IAutoMovieSceneCollision.IPart {
  return proxy.group === undefined
    ? { id: proxy.id, geometry }
    : { id: proxy.id, group: proxy.group, geometry };
}

/** Leave a proxy out of the broadphase with the reason it has no geometry. */
function setUnbounded(proxy: IPersistentBodyProxy, reason: string): void {
  proxy.part = partOf(proxy, null);
  proxy.reason = reason;
  proxy.rigid = undefined;
}

/**
 * Store a proxy's world bounds, padded by 32 float32 epsilons scaled by their
 * largest coordinate magnitude (at least 1); inverted bounds leave it out of
 * the broadphase.
 */
function applyBounds(
  proxy: IPersistentBodyProxy,
  bounds: IAutoMovieSubjectBox,
): void {
  if (
    bounds.min.x > bounds.max.x ||
    bounds.min.y > bounds.max.y ||
    bounds.min.z > bounds.max.z
  ) {
    proxy.bounded = false;
    return;
  }
  const margin: number =
    32 *
    2 ** -23 *
    Math.max(
      1,
      Math.abs(bounds.min.x),
      Math.abs(bounds.min.y),
      Math.abs(bounds.min.z),
      Math.abs(bounds.max.x),
      Math.abs(bounds.max.y),
      Math.abs(bounds.max.z),
    );
  proxy.rawMinX = bounds.min.x;
  proxy.rawMinY = bounds.min.y;
  proxy.rawMinZ = bounds.min.z;
  proxy.rawMaxX = bounds.max.x;
  proxy.rawMaxY = bounds.max.y;
  proxy.rawMaxZ = bounds.max.z;
  proxy.margin = margin;
  proxy.padMinX = bounds.min.x - margin;
  proxy.padMinY = bounds.min.y - margin;
  proxy.padMinZ = bounds.min.z - margin;
  proxy.padMaxX = bounds.max.x + margin;
  proxy.padMaxY = bounds.max.y + margin;
  proxy.padMaxZ = bounds.max.z + margin;
  proxy.bounded = true;
}
