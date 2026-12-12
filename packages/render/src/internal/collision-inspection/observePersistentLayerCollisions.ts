import type {
  IAutoMovieContactReceipt,
  IAutoMovieInspectionDiagnostics,
  IAutoMovieSceneCollision,
  IAutoMovieVector3,
} from "@automovie/interface";
import * as THREE from "three";

import type { AutoMovieRenderInspection } from "../../scene/AutoMovieRenderInspection";
import type { IAtOutcome } from "../inspection-identity/IAtOutcome";
import type { IObserveLayerSettled } from "../inspection-identity/IObserveLayerSettled";
import { COLLISION_BOUND_BUDGET_REASON } from "./COLLISION_BOUND_BUDGET_REASON";
import type { CollisionHitResolution } from "./CollisionHitResolution";
import type { CollisionSolidResult } from "./CollisionSolidResult";
import type { ICollectedCollisionParts } from "./ICollectedCollisionParts";
import type { ICollisionPartSurface } from "./ICollisionPartSurface";
import type { IFindCollisionWitnessProps } from "./IFindCollisionWitnessProps";
import type { IPersistentBodyProxy } from "./IPersistentBodyProxy";
import type { IPersistentBroadphasePair } from "./IPersistentBroadphasePair";
import type { IPersistentCollisionWorld } from "./IPersistentCollisionWorld";
import type { IRigidSurfaceSnapshot } from "./IRigidSurfaceSnapshot";
import { RIGID_SURFACE_SNAPSHOTS } from "./RIGID_SURFACE_SNAPSHOTS";
import { areLocalRigidSurfacesSeparated } from "./areLocalRigidSurfacesSeparated";
import { areRigidBoxesSeparated } from "./areRigidBoxesSeparated";
import { createCollisionFinding } from "./createCollisionFinding";
import { isLocalRigidSurfaceOutside } from "./isLocalRigidSurfaceOutside";
import { prepareCollisionSolidLookup } from "./prepareCollisionSolidLookup";
import { resolveCollisionHit } from "./resolveCollisionHit";

const SCRATCH_INV: THREE.Matrix4 = new THREE.Matrix4();
const SCRATCH_REL: THREE.Matrix4 = new THREE.Matrix4();

/**
 * Evaluate only dirty overlapping broadphase pairs in a synchronized persistent
 * collision world and emit bit-exact static collision findings, coverage, and
 * settled state for downstream motion checks.
 */
export function observePersistentLayerCollisions(
  world: IPersistentCollisionWorld,
  props: AutoMovieRenderInspection.IPlacedSceneCollisionProps,
  layer: AutoMovieRenderInspection.IPlacedSceneCollisionLayer,
): {
  readonly result: AutoMovieRenderInspection.IPlacedSceneCollisionResult;
  readonly settled: IObserveLayerSettled;
} {
  const findings: IAutoMovieInspectionDiagnostics.IFinding[] = [];
  const coverage: IAutoMovieInspectionDiagnostics.ICoverage[] = [];
  const required: boolean = layer.required ?? false;
  const shotPath: string | undefined =
    layer.shotPath ??
    (props.layers.length === 1 ? props.time.shot?.path : undefined);

  function key(...parts: string[]): string {
    return JSON.stringify([layer.id, ...parts]);
  }
  function report(
    identity: string,
    status: "checked" | IAutoMovieInspectionDiagnostics.IUnperformedCoverage["type"],
    reason: string,
    obligation: boolean = required,
    location?: Pick<IAutoMovieInspectionDiagnostics.ICoverage, "paths" | "basis">,
  ): void {
    coverage.push(
      status === "checked"
        ? {
            check: "collision",
            key: identity,
            required: obligation,
            success: true,
            ...location,
          }
        : {
            check: "collision",
            key: identity,
            required: obligation,
            success: false,
            type: status,
            reason,
            ...location,
          },
    );
  }

  // Snapshot the current frame's immutable parts/surfaces/reasons for downstream
  // motion span reuse (never mutated by subsequent frames).
  const proxies: readonly IPersistentBodyProxy[] = world.proxies;
  const parts: IAutoMovieSceneCollision.IPart[] = new Array(proxies.length);
  const surfaces: Map<string, ICollisionPartSurface> = new Map();
  const reasons: Map<string, string> = new Map();
  for (let i: number = 0; i < proxies.length; ++i) {
    const p: IPersistentBodyProxy = proxies[i]!;
    parts[i] = p.part;
    if (p.surface !== undefined) surfaces.set(p.id, p.surface);
    if (p.reason !== undefined) reasons.set(p.id, p.reason);
  }
  const collected: ICollectedCollisionParts = {
    parts,
    surfaces,
    reasons,
    boundsDeferred: false,
    truncated: false,
    exclusions: world.exclusions,
    owners: world.owners,
    bodies: world.bodies,
  };

  let readSolid: IFindCollisionWitnessProps["solidOf"] | undefined;
  function solidOf(id: string): CollisionSolidResult {
    if (readSolid === undefined) {
      const byId: Map<string, IAutoMovieSceneCollision.IPart> = new Map();
      for (const part of parts) byId.set(part.id, part);
      readSolid = prepareCollisionSolidLookup(byId, surfaces);
    }
    return readSolid(id);
  }

  const budget: AutoMovieRenderInspection.IPlacedSceneCollisionLimits = {
    ...props.limits,
  };

  // Resolve ONLY pairs touched by a moved/changed proxy. Static-vs-static pairs
  // keep their already-certified resolution from `pairCache`.
  for (const pair of world.dirtyPairs) {
    pair.dirty = false;
    pair.unavailable = false;
    const first: IPersistentBodyProxy = pair.first;
    const second: IPersistentBodyProxy = pair.second;
    const firstGeom: IAutoMovieSceneCollision.IPart["geometry"] =
      first.part.geometry;
    const secondGeom: IAutoMovieSceneCollision.IPart["geometry"] =
      second.part.geometry;
    const give: number = readGive(first, second);

    if (firstGeom?.kind === "shape" && secondGeom?.kind === "shape") {
      pair.relElements = null;
      pair.certifiedGap = 0;
      const margin: number = Math.max(first.margin, second.margin);
      let contact: IAutoMovieContactReceipt | null;
      try {
        contact = props.geometry.contact(
          firstGeom.collider,
          secondGeom.collider,
          layer.localSeconds,
          margin,
        );
      } catch (_error) {
        pair.hit = null;
        pair.outcome = null;
        pair.unavailable = true;
        continue;
      }
      if (contact === null || contact.separation > margin) {
        pair.hit = null;
        pair.outcome = null;
        continue;
      }
      const basis: "displayed" | "proxy" =
        firstGeom.basis === "displayed" && secondGeom.basis === "displayed"
          ? "displayed"
          : "proxy";
      const penetration: number = -contact.separation;
      let status: IAutoMovieSceneCollision.IFinding["status"] = "candidate";
      if (basis === "proxy") {
        if (penetration > margin) status = "proxy";
      } else if (penetration - margin > 0) status = "confirmed";
      const hit: IAutoMovieSceneCollision.IFinding = {
        first: first.id,
        second: second.id,
        seconds: layer.localSeconds,
        basis,
        status,
        separation: contact.separation,
        point: { ...contact.point },
        allowance: null,
      };
      pair.hit = hit;
      pair.outcome = resolveCollisionHit({
        hit,
        surfaces,
        solidOf,
        allowances: [],
        seconds: layer.localSeconds,
        give,
        budget,
      });
      continue;
    }

    const hit: IAutoMovieSceneCollision.IFinding = {
      first: first.id,
      second: second.id,
      seconds: layer.localSeconds,
      basis: "envelope",
      status: "candidate",
      separation: null,
      point: null,
      allowance: null,
    };
    pair.hit = hit;

    const surfA: ICollisionPartSurface | undefined = first.surface;
    const surfB: ICollisionPartSurface | undefined = second.surface;
    const snapA: IRigidSurfaceSnapshot | undefined =
      surfA !== undefined && surfA.owns === undefined
        ? RIGID_SURFACE_SNAPSHOTS.get(surfA)
        : undefined;
    const snapB: IRigidSurfaceSnapshot | undefined =
      surfB !== undefined && surfB.owns === undefined
        ? RIGID_SURFACE_SNAPSHOTS.get(surfB)
        : undefined;
    // The margin both rigid proofs below failed at, so the witness search
    // does not run them again.
    let rejected: number | undefined;

    if (
      snapA !== undefined &&
      snapB !== undefined &&
      snapA.topology.closed &&
      snapB.topology.closed
    ) {
      const scale: number = Math.max(
        1,
        Math.abs(first.rawMinX),
        Math.abs(first.rawMinY),
        Math.abs(first.rawMinZ),
        Math.abs(first.rawMaxX),
        Math.abs(first.rawMaxY),
        Math.abs(first.rawMaxZ),
        Math.abs(second.rawMinX),
        Math.abs(second.rawMinY),
        Math.abs(second.rawMinZ),
        Math.abs(second.rawMaxX),
        Math.abs(second.rawMaxY),
        Math.abs(second.rawMaxZ),
      );
      const worldMargin: number = 64 * 2 ** -23 * scale;

      if (tryReuseCoMovingClearance(pair, snapA, snapB, give, worldMargin))
        continue;

      if (
        areRigidBoxesSeparated(
          snapA.topology.bounds,
          snapA.world,
          snapB.topology.bounds,
          snapB.world,
          worldMargin,
        )
      ) {
        pair.outcome = { success: true, type: "clear" };
        storeRigidClearanceProof(
          pair,
          snapA,
          snapB,
          give,
          Math.max(worldMargin * 2, 1e-4),
        );
        continue;
      }

      const provenGap: number | null = areLocalRigidSurfacesSeparated(
        snapA.topology,
        snapA.world,
        snapB.topology,
        snapB.world,
        worldMargin,
      );
      if (
        provenGap !== null &&
        isLocalRigidSurfaceOutside(
          snapA.topology,
          snapA.world,
          snapB.topology,
          snapB.world,
        ) &&
        isLocalRigidSurfaceOutside(
          snapB.topology,
          snapB.world,
          snapA.topology,
          snapA.world,
        )
      ) {
        pair.outcome = { success: true, type: "clear" };
        storeRigidClearanceProof(
          pair,
          snapA,
          snapB,
          give,
          provenGap < 1e30 ? provenGap : Math.max(worldMargin * 2, 1e-4),
        );
        continue;
      }
      rejected = worldMargin;
    }

    pair.relElements = null;
    pair.certifiedGap = 0;
    pair.outcome = resolveCollisionHit({
      hit,
      surfaces,
      solidOf,
      allowances: [],
      seconds: layer.localSeconds,
      give,
      budget,
      ...(rejected === undefined ? {} : { rejected }),
    });
  }

  // Emit layer, part, group, and body coverage rows in exact `observeLayer` order.
  report(key("layer"), "checked", "");
  for (const id of world.unboundedParts) {
    const reason: string = reasons.get(id) ?? "no-displayed-geometry";
    report(
      key("part", id),
      reason === COLLISION_BOUND_BUDGET_REASON ? "deferred" : "unsupported",
      reason,
      required,
      { paths: [id], basis: "static" },
    );
  }
  for (const id of world.proxyParts)
    report(key("part", id, "proxy"), "deferred", "proxy-geometry-only", required, {
      paths: [id],
      basis: "static",
    });
  for (const group of world.internalGroups)
    report(key("group", group.kind, group.id), "excluded", group.kind);
  for (const body of world.bodies)
    report(key("body", body), "excluded", "jointed-body");

  const unavailablePairs: IPersistentBroadphasePair[] = [];
  const activeHits: IPersistentBroadphasePair[] = [];
  for (const pair of world.pairCache.values()) {
    if (pair.unavailable) unavailablePairs.push(pair);
    else if (
      pair.hit !== null &&
      pair.outcome !== null &&
      !(pair.outcome.success && pair.outcome.type === "clear")
    )
      activeHits.push(pair);
  }

  function sortPairs(
    a: IPersistentBroadphasePair,
    b: IPersistentBroadphasePair,
  ): number {
    return (
      compareCodeUnits(a.first.id, b.first.id) ||
      compareCodeUnits(a.second.id, b.second.id)
    );
  }
  unavailablePairs.sort(sortPairs);
  activeHits.sort(sortPairs);

  const settledOutcomes: Map<string, IAtOutcome> = new Map();
  for (const pair of unavailablePairs) {
    settledOutcomes.set(pair.key, {
      kind: "limit",
      reason: "motion-pair-unavailable",
    });
    report(
      key("frame", pair.first.id, pair.second.id),
      "deferred",
      "native-query-unavailable",
      required,
      { paths: [pair.first.id, pair.second.id], basis: "static" },
    );
  }

  for (const pair of activeHits) {
    const hit: IAutoMovieSceneCollision.IFinding = pair.hit!;
    const outcome: CollisionHitResolution = pair.outcome!;
    const paths: readonly string[] = [hit.first, hit.second];
    const identity: string = key("frame", ...paths);
    const location: Pick<
      IAutoMovieInspectionDiagnostics.ICoverage,
      "paths" | "basis"
    > = { paths, basis: "static" };
    if (outcome.success && outcome.type === "permitted") {
      report(
        identity,
        "excluded",
        "named-contact-allowance",
        required,
        location,
      );
      continue;
    }
    const confirmed: boolean = outcome.success && outcome.type === "witness";
    if (outcome.success && outcome.type === "witness")
      settledOutcomes.set(pair.key, {
        kind: "witness",
        point: outcome.point,
        separation: outcome.separation,
      });
    else if (!outcome.success && outcome.type === "budget")
      settledOutcomes.set(pair.key, {
        kind: "limit",
        reason: "motion-surface-witness-limit",
      });
    else if (!outcome.success && outcome.type === "incomplete")
      settledOutcomes.set(pair.key, {
        kind: "limit",
        reason: "motion-surface-witness-incomplete",
      });
    report(
      identity,
      confirmed ? "checked" : "deferred",
      !outcome.success && outcome.type === "budget"
        ? "surface-witness-limit"
        : hit.basis === "displayed"
          ? "surface-witness-incomplete"
          : `${hit.basis}-geometry-without-solid`,
      required,
      location,
    );
    const separation: number | null =
      outcome.success && outcome.type === "witness"
        ? outcome.separation
        : hit.separation;
    const point: IAutoMovieVector3 | null =
      outcome.success && outcome.type === "witness" ? outcome.point : hit.point;
    if (confirmed || separation === null || separation < 0)
      findings.push(
        createCollisionFinding(
          identity,
          paths,
          "frame",
          confirmed,
          separation,
          hit.allowance ?? 0,
          point,
          {
            time: {
              filmTime: props.time.filmTime,
              outputFrame: props.time.outputFrame,
              ...(shotPath === undefined
                ? {}
                : { shot: { path: shotPath, time: layer.localSeconds } }),
            },
          },
        ),
      );
  }

  return {
    result: { findings, coverage },
    settled: {
      layerId: layer.id,
      localSeconds: layer.localSeconds,
      collected,
      solidOf,
      settledOutcomes,
    },
  };
}

function compareCodeUnits(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function readGive(a: IPersistentBodyProxy, b: IPersistentBodyProxy): number {
  return a.owner !== undefined &&
    b.owner !== undefined &&
    a.owner.body === b.owner.body
    ? Math.min(a.owner.give, b.owner.give)
    : 0;
}

function sameRelativeMatrix(
  cached: Float64Array,
  current: readonly number[],
): boolean {
  for (let i: number = 0; i < 16; ++i) {
    const scale: number = Math.max(
      1,
      Math.abs(cached[i]!),
      Math.abs(current[i]!),
    );
    if (Math.abs(cached[i]! - current[i]!) > 1e-10 * scale) return false;
  }
  return true;
}

function sameScale(a: number, b: number): boolean {
  return Math.abs(a - b) <= 1e-10 * Math.max(1, Math.abs(a), Math.abs(b));
}

function readColumnScales(
  m: THREE.Matrix4,
): readonly [number, number, number] {
  const e: readonly number[] = m.elements;
  return [
    Math.hypot(e[0]!, e[1]!, e[2]!),
    Math.hypot(e[4]!, e[5]!, e[6]!),
    Math.hypot(e[8]!, e[9]!, e[10]!),
  ];
}

function tryReuseCoMovingClearance(
  pair: IPersistentBroadphasePair,
  snapA: IRigidSurfaceSnapshot,
  snapB: IRigidSurfaceSnapshot,
  give: number,
  worldMargin: number,
): boolean {
  if (
    pair.outcome === null ||
    !pair.outcome.success ||
    pair.outcome.type !== "clear" ||
    pair.relElements === null ||
    pair.give !== give ||
    pair.topologyA !== snapA.topology ||
    pair.topologyB !== snapB.topology ||
    pair.certifiedGap <= worldMargin
  )
    return false;
  const [sxA, syA, szA] = readColumnScales(snapA.world);
  const [sxB, syB, szB] = readColumnScales(snapB.world);
  if (
    !sameScale(sxA, pair.scaleAx) ||
    !sameScale(syA, pair.scaleAy) ||
    !sameScale(szA, pair.scaleAz) ||
    !sameScale(sxB, pair.scaleBx) ||
    !sameScale(syB, pair.scaleBy) ||
    !sameScale(szB, pair.scaleBz)
  )
    return false;
  if (Math.abs(snapA.world.determinant()) <= 1e-18) return false;
  SCRATCH_INV.copy(snapA.world).invert();
  SCRATCH_REL.multiplyMatrices(SCRATCH_INV, snapB.world);
  return sameRelativeMatrix(pair.relElements, SCRATCH_REL.elements);
}

function storeRigidClearanceProof(
  pair: IPersistentBroadphasePair,
  snapA: IRigidSurfaceSnapshot,
  snapB: IRigidSurfaceSnapshot,
  give: number,
  certifiedGap: number,
): void {
  pair.give = give;
  pair.topologyA = snapA.topology;
  pair.topologyB = snapB.topology;
  pair.certifiedGap = certifiedGap;
  if (Math.abs(snapA.world.determinant()) <= 1e-18) {
    pair.relElements = null;
    return;
  }
  const [sxA, syA, szA] = readColumnScales(snapA.world);
  const [sxB, syB, szB] = readColumnScales(snapB.world);
  pair.scaleAx = sxA;
  pair.scaleAy = syA;
  pair.scaleAz = szA;
  pair.scaleBx = sxB;
  pair.scaleBy = syB;
  pair.scaleBz = szB;
  SCRATCH_INV.copy(snapA.world).invert();
  SCRATCH_REL.multiplyMatrices(SCRATCH_INV, snapB.world);
  if (pair.relElements === null)
    pair.relElements = new Float64Array(SCRATCH_REL.elements);
  else pair.relElements.set(SCRATCH_REL.elements);
}
