import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { AutoMovieVector3Tuple, IAutoMovieRecoverySourceTerminal } from "@automovie/interface";

import { prepareRecoveryMeshIncidence } from "../chart-topology/prepareRecoveryMeshIncidence";
import { observeRecoverySourceTerminals } from "./observeRecoverySourceTerminals";
import { requireRecoveryValue } from "../test/requireRecoveryValue";

describe("observeRecoverySourceTerminals", (): void => {
  /** A closed right tetrahedron with outward faces; its apex (0, 0, 3) is the only distal vertex. */
  const vertices: AutoMovieVector3Tuple[] = [[0, 0, 0], [3, 0, 0], [0, 3, 0], [0, 0, 3]];
  const triangles: [number, number, number][] = [[0, 2, 1], [0, 1, 3], [0, 3, 2], [1, 2, 3]];
  const heights: number[] = vertices.map((p: AutoMovieVector3Tuple): number => p[2]);
  function observe(
    faces: [number, number, number][],
    coordinateMm: number,
    support: number[],
  ): IAutoMovieRecoverySourceTerminal[] {
    return requireRecoveryValue(observeRecoverySourceTerminals({
      prepared: prepareRecoveryMeshIncidence({ triangles: faces, exactCoordinateAliases: false }, vertices),
      heights,
      axis: [0, 0, 1],
      seeds: [{ coordinateMm, loopIndex: 0, curveName: "tip", faces: new Set(support) }],
    }));
  }

  test("qualifies the apex as a single tip with its critical bracket", (): void => {
    const [terminal] = observe(triangles, 1, [1, 2, 3]);
    assert.ok(terminal !== undefined);
    assert.deepEqual(terminal.seed, { coordinateMm: 1, loopIndex: 0, curveName: "tip" });
    assert.deepEqual(terminal.maximum, { coordinateMm: 3, pointsMm: [[0, 0, 3]] });
    assert.equal(terminal.events.length, 1);
    const [event] = terminal.events;
    assert.deepEqual(
      [event.coordinateMm, event.lowerComponents, event.upperComponents, event.regular],
      [3, 1, 0, true],
    );
    // The bracket half-width is min(range / 100, gaps / 4) = 3 / 100 mm.
    assert.deepEqual([event.beforeMm, event.afterMm], [3 - 3 / 100, 3 + 3 / 100]);
    assert.deepEqual(terminal.coordinatesMm, [3 - 3 / 100, 3, 3 + 3 / 100]);
    assert.equal(terminal.singleTipQualified, true);
    assert.deepEqual(terminal.diagnostics, []);
  });

  test("keeps an open distal component unqualified and counts its boundary edges", (): void => {
    // Without face 3 the apex edges 1-3 and 2-3 each bound one face.
    const [terminal] = observe(triangles.slice(0, 3), 1, [1, 2]);
    assert.ok(terminal !== undefined);
    assert.equal(terminal.singleTipQualified, false);
    assert.ok(terminal.diagnostics.includes("Distal source component has 2 boundary or nonmanifold original edges"));
  });

  test("reports a seed at the source maximum and refuses a flat projection", (): void => {
    const [terminal] = observe(triangles, 3, [1, 2, 3]);
    assert.deepEqual(terminal?.diagnostics, ["Seed has no source projection strictly beyond its plane"]);
    assert.deepEqual(
      requireRecoveryValue(observeRecoverySourceTerminals({
        prepared: prepareRecoveryMeshIncidence({ triangles, exactCoordinateAliases: false }, vertices),
        heights,
        axis: [0, 0, 1],
        seeds: [],
      })),
      [],
    );
    const refused = observeRecoverySourceTerminals({
      prepared: prepareRecoveryMeshIncidence({ triangles, exactCoordinateAliases: false }, vertices),
      heights: [1, 1, 1, 1],
      axis: [0, 0, 1],
      seeds: [{ coordinateMm: 0, loopIndex: 0, curveName: "tip", faces: new Set([0]) }],
    });
    assert.equal(refused.success, false);
    assert.match(refused.errors[0]!.reason, /needs a source projection range/u);
    assert.equal(refused.value, null);
  });
});
