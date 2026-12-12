import type {
  IAutoMovieContactReceipt,
  IAutoMovieSceneCollision,
  IAutoMovieSubjectBox,
} from "@automovie/interface";

import { subjectBoxesOverlap } from "../mesh-measures/subjectBoxesOverlap";
import { readPlacedPhysicalGeometryContact } from "../physical-geometry/readPlacedPhysicalGeometryContact";
import { compareCodeUnits } from "../text-order/compareCodeUnits";
import type { ICollisionComparisons } from "./ICollisionComparisons";
import type { ICollisionGroup } from "./ICollisionGroup";
import type { ICollisionPair } from "./ICollisionPair";
import type { ICollisionRegion } from "./ICollisionRegion";
import type { IPreparedPart } from "./IPreparedPart";
import { activeAllowances } from "./activeAllowances";
import { comparePairs } from "./comparePairs";
import { prepareGroups } from "./prepareGroups";
import { regionsOf } from "./regionsOf";

/**
 * Measure external interpenetration from the film owner's evaluated parts.
 *
 * Same-layer paths, explicit group ownership and exact pair exclusions govern
 * comparisons. The widest candidate search sorts world group bounds on X and
 * stops at a separating frontier. An excluded pair still spends the visit
 * that identifies it. Optional region bounds are built and compared only for
 * groups that overlap another group.
 */
export function measureSceneCollision(
  props: IAutoMovieSceneCollision.IProps,
  exclusions?: ReadonlyMap<string, ReadonlySet<string>>,
): IAutoMovieSceneCollision.IResult {
  if (props.maxComparisons < 0)
    throw new Error("Invalid scene collision time or comparison budget");

  const allowances: ReadonlyMap<string, ReadonlyMap<string, number>> =
    activeAllowances(props.allowances ?? [], props.seconds);
  const unboundedParts: string[] = [];
  const proxyParts: string[] = [];
  const internalGroups: Map<string, IAutoMovieSceneCollision.IGroup> = new Map();
  const groups: ICollisionGroup[] = prepareGroups(
    props.parts,
    props.refinement === "region",
    unboundedParts,
    proxyParts,
    internalGroups,
  );
  const findings: IAutoMovieSceneCollision.IFinding[] = [];
  const unavailablePairs: ICollisionPair[] = [];
  const compared: ICollisionComparisons = {
    groups: 0,
    regions: 0,
    parts: 0,
    shapes: 0,
  };
  let remaining: number = props.maxComparisons;
  let budgetExhausted: boolean = false;

  /*
   * Account for an actual attempted comparison, before reading its result.
   */
  function spend(kind: keyof typeof compared): boolean {
    if (remaining === 0) {
      budgetExhausted = true;
      return false;
    }
    --remaining;
    ++compared[kind];
    return true;
  }

  /*
   * Refine a surviving group or region with the common leaf predicate.
   */
  function visitParts(
    left: ICollisionRegion,
    right: ICollisionRegion,
    partExclusions: typeof exclusions,
  ): void {
    for (const a of left.parts) {
      const excluded: ReadonlySet<string> | undefined = partExclusions?.get(
        a.source.id,
      );
      for (const b of right.parts) {
        if (!spend("parts")) return;
        if (excluded?.has(b.source.id) === true) continue;
        if (!subjectBoxesOverlap(a.bounds, b.bounds)) continue;
        const [first, second]: [IPreparedPart, IPreparedPart] =
          compareCodeUnits(a.source.id, b.source.id) < 0 ? [a, b] : [b, a];
        const allowance: number | null =
          allowances.get(first.source.id)?.get(second.source.id) ?? null;
        const firstShape: IAutoMovieSceneCollision.IPart["geometry"] =
          first.source.geometry;
        const secondShape: IAutoMovieSceneCollision.IPart["geometry"] =
          second.source.geometry;
        if (firstShape?.kind !== "shape" || secondShape?.kind !== "shape") {
          findings.push({
            first: first.source.id,
            second: second.source.id,
            seconds: props.seconds,
            basis: "envelope",
            status: "candidate",
            separation: null,
            point: null,
            allowance,
          });
          continue;
        }
        if (!spend("shapes")) return;
        const margin: number = Math.max(first.margin, second.margin);
        const pair: ICollisionPair = {
          first: first.source.id,
          second: second.source.id,
        };
        let contact: IAutoMovieContactReceipt | null;
        try {
          contact =
            first.shape?.collider === firstShape.collider &&
            second.shape?.collider === secondShape.collider
              ? readPlacedPhysicalGeometryContact(
                  props.geometry,
                  first.shape,
                  second.shape,
                  props.seconds,
                  margin,
                )
              : props.geometry.contact(
                  firstShape.collider,
                  secondShape.collider,
                  props.seconds,
                  margin,
                );
        } catch (_error) {
          unavailablePairs.push(pair);
          continue;
        }
        if (contact === null) continue;

        if (contact.separation > margin) continue;
        const basis: "displayed" | "proxy" =
          firstShape.basis === "displayed" && secondShape.basis === "displayed"
            ? "displayed"
            : "proxy";
        const penetration: number = -contact.separation;
        const limit: number = allowance ?? 0;
        let status: IAutoMovieSceneCollision.IFinding["status"] = "candidate";
        if (basis === "proxy") {
          if (penetration > margin) status = "proxy";
        } else if (penetration - margin > limit) status = "confirmed";
        else if (
          allowance !== null &&
          penetration > margin &&
          penetration + margin <= limit
        )
          status = "permitted";
        findings.push({
          ...pair,
          seconds: props.seconds,
          basis,
          status,
          separation: contact.separation,
          point: { ...contact.point },
          allowance,
        });
      }
    }
  }

  /*
   * Visit region pairs only when refinement was requested, building them on
   * first overlap.
   */
  function visitGroupPair(left: ICollisionGroup, right: ICollisionGroup): void {
    const partExclusions: typeof exclusions =
      left.parts.length === 1 && right.parts.length === 1
        ? undefined
        : exclusions;
    if (left.regions === null || right.regions === null) {
      visitParts(left, right, partExclusions);
      return;
    }
    const leftRegions: ICollisionRegion[] = (left.regions ??= regionsOf(
      left.parts,
    ));
    const rightRegions: ICollisionRegion[] = (right.regions ??= regionsOf(
      right.parts,
    ));
    for (const a of leftRegions)
      for (const b of rightRegions) {
        if (!spend("regions")) return;
        if (subjectBoxesOverlap(a.bounds, b.bounds))
          visitParts(a, b, partExclusions);
        if (budgetExhausted) return;
      }
  }

  for (let index: number = 0; index < groups.length; ++index) {
    const left: ICollisionGroup = groups[index]!;
    const leftSingle: boolean = left.parts.length === 1;
    const excluded: ReadonlySet<string> | undefined = leftSingle
      ? exclusions?.get(left.parts[0]!.source.id)
      : undefined;
    const leftMaxX: number = left.bounds.max.x;
    const leftMinY: number = left.bounds.min.y;
    const leftMaxY: number = left.bounds.max.y;
    const leftMinZ: number = left.bounds.min.z;
    const leftMaxZ: number = left.bounds.max.z;
    for (let other: number = index + 1; other < groups.length; ++other) {
      const right: ICollisionGroup = groups[other]!;
      if (!spend("groups")) break;
      if (right.bounds.min.x > leftMaxX) break;
      // As in Jolt 7f019b736a52 (QuadTree::FindCollidingPairs, MIT), apply
      // the exact pair filter before the final overlap test for two leaves.
      if (
        excluded !== undefined &&
        right.parts.length === 1 &&
        excluded.has(right.parts[0]!.source.id)
      )
        continue;
      const rb: IAutoMovieSubjectBox = right.bounds;
      if (
        leftMinY <= rb.max.y &&
        rb.min.y <= leftMaxY &&
        leftMinZ <= rb.max.z &&
        rb.min.z <= leftMaxZ
      )
        visitGroupPair(left, right);
      if (budgetExhausted) break;
    }
    if (budgetExhausted) break;
  }

  return {
    findings: findings.sort(comparePairs),
    unboundedParts: unboundedParts.sort(compareCodeUnits),
    proxyParts: proxyParts.sort(compareCodeUnits),
    unavailablePairs: unavailablePairs.sort(comparePairs),
    internalGroups: [...internalGroups.values()].sort(
      (
        a: IAutoMovieSceneCollision.IGroup,
        b: IAutoMovieSceneCollision.IGroup,
      ): number =>
        compareCodeUnits(a.id, b.id) || compareCodeUnits(a.kind, b.kind),
    ),
    budgetExhausted,
    compared,
  };
}
