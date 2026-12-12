import { AutoMovieEnginePhysics } from "@automovie/engine";
import type {
  IAutoMoviePreparePhysicalGeometry,
  IAutoMovieSceneCollision,
  IAutoMovieSubjectBox,
} from "@automovie/interface";
import * as THREE from "three";

import type { AutoMovieRenderCollisionSource } from "../../scene/AutoMovieRenderCollisionSource";
import type { IRigidGeometry } from "../displayed-geometry/IRigidGeometry";
import { placeDisplayedBox } from "../displayed-geometry/placeDisplayedBox";
import { readRigidDisplayedGeometry } from "../displayed-geometry/readRigidDisplayedGeometry";
import { readSkinnedDisplayEnvelope } from "../displayed-geometry/readSkinnedDisplayEnvelope";
import { supportsStockDisplayedMaterial } from "../displayed-geometry/supportsStockDisplayedMaterial";
import { segmentOf } from "../inspection-identity/segmentOf";
import { isMorphRegionMesh } from "../scene-assembly/isMorphRegionMesh";
import { PosedSkinnedMesh } from "../skeletal-pose/PosedSkinnedMesh";
import { isAutoMovieSkinnedMesh } from "../three-kinds/isAutoMovieSkinnedMesh";
import { isInstancedMesh } from "../three-kinds/isInstancedMesh";
import { isMesh } from "../three-kinds/isMesh";
import { ASSEMBLY } from "./ASSEMBLY";
import type { IAssemblyPart } from "./IAssemblyPart";
import type { IBoundAssemblyPart } from "./IBoundAssemblyPart";
import type { ICollectCollisionPartsBudget } from "./ICollectCollisionPartsBudget";
import type { ICollisionGeometryReadings } from "./ICollisionGeometryReadings";
import type { ICollisionPartOwner } from "./ICollisionPartOwner";
import type { ICollisionPartSurface } from "./ICollisionPartSurface";
import type { ICollisionTopology } from "./ICollisionTopology";
import type { IDynamicAabbNode } from "./IDynamicAabbNode";
import type { IDynamicAabbTree } from "./IDynamicAabbTree";
import type { IJointedRecord } from "./IJointedRecord";
import type { IPersistentAssemblyEntry } from "./IPersistentAssemblyEntry";
import type { IPersistentBodyProxy } from "./IPersistentBodyProxy";
import type { IPersistentBroadphasePair } from "./IPersistentBroadphasePair";
import type { IPersistentCollisionWorld } from "./IPersistentCollisionWorld";
import type { IPersistentSceneNode } from "./IPersistentSceneNode";
import { JOINTED } from "./JOINTED";
import { RIGID_SURFACE_SNAPSHOTS } from "./RIGID_SURFACE_SNAPSHOTS";
import { createDynamicAabbTree } from "./createDynamicAabbTree";
import { drawsMorphTargets } from "./drawsMorphTargets";
import { insertDynamicAabbLeaf } from "./insertDynamicAabbLeaf";
import { prepareLazyCollisionSurface } from "./prepareLazyCollisionSurface";
import { queryDynamicAabbTree } from "./queryDynamicAabbTree";
import { readBoundAssemblyParts } from "./readBoundAssemblyParts";
import { readBoundCollisionCord } from "./readBoundCollisionCord";
import { readCollisionAssemblyContacts } from "./readCollisionAssemblyContacts";
import { readCollisionAssemblyGroups } from "./readCollisionAssemblyGroups";
import { readCollisionJointedBody } from "./readCollisionJointedBody";
import { readCollisionTopology } from "./readCollisionTopology";
import { readCollisionWorldBox } from "./readCollisionWorldBox";
import { readSkin } from "./readSkin";

const UNBOUNDED_SURFACE_BUDGET: ICollectCollisionPartsBudget = {
  posedVertices: Number.MAX_SAFE_INTEGER,
};
/**
 * Build a persistent layered broadphase world from a placed scene root.
 *
 * Indexes the scene graph once in DFS traversal order, resolves rigid-assembly
 * groups and jointed-body exclusions into dense integer indices, inserts all
 * bounded bodies into the `DYNAMIC_SET` AABB tree (`btDbvtBroadphase`, Bullet3
 * `d3afe76132fc`, zlib), and populates the initial `OverlappingPairCache`.
 */
export function createPersistentCollisionWorld(
  root: THREE.Object3D,
  layerId: string,
  readings: ICollisionGeometryReadings,
): IPersistentCollisionWorld {
  const nodes: IPersistentSceneNode[] = [];
  const frontiers: Map<
    THREE.Object3D,
    ReadonlyMap<string, readonly THREE.Object3D[]>
  > = new Map();
  const meshEntries: {
    readonly mesh: THREE.Mesh;
    readonly path: string;
    readonly group: IAutoMovieSceneCollision.IGroup | undefined;
  }[] = [];
  const assemblySpecs: {
    readonly root: THREE.Object3D;
    readonly path: string;
    readonly record: readonly IAssemblyPart[];
    readonly bound: readonly IBoundAssemblyPart[] | undefined;
    readonly grouped: readonly ReadonlySet<THREE.Object3D>[];
    readonly groupsByObject: Map<
      THREE.Object3D,
      IAutoMovieSceneCollision.IGroup
    >;
  }[] = [];
  const declarations: {
    readonly root: THREE.Object3D;
    readonly path: string;
    readonly jointed: AutoMovieRenderCollisionSource.IJointedBody;
  }[] = [];

  interface IPendingItem {
    readonly object: THREE.Object3D;
    readonly anchor: THREE.Object3D;
    readonly base: string;
    readonly indices: string;
    readonly assemblyGroups:
      | Map<THREE.Object3D, IAutoMovieSceneCollision.IGroup>
      | undefined;
  }

  const pending: IPendingItem[] = [
    {
      object: root,
      anchor: root,
      base: "",
      indices: "",
      assemblyGroups: undefined,
    },
  ];
  let unsupportedForPersistent: boolean = false;

  while (pending.length > 0) {
    const item: IPendingItem = pending.pop()!;
    const object: THREE.Object3D = item.object;
    const assemblyRecord: readonly IAssemblyPart[] | undefined =
      object.userData[ASSEMBLY];
    const jointedRecord: IJointedRecord | undefined = object.userData[JOINTED];
    const children: readonly THREE.Object3D[] = object.children;
    nodes.push({
      object,
      visible: object.visible,
      name: object.name,
      childCount: object.visible ? children.length : 0,
      children: object.visible ? [...children] : [],
      assemblyRecord,
      jointedRecord,
    });
    if (!object.visible) continue;

    const entityPath: () => string = (): string =>
      (item.base === "" ? "scene" : item.base) +
      (item.indices === "" ? "" : `.${item.indices}`);
    const jointed: AutoMovieRenderCollisionSource.IJointedBody | undefined =
      readCollisionJointedBody(object);
    if (jointed !== undefined)
      declarations.push({ root: object, path: entityPath(), jointed });

    let assemblyGroups:
      | Map<THREE.Object3D, IAutoMovieSceneCollision.IGroup>
      | undefined = item.assemblyGroups;
    const grouped: readonly ReadonlySet<THREE.Object3D>[] | undefined =
      readCollisionAssemblyGroups(object);
    if (grouped !== undefined && assemblyRecord !== undefined) {
      const path: string = entityPath();
      const map: Map<THREE.Object3D, IAutoMovieSceneCollision.IGroup> =
        new Map();
      grouped.forEach(
        (members: ReadonlySet<THREE.Object3D>, k: number): void => {
          const group: IAutoMovieSceneCollision.IGroup = {
            id: k === 0 ? path : `${path}#${k}`,
            kind: "rigid-assembly",
          };
          for (const member of members) map.set(member, group);
        },
      );
      assemblyGroups = map;
      assemblySpecs.push({
        root: object,
        path,
        record: assemblyRecord,
        bound: readBoundAssemblyParts(object, assemblyRecord),
        grouped,
        groupsByObject: map,
      });
    }

    // A morph region piece is read with the part mesh it hangs under.
    if (isMesh(object) && !isMorphRegionMesh(object)) {
      if (
        readBoundCollisionCord(object) !== undefined ||
        isInstancedMesh(object)
      ) {
        unsupportedForPersistent = true;
      } else {
        meshEntries.push({
          mesh: object,
          path: entityPath(),
          group: assemblyGroups?.get(object),
        });
      }
    }

    for (let i: number = children.length - 1; i >= 0; --i) {
      const child: THREE.Object3D = children[i]!;
      if (!child.visible) {
        nodes.push({
          object: child,
          visible: false,
          name: child.name,
          childCount: 0,
          children: [],
          assemblyRecord: child.userData[ASSEMBLY],
          jointedRecord: child.userData[JOINTED],
        });
        continue;
      }
      if (child.name !== "") {
        const segment: string = segmentOf(item.anchor, child, frontiers);
        pending.push({
          object: child,
          anchor: child,
          base: item.base === "" ? segment : `${item.base}/${segment}`,
          indices: "",
          assemblyGroups,
        });
      } else {
        pending.push({
          object: child,
          anchor: item.anchor,
          base: item.base,
          indices:
            item.indices === ""
              ? `children[${i}]`
              : `${item.indices}.children[${i}]`,
          assemblyGroups,
        });
      }
    }
  }

  const dynamicTree: IDynamicAabbTree = createDynamicAabbTree();
  const fixedTree: IDynamicAabbTree = createDynamicAabbTree();
  const proxies: IPersistentBodyProxy[] = [];
  const proxyById: Map<string, IPersistentBodyProxy> = new Map();
  const proxyByMesh: Map<THREE.Object3D, IPersistentBodyProxy> = new Map();

  if (unsupportedForPersistent) {
    return {
      root,
      layerId,
      readings,
      nodes,
      proxies,
      proxyById,
      assemblies: [],
      bodies: [],
      owners: new Map(),
      exclusions: new Map(),
      unboundedParts: [],
      proxyParts: [],
      internalGroups: [],
      dynamicTree,
      fixedTree,
      pairCache: new Map(),
      queryStack: [],
      dirtyProxies: [],
      dirtyPairs: new Set(),
      unsupportedForPersistent: true,
    };
  }

  const unboundedParts: string[] = [];
  const proxyParts: string[] = [];
  const internalGroupMap: Map<string, IAutoMovieSceneCollision.IGroup> =
    new Map();

  for (let i: number = 0; i < meshEntries.length; ++i) {
    const entry: (typeof meshEntries)[number] = meshEntries[i]!;
    const gKey: string = groupKeyOf(entry.group);
    if (entry.group !== undefined && !internalGroupMap.has(gKey))
      internalGroupMap.set(gKey, { ...entry.group });
    const proxy: IPersistentBodyProxy = {
      index: i,
      mesh: entry.mesh,
      id: entry.path,
      isSkinned: isAutoMovieSkinnedMesh(entry.mesh),
      group: entry.group,
      groupKey: gKey,
      owner: undefined,
      excludedIndices: new Set(),
      geometry: entry.mesh.geometry,
      material: entry.mesh.material,
      rigid: undefined,
      worldElements: new Float64Array(16),
      part: { id: entry.path, geometry: null },
      surface: undefined,
      reason: undefined,
      shapeCollider: null,
      rawMinX: 0,
      rawMinY: 0,
      rawMinZ: 0,
      rawMaxX: 0,
      rawMaxY: 0,
      rawMaxZ: 0,
      padMinX: 0,
      padMinY: 0,
      padMinZ: 0,
      padMaxX: 0,
      padMaxY: 0,
      padMaxZ: 0,
      margin: 0,
      bounded: false,
      leaf: null,
      stage: 0,
      movedThisFrame: true,
      motionPose: undefined,
      pairs: new Set(),
    };
    populateProxyGeometry(proxy, readings);
    if (!proxy.bounded) unboundedParts.push(proxy.id);
    if (
      proxy.part.geometry?.kind === "shape" &&
      proxy.part.geometry.basis === "proxy"
    )
      proxyParts.push(proxy.id);
    proxies.push(proxy);
    proxyById.set(proxy.id, proxy);
    proxyByMesh.set(entry.mesh, proxy);
  }

  const exclusions: Map<string, Set<string>> = new Map();
  const owners: Map<string, ICollisionPartOwner> = new Map();
  const bodies: string[] = [];

  function excludePair(a: IPersistentBodyProxy, b: IPersistentBodyProxy): void {
    a.excludedIndices.add(b.index);
    b.excludedIndices.add(a.index);
    let setA: Set<string> | undefined = exclusions.get(a.id);
    if (setA === undefined) exclusions.set(a.id, (setA = new Set()));
    setA.add(b.id);
    let setB: Set<string> | undefined = exclusions.get(b.id);
    if (setB === undefined) exclusions.set(b.id, (setB = new Set()));
    setB.add(a.id);
  }

  for (const { path: body, jointed } of declarations) {
    let any: boolean = false;
    for (const part of jointed.parts) {
      const proxy: IPersistentBodyProxy | undefined = proxyByMesh.get(part);
      if (proxy === undefined) continue;
      const owner: ICollisionPartOwner = { body, give: jointed.give };
      proxy.owner = owner;
      owners.set(proxy.id, owner);
      any = true;
    }
    for (const [a, b] of jointed.exclusions) {
      const pa: IPersistentBodyProxy | undefined = proxyByMesh.get(a);
      const pb: IPersistentBodyProxy | undefined = proxyByMesh.get(b);
      if (pa !== undefined && pb !== undefined) excludePair(pa, pb);
    }
    if (any) bodies.push(body);
  }

  const assemblies: IPersistentAssemblyEntry[] = [];
  for (const spec of assemblySpecs) {
    const memberIndices: number[] = [];
    for (const obj of spec.groupsByObject.keys()) {
      const p: IPersistentBodyProxy | undefined = proxyByMesh.get(obj);
      if (p !== undefined) memberIndices.push(p.index);
    }
    const memberElements: Float64Array = new Float64Array(
      (spec.bound?.length ?? 0) * 16,
    );
    if (spec.bound !== undefined) {
      for (let i: number = 0; i < spec.bound.length; ++i)
        memberElements.set(spec.bound[i]!.part.matrixWorld.elements, i * 16);
    }
    const hinged: boolean = spec.grouped.length > 1;
    if (hinged) {
      const contacts: ReadonlySet<string> | undefined =
        readCollisionAssemblyContacts(spec.root);
      if (contacts !== undefined && contacts.size > 0) {
        const byUuid: Map<string, { part: THREE.Object3D; group: number }> =
          new Map();
        spec.grouped.forEach(
          (set: ReadonlySet<THREE.Object3D>, g: number): void => {
            for (const part of set) byUuid.set(part.uuid, { part, group: g });
          },
        );
        for (const pair of contacts) {
          const [u, v]: string[] = pair.split("|");
          const a: { part: THREE.Object3D; group: number } | undefined =
            byUuid.get(u!);
          const b: { part: THREE.Object3D; group: number } | undefined =
            byUuid.get(v!);
          if (a === undefined || b === undefined || a.group === b.group)
            continue;
          const pa: IPersistentBodyProxy | undefined = proxyByMesh.get(a.part);
          const pb: IPersistentBodyProxy | undefined = proxyByMesh.get(b.part);
          if (pa !== undefined && pb !== undefined) excludePair(pa, pb);
        }
      }
    }
    assemblies.push({
      root: spec.root,
      path: spec.path,
      record: spec.record,
      bound: spec.bound,
      memberProxyIndices: memberIndices,
      rootElements: new Float64Array(spec.root.matrixWorld.elements),
      memberElements,
      groupsByObject: spec.groupsByObject,
      hinged,
    });
  }

  const pairCache: Map<string, IPersistentBroadphasePair> = new Map();
  const dirtyPairs: Set<IPersistentBroadphasePair> = new Set();
  const queryStack: IDynamicAabbNode[] = [];
  const dirtyProxies: number[] = [];

  for (let i: number = 0; i < proxies.length; ++i) {
    const p: IPersistentBodyProxy = proxies[i]!;
    dirtyProxies.push(i);
    if (!p.bounded) continue;
    // Query existing inserted proxies before inserting `p` to visit each pair once.
    queryDynamicAabbTree(
      dynamicTree,
      p.padMinX,
      p.padMinY,
      p.padMinZ,
      p.padMaxX,
      p.padMaxY,
      p.padMaxZ,
      queryStack,
      (otherIdx: number): void => {
        const other: IPersistentBodyProxy = proxies[otherIdx]!;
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
        first.pairs.add(entry);
        second.pairs.add(entry);
        dirtyPairs.add(entry);
      },
    );
    p.leaf = insertDynamicAabbLeaf(
      dynamicTree,
      p.padMinX - DYNAMIC_FAT_MARGIN,
      p.padMinY - DYNAMIC_FAT_MARGIN,
      p.padMinZ - DYNAMIC_FAT_MARGIN,
      p.padMaxX + DYNAMIC_FAT_MARGIN,
      p.padMaxY + DYNAMIC_FAT_MARGIN,
      p.padMaxZ + DYNAMIC_FAT_MARGIN,
      i,
    );
  }

  unboundedParts.sort(compareCodeUnits);
  proxyParts.sort(compareCodeUnits);
  const internalGroups: IAutoMovieSceneCollision.IGroup[] = [
    ...internalGroupMap.values(),
  ].sort(
    (
      a: IAutoMovieSceneCollision.IGroup,
      b: IAutoMovieSceneCollision.IGroup,
    ): number =>
      compareCodeUnits(a.id, b.id) || compareCodeUnits(a.kind, b.kind),
  );

  return {
    root,
    layerId,
    readings,
    nodes,
    proxies,
    proxyById,
    assemblies,
    bodies,
    owners,
    exclusions,
    unboundedParts,
    proxyParts,
    internalGroups,
    dynamicTree,
    fixedTree,
    pairCache,
    queryStack,
    dirtyProxies,
    dirtyPairs,
    unsupportedForPersistent: false,
  };
}

const DYNAMIC_FAT_MARGIN: number = 0.02;

function compareCodeUnits(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function groupKeyOf(
  group: IAutoMovieSceneCollision.IGroup | undefined,
): string {
  return group === undefined ? "" : `${group.kind}\0${group.id}`;
}

/**
 * Populate a proxy's part, surface, reason, and padded broadphase AABB from its
 * current mesh transform, geometry, and material.
 */
function populateProxyGeometry(
  proxy: IPersistentBodyProxy,
  readings: ICollisionGeometryReadings,
): void {
  const mesh: THREE.Mesh = proxy.mesh;
  const identity: Omit<IAutoMovieSceneCollision.IPart, "geometry"> = {
    id: proxy.id,
    ...(proxy.group === undefined ? {} : { group: proxy.group }),
  };
  proxy.geometry = mesh.geometry;
  proxy.material = mesh.material;
  const elements: readonly number[] = mesh.matrixWorld.elements;
  for (let i: number = 0; i < 16; ++i) proxy.worldElements[i] = elements[i]!;
  proxy.motionPose = undefined;
  proxy.shapeCollider = null;
  proxy.surface = undefined;
  proxy.reason = undefined;
  proxy.bounded = false;

  function setUnbounded(reason: string): void {
    proxy.part = { ...identity, geometry: null };
    proxy.reason = reason;
    proxy.rigid = undefined;
  }

  function applyBounds(bounds: IAutoMovieSubjectBox): void {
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

  if (!supportsStockDisplayedMaterial(mesh))
    return setUnbounded("custom-appearance");
  if (drawsMorphTargets(mesh)) return setUnbounded("morph-targets");
  const skin: PosedSkinnedMesh | undefined = isAutoMovieSkinnedMesh(mesh)
    ? mesh
    : undefined;
  if (skin === undefined && mesh.constructor !== THREE.Mesh)
    return setUnbounded("custom-mesh");
  if (skin !== undefined) {
    proxy.rigid = undefined;
    const topology: ICollisionTopology | null = readCollisionTopology(
      mesh.geometry,
    );
    if (topology === null) return setUnbounded("no-displayed-geometry");
    let admitted: boolean = false;
    const bounds: IAutoMovieSubjectBox | "budget" | null =
      readSkinnedDisplayEnvelope(skin, (): boolean => {
        admitted = true;
        return true;
      });
    if (bounds === null || bounds === "budget")
      return setUnbounded("no-displayed-geometry");
    proxy.part = { ...identity, geometry: { kind: "envelope", bounds } };
    proxy.surface = {
      read: readSkin(skin, topology, UNBOUNDED_SURFACE_BUDGET, admitted),
    };
    applyBounds(bounds);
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
  const world: THREE.Matrix4 = mesh.matrixWorld.clone();
  const { topology, localBox }: IRigidGeometry = rigid;
  function placed(vertex: number, target: THREE.Vector3): THREE.Vector3 {
    return target
      .fromBufferAttribute(topology!.positions, vertex)
      .applyMatrix4(world);
  }
  const box: IAutoMoviePreparePhysicalGeometry.ICollider | null =
    localBox === null ? null : placeDisplayedBox(proxy.id, localBox, world);
  if (box !== null) {
    let surface: ICollisionPartSurface | undefined;
    if (topology !== null) {
      surface = {
        read: prepareLazyCollisionSurface(
          UNBOUNDED_SURFACE_BUDGET,
          topology,
          placed,
          0,
          undefined,
          false,
          true,
        ),
        snapshot: true,
      };
      RIGID_SURFACE_SNAPSHOTS.set(surface, { topology, world });
    }
    proxy.part = {
      ...identity,
      geometry: { kind: "shape", basis: "displayed", collider: box },
    };
    proxy.surface = surface;
    try {
      const shapeBounds: IAutoMovieSubjectBox =
        AutoMovieEnginePhysics.preparePhysicalShapeBounds(box.shape)(box.pose);
      proxy.shapeCollider = box;
      applyBounds(shapeBounds);
    } catch (_error) {
      proxy.bounded = false;
    }
    return;
  }
  if (topology === null) return setUnbounded("no-displayed-geometry");
  if (!topology.closed) return setUnbounded("open-surface");
  const bounds: IAutoMovieSubjectBox | null = readCollisionWorldBox(
    topology.bounds,
    world,
  );
  if (bounds === null) return setUnbounded("no-displayed-geometry");
  const surface: ICollisionPartSurface = {
    read: prepareLazyCollisionSurface(
      UNBOUNDED_SURFACE_BUDGET,
      topology,
      placed,
      0,
      undefined,
      false,
      true,
    ),
    snapshot: true,
  };
  RIGID_SURFACE_SNAPSHOTS.set(surface, { topology, world });
  proxy.part = { ...identity, geometry: { kind: "envelope", bounds } };
  proxy.surface = surface;
  applyBounds(bounds);
}
