import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieRecoverySlabObservation,
  IAutoMovieRecoverySlabPair,
  IAutoMovieRecoverySourceLineage,
} from "@automovie/interface";

import { prepareRecoveryMeshIncidence } from "../chart-topology/prepareRecoveryMeshIncidence";
import { createRecoveryScalarIndex } from "../scalar-intervals/createRecoveryScalarIndex";
import { observeRecoverySourceSlabs } from "./observeRecoverySourceSlabs";
import { requireRecoveryValue } from "../test/requireRecoveryValue";

describe("observeRecoverySourceSlabs", (): void => {
  /** A closed right tetrahedron with heights along z; its apex (0, 0, 3) is the only interior-free maximum. */
  const vertices: AutoMovieVector3Tuple[] = [[0, 0, 0], [3, 0, 0], [0, 3, 0], [0, 0, 3]];
  const triangles: [number, number, number][] = [[0, 2, 1], [0, 1, 3], [0, 3, 2], [1, 2, 3]];
  const heights: number[] = vertices.map((p: AutoMovieVector3Tuple): number => p[2]);
  function lineage(coordinateMm: number): IAutoMovieRecoverySourceLineage {
    return {
      coordinateMm,
      contourIndex: 0,
      sourceTriangleIds: [1, 2, 3],
      exactSourceTriangleIds: [1, 2, 3],
      publication: { success: true, type: "closed", loopIndex: 0, curveName: `z${coordinateMm}` },
    };
  }
  function observe(
    pairs: IAutoMovieRecoverySlabPair[],
    publications: IAutoMovieRecoverySourceLineage[] = [lineage(1), lineage(2)],
    seen: IAutoMovieRecoverySlabObservation[] = [],
  ): IAutoMovieRecoverySlabObservation[] {
    return requireRecoveryValue(attempt(pairs, publications, seen));
  }
  function attempt(
    pairs: IAutoMovieRecoverySlabPair[],
    publications: IAutoMovieRecoverySourceLineage[] = [lineage(1), lineage(2)],
    seen: IAutoMovieRecoverySlabObservation[] = [],
  ): ReturnType<typeof observeRecoverySourceSlabs> {
    return observeRecoverySourceSlabs({
      prepared: prepareRecoveryMeshIncidence({ triangles, exactCoordinateAliases: false }, vertices),
      heights,
      axis: [0, 0, 1],
      exactCoordinateAliases: false,
      index: createRecoveryScalarIndex(triangles, heights),
      pairs,
      sectionCoordinatesMm: [1, 2, 3],
      publications,
      observe: (record: IAutoMovieRecoverySlabObservation): undefined => {
        seen.push(record);
      },
    });
  }

  test("attaches both bounding loops of an event-free slab to its one band", (): void => {
    const seen: IAutoMovieRecoverySlabObservation[] = [];
    const [slab] = observe([{ beforeMm: 1, afterMm: 2 }], undefined, seen);
    assert.ok(slab !== undefined);
    assert.equal(seen[0], slab);
    assert.deepEqual([slab.boundsMm, slab.events, slab.issues], [[1, 2], [], []]);
    assert.deepEqual(
      slab.ports.map((port) => [port.id, port.side, port.coordinateMm, port.components]),
      [
        ["before.section.0.contour.0", "before", 1, [0]],
        ["after.section.1.contour.0", "after", 2, [0]],
      ],
    );
    assert.equal(slab.components.length, 1);
    const [band] = slab.components;
    assert.deepEqual([band.sourceTriangleIds, band.topology.manifold, band.topology.boundaryCycles], [[1, 2, 3], true, 2]);
    assert.deepEqual(
      band.cycles.map((cycle) => [cycle.side, cycle.portIds]).sort(),
      [
        ["after", ["after.section.1.contour.0"]],
        ["before", ["before.section.0.contour.0"]],
      ],
    );
  });

  test("brackets the apex inside the slab that reaches it", (): void => {
    const [slab] = observe([{ beforeMm: 2, afterMm: 3 }]);
    assert.ok(slab !== undefined);
    assert.equal(slab.events.length, 1);
    const [apex] = slab.events;
    assert.deepEqual(
      [apex.id, apex.coordinateMm, apex.pointMm, apex.lowerComponents, apex.upperComponents],
      ["source-critical.3", 3, [0, 0, 3], 1, 0],
    );
    // The bracket half-width is min(span / 100, gaps / 4) for the unit span.
    assert.deepEqual([apex.beforeMm, apex.afterMm], [3 - 1 / 100, 3 + 1 / 100]);
  });

  test("returns nothing without pairs and refuses unobserved bounds and missing cut faces", (): void => {
    const seen: IAutoMovieRecoverySlabObservation[] = [];
    assert.deepEqual(observe([], undefined, seen), []);
    assert.deepEqual(seen, []);
    const missing = attempt([{ beforeMm: 1, afterMm: 2.5 }]);
    assert.equal(missing.success, false);
    assert.match(missing.errors[0]!.reason, /has no observed section/u);
    assert.equal(missing.value, null);
    const exact: IAutoMovieRecoverySourceLineage = lineage(1);
    const broad: IAutoMovieRecoverySourceLineage = {
      coordinateMm: exact.coordinateMm,
      contourIndex: exact.contourIndex,
      sourceTriangleIds: exact.sourceTriangleIds,
      publication: exact.publication,
    };
    const unbound = attempt([{ beforeMm: 1, afterMm: 2 }], [broad, lineage(2)]);
    assert.equal(unbound.success, false);
    assert.match(unbound.errors[0]!.reason, /actual cut-emitting faces/u);
    assert.equal(unbound.value, null);
    const partial = attempt([{ beforeMm: 1, afterMm: 2 }, { beforeMm: 2, afterMm: 2.5 }]);
    assert.equal(partial.success, false);
    assert.deepEqual(partial.value?.map(({ boundsMm }) => boundsMm), [[1, 2]]);
  });

  test("indexes sections and publications once across repeated slab pairs without O(P*N) rescanning (#4834)", (): void => {
    const rawSections: number[] = [1, 2, 3];
    const rawPublications: IAutoMovieRecoverySourceLineage[] = [
      lineage(1),
      lineage(2),
      lineage(3),
    ];
    function runPairs(pairCount: number): { readonly sectionReads: number; readonly pubReads: number } {
      let sectionReads: number = 0;
      let pubReads: number = 0;
      const trackedSections: number[] = new Proxy(rawSections, {
        get(target, prop, receiver): unknown {
          if (typeof prop === "string" && /^\d+$/.test(prop)) ++sectionReads;
          return Reflect.get(target, prop, receiver);
        },
      });
      const trackedPublications: IAutoMovieRecoverySourceLineage[] = new Proxy(
        rawPublications,
        {
          get(target, prop, receiver): unknown {
            if (typeof prop === "string" && /^\d+$/.test(prop)) ++pubReads;
            return Reflect.get(target, prop, receiver);
          },
        },
      );
      const pairs: IAutoMovieRecoverySlabPair[] = Array.from(
        { length: pairCount },
        (_, i: number): IAutoMovieRecoverySlabPair =>
          i % 2 === 0 ? { beforeMm: 1, afterMm: 2 } : { beforeMm: 2, afterMm: 3 },
      );
      const result: IAutoMovieRecoverySlabObservation[] = requireRecoveryValue(observeRecoverySourceSlabs({
        prepared: prepareRecoveryMeshIncidence({ triangles, exactCoordinateAliases: false }, vertices),
        heights,
        axis: [0, 0, 1],
        exactCoordinateAliases: false,
        index: createRecoveryScalarIndex(triangles, heights),
        pairs,
        sectionCoordinatesMm: trackedSections,
        publications: trackedPublications,
      }));
      assert.equal(result.length, pairCount);
      return { sectionReads, pubReads };
    }
    const one = runPairs(1);
    const eight = runPairs(8);
    // Indexed once up front: exact same section and publication array reads for 1 pair vs 8 pairs.
    assert.equal(one.sectionReads, rawSections.length);
    assert.equal(eight.sectionReads, rawSections.length);
    assert.equal(one.pubReads, rawPublications.length);
    assert.equal(eight.pubReads, rawPublications.length);
  });
});
