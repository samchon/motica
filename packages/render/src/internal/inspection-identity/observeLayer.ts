import { AutoMovieEngineCollision } from "@automovie/engine";
import type {
  IAutoMovieInspectionDiagnostics,
  IAutoMovieSceneCollision,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieRenderInspection } from "../../scene/AutoMovieRenderInspection";
import type { AutoMovieRenderInspectionGeometry } from "../../scene/AutoMovieRenderInspectionGeometry";
import { COLLISION_BOUND_BUDGET_REASON } from "../collision-inspection/COLLISION_BOUND_BUDGET_REASON";
import type { CollisionHitResolution } from "../collision-inspection/CollisionHitResolution";
import type { CollisionSolidResult } from "../collision-inspection/CollisionSolidResult";
import type { IFindCollisionWitnessProps } from "../collision-inspection/IFindCollisionWitnessProps";
import type { IRigidPairCacheEntry } from "../collision-inspection/IRigidPairCacheEntry";
import type { IRigidSurfaceSnapshot } from "../collision-inspection/IRigidSurfaceSnapshot";
import { RIGID_SURFACE_SNAPSHOTS } from "../collision-inspection/RIGID_SURFACE_SNAPSHOTS";
import { contactAllowancesAtLayer } from "../collision-inspection/contactAllowancesAtLayer";
import { createCollisionFinding } from "../collision-inspection/createCollisionFinding";
import { observeSweptCollision } from "../collision-inspection/observeSweptCollision";
import { prepareCollisionSolidLookup } from "../collision-inspection/prepareCollisionSolidLookup";
import { readCollisionAllowance } from "../collision-inspection/readCollisionAllowance";
import { resolveCollisionHit } from "../collision-inspection/resolveCollisionHit";
import { sameMatrix16 } from "../collision-inspection/sameMatrix16";
import type { IAtOutcome } from "./IAtOutcome";
import type { IObserveLayerSettled } from "./IObserveLayerSettled";

/**
 * Collect, search and witness one layer, then check its motion cells.
 */
export function observeLayer(
  props: AutoMovieRenderInspection.IPlacedSceneCollisionProps,
  layer: AutoMovieRenderInspection.IPlacedSceneCollisionLayer,
  budget: AutoMovieRenderInspection.IPlacedSceneCollisionLimits,
  findings: IAutoMovieInspectionDiagnostics.IFinding[],
  coverage: IAutoMovieInspectionDiagnostics.ICoverage[],
  collect: typeof AutoMovieRenderInspectionGeometry.collectCollisionParts,
  onSettled?: (settled: IObserveLayerSettled) => void,
  pairCache?: Map<string, IRigidPairCacheEntry>,
): void {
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
  const collected: AutoMovieRenderInspectionGeometry.IResult =
    collect(layer, budget);
  let readSolid: IFindCollisionWitnessProps["solidOf"] | undefined;
  function solidOf(id: string): CollisionSolidResult {
    if (readSolid === undefined) {
      const byId: Map<string, IAutoMovieSceneCollision.IPart> = new Map();
      for (const part of collected.parts) byId.set(part.id, part);
      readSolid = prepareCollisionSolidLookup(
        byId,
        collected.surfaces,
      );
    }
    return readSolid(id);
  }
  const allowances: readonly IAutoMovieSceneCollision.IAllowance[] =
    contactAllowancesAtLayer(
      layer.allowances,
      layer.filmContactAllowances,
      layer.localSeconds - props.time.filmTime,
      layer.localSeconds,
    );
  const result: IAutoMovieSceneCollision.IResult =
    AutoMovieEngineCollision.measureSceneCollision(
      {
        parts: collected.parts,
        geometry: props.geometry,
        seconds: layer.localSeconds,
        allowances,
        refinement: props.refinement,
        maxComparisons: budget.comparisons,
      },
      collected.exclusions.size === 0 ? undefined : collected.exclusions,
    );
  budget.comparisons -= Object.values(result.compared).reduce(
    (a: number, b: number): number => a + b,
    0,
  );
  const layerLimit: string | undefined = collected.truncated
    ? "part-limit"
    : collected.boundsDeferred
      ? COLLISION_BOUND_BUDGET_REASON
      : result.budgetExhausted
        ? "comparison-limit"
        : undefined;
  report(
    key("layer"),
    layerLimit === undefined ? "checked" : "deferred",
    layerLimit ?? "",
  );
  for (const id of result.unboundedParts) {
    const reason: string = collected.reasons.get(id) ?? "no-displayed-geometry";
    report(
      key("part", id),
      reason === COLLISION_BOUND_BUDGET_REASON ? "deferred" : "unsupported",
      reason,
      required,
      { paths: [id], basis: "static" },
    );
  }
  for (const id of result.proxyParts)
    report(
      key("part", id, "proxy"),
      "deferred",
      "proxy-geometry-only",
      required,
      { paths: [id], basis: "static" },
    );
  for (const group of result.internalGroups)
    report(key("group", group.kind, group.id), "excluded", group.kind);
  for (const body of collected.bodies)
    report(key("body", body), "excluded", "jointed-body");
  const recordSettledOutcomes: boolean =
    onSettled !== undefined &&
    !result.budgetExhausted &&
    !collected.truncated &&
    !collected.boundsDeferred;
  const settledOutcomes: Map<string, IAtOutcome> | undefined =
    recordSettledOutcomes ? new Map() : undefined;
  function pairKey(first: string, second: string): string {
    return first < second
      ? `${first}\u0000${second}`
      : `${second}\u0000${first}`;
  }
  for (const pair of result.unavailablePairs) {
    settledOutcomes?.set(pairKey(pair.first, pair.second), {
      kind: "limit",
      reason: "motion-pair-unavailable",
    });
    report(
      key("frame", pair.first, pair.second),
      "deferred",
      "native-query-unavailable",
      required,
      { paths: [pair.first, pair.second], basis: "static" },
    );
  }
  const usePairCache: boolean =
    pairCache !== undefined &&
    allowances.length === 0 &&
    budget.comparisons > 1e12 &&
    budget.surfaceTriangles > 1e12 &&
    budget.posedVertices > 1e12;
  for (const hit of result.findings) {
    const paths = [hit.first, hit.second];
    const identity: string = key("frame", ...paths);
    const location = { paths, basis: "static" as const };
    const give: number = readCollisionAllowance(
      collected,
      hit.first,
      hit.second,
    );
    const cacheKey: string | undefined = usePairCache
      ? `${layer.id}\u0000${pairKey(hit.first, hit.second)}`
      : undefined;
    const firstSurf:
      | AutoMovieRenderInspectionGeometry.IPartSurface
      | undefined = usePairCache
        ? collected.surfaces.get(hit.first)
        : undefined;
    const secondSurf:
      | AutoMovieRenderInspectionGeometry.IPartSurface
      | undefined = usePairCache
        ? collected.surfaces.get(hit.second)
        : undefined;
    const snapA: IRigidSurfaceSnapshot | undefined =
      firstSurf !== undefined && firstSurf.owns === undefined
        ? RIGID_SURFACE_SNAPSHOTS.get(firstSurf)
        : undefined;
    const snapB: IRigidSurfaceSnapshot | undefined =
      secondSurf !== undefined && secondSurf.owns === undefined
        ? RIGID_SURFACE_SNAPSHOTS.get(secondSurf)
        : undefined;
    const cached: IRigidPairCacheEntry | undefined =
      cacheKey !== undefined && snapA !== undefined && snapB !== undefined
        ? pairCache!.get(cacheKey)
        : undefined;
    let outcome: CollisionHitResolution;
    if (
      cached !== undefined &&
      cached.topologyA === snapA!.topology &&
      cached.topologyB === snapB!.topology &&
      cached.give === give &&
      cached.status === hit.status &&
      cached.basis === hit.basis &&
      cached.separation === hit.separation &&
      sameMatrix16(cached.worldA, snapA!.world.elements) &&
      sameMatrix16(cached.worldB, snapB!.world.elements)
    )
      outcome = cached.outcome;
    else {
      outcome = resolveCollisionHit({
        hit,
        surfaces: collected.surfaces,
        solidOf,
        allowances,
        seconds: layer.localSeconds,
        give,
        budget,
      });
      if (
        cacheKey !== undefined &&
        snapA !== undefined &&
        snapB !== undefined &&
        (outcome.success || outcome.type !== "budget")
      )
        pairCache!.set(cacheKey, {
          topologyA: snapA.topology,
          topologyB: snapB.topology,
          worldA: snapA.world.elements.slice(),
          worldB: snapB.world.elements.slice(),
          give,
          status: hit.status,
          basis: hit.basis,
          separation: hit.separation,
          outcome,
        });
    }
    if (outcome.success && outcome.type === "permitted") {
      report(
        identity,
        outcome.separation < 0 ? "checked" : "excluded",
        "named-contact-allowance",
        required,
        location,
      );
      if (outcome.separation < 0)
        findings.push(createCollisionFinding(
          identity, paths, "frame", true, outcome.separation, outcome.allowance, outcome.point,
          { time: props.time }, true,
        ));
      continue;
    }
    if (outcome.success && outcome.type === "clear") continue;
    const confirmed: boolean = outcome.success && outcome.type === "witness";
    if (settledOutcomes !== undefined) {
      if (outcome.success && outcome.type === "witness")
        settledOutcomes.set(pairKey(hit.first, hit.second), {
          kind: "witness",
          point: outcome.point,
          separation: outcome.separation,
        });
      else if (!outcome.success && outcome.type === "budget")
        settledOutcomes.set(pairKey(hit.first, hit.second), {
          kind: "limit",
          reason: "motion-surface-witness-limit",
        });
      else if (!outcome.success && outcome.type === "incomplete")
        settledOutcomes.set(pairKey(hit.first, hit.second), {
          kind: "limit",
          reason: "motion-surface-witness-incomplete",
        });
    }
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
  onSettled?.({
    layerId: layer.id,
    localSeconds: layer.localSeconds,
    collected,
    solidOf,
    allowances,
    ...(settledOutcomes === undefined ? {} : { settledOutcomes }),
  });
  observeSweptCollision({
    sweeps: layer.sweeps,
    allowances: layer.allowances ?? [],
    filmContactAllowances: layer.filmContactAllowances,
    parts: collected.parts,
    exclusions: collected.exclusions,
    give: (first: string, second: string): number =>
      readCollisionAllowance(collected, first, second),
    budget,
    key,
    report,
    findings,
    ...(shotPath === undefined ? {} : { shotPath }),
  });
}
