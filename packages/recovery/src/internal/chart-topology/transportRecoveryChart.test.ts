import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieRecoveryObservationChart,
  IAutoMovieRecoveryObservationChartSeed,
  IAutoMovieRecoveryObservationTransport,
} from "@automovie/interface";

import { transportRecoveryChart } from "./transportRecoveryChart";

describe("transportRecoveryChart", (): void => {
  /** A 4 mm square seed: its arc-length phase puts a, b, c and d at 0, 1/4, 1/2 and 3/4. */
  const seed: IAutoMovieRecoveryObservationChartSeed = {
    pointsMm: [[0, 0, 0], [4, 0, 0], [4, 4, 0], [0, 4, 0]],
    anchorIds: ["a", "b", "c", "d"],
  };
  function chart(
    pointsMm: IAutoMovieRecoveryObservationChart["pointsMm"],
    anchorIds: IAutoMovieRecoveryObservationChart["anchorIds"],
    corners: number[] = [0, 1, 2, 3],
  ): IAutoMovieRecoveryObservationChart {
    return { name: "loop", pointsMm, anchorIds, corners, schedule: [] };
  }
  function transported(
    result: IAutoMovieRecoveryObservationTransport,
  ): IAutoMovieRecoveryObservationTransport.IValue {
    assert.ok(result.success, result.success ? "" : result.errors.map(({ reason }) => reason).join("; "));
    assert.ok(result.value !== null);
    return result.value;
  }
  function refusal(result: IAutoMovieRecoveryObservationTransport): string {
    assert.ok(!result.success);
    assert.equal(result.value, null);
    return result.errors[0]!.reason;
  }

  test("carries anchor phases onto an 8 mm square and interpolates a free point by arc length", (): void => {
    const result = transported(
      transportRecoveryChart(
        seed,
        chart([[0, 0, 0], [4, 0, 0], [8, 0, 0], [8, 8, 0], [0, 8, 0]], ["a", null, "b", "c", "d"], [0, 2, 3, 4]),
        "ordinary-ordered",
      ),
    );
    // The free point sits halfway along a-b, so halfway between phases 0 and 1/4.
    assert.deepEqual(result.row.phase, [0, 1 / 8, 1 / 4, 1 / 2, 3 / 4, 1]);
    assert.deepEqual([result.direction, result.virtualSeam, result.originalPointsRetained], [1, false, true]);
    assert.deepEqual(result.row.corners, [0, 2, 3, 4]);
    assert.deepEqual(result.row.schedule, [0]);
    // A corner turns from the incoming edge d-a to the outgoing edge a-b; the free point is straight.
    assert.deepEqual(result.row.tangents[0], { out: [1, 0, 0], incoming: [-0, 1, -0] });
    assert.deepEqual(result.row.tangents[1], { out: [1, 0, 0], incoming: [-1, -0, -0] });
    assert.deepEqual(
      result.persistentAnchors.map((anchor) => [anchor.id, anchor.phase, anchor.currentIndex]),
      [["a", 0, 0], ["b", 1 / 4, 2], ["c", 1 / 2, 3], ["d", 3 / 4, 4]],
    );
  });

  test("walks a reversed current cycle backwards", (): void => {
    const result = transported(
      transportRecoveryChart(seed, chart([[0, 0, 0], [0, 8, 0], [8, 8, 0], [8, 0, 0]], ["a", "d", "c", "b"]), "ordinary-ordered"),
    );
    assert.equal(result.direction, -1);
    assert.deepEqual(result.row.anchorIds, ["a", "b", "c", "d"]);
    assert.deepEqual(result.row.pointsMm, [[0, 0, 0], [8, 0, 0], [8, 8, 0], [0, 8, 0]]);
  });

  test("inserts the canonical seam inside an edge when no anchor carries phase zero", (): void => {
    // The seed starts at the unanchored midpoint of a-b, so a sits at phase 7/8 and b at 1/8.
    const shifted: IAutoMovieRecoveryObservationChartSeed = {
      pointsMm: [[2, 0, 0], [4, 0, 0], [4, 4, 0], [0, 4, 0], [0, 0, 0]],
      anchorIds: [null, "b", "c", "d", "a"],
    };
    const result = transported(transportRecoveryChart(shifted, chart(seed.pointsMm, ["a", "b", "c", "d"]), "ordinary-ordered"));
    assert.equal(result.virtualSeam, true);
    assert.deepEqual(result.row.phase, [0, 1 / 8, 3 / 8, 5 / 8, 7 / 8, 1]);
    assert.deepEqual([result.row.pointsMm[0], result.row.anchorIds[0]], [[2, 0, 0], null]);
    assert.deepEqual(result.provenance[0], { kind: "observed-PL-interior", sourceEdge: [0, 1], fraction: 1 / 2 });
    assert.equal(result.originalPointsRetained, true);
  });

  test("refuses unordered relations, too few or conflicting anchors and a seed without length", (): void => {
    const current = chart([[0, 0, 0], [8, 0, 0], [8, 8, 0], [0, 8, 0]], ["a", "b", "c", "d"]);
    assert.match(refusal(transportRecoveryChart(seed, current, "event")), /observed ordinary ordered relation/u);
    assert.match(
      refusal(transportRecoveryChart(seed, { ...current, anchorIds: ["a", "b", null, null] }, "ordinary-ordered")),
      /At least three uniquely ordered persistent anchors/u,
    );
    assert.match(
      refusal(transportRecoveryChart(seed, { ...current, anchorIds: ["a", "c", "b", "d"] }, "ordinary-ordered")),
      /Persistent anchor order conflicts/u,
    );
    assert.match(
      refusal(transportRecoveryChart({ ...seed, pointsMm: [[1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1]] }, current, "ordinary-ordered")),
      /no physical length/u,
    );
    assert.throws(() => transportRecoveryChart(seed, { ...current, anchorIds: ["a", "b", "c"] }, "ordinary-ordered"), /Malformed closed observation chart/u);
    assert.throws(() => transportRecoveryChart(seed, { ...current, corners: [4] }, "ordinary-ordered"), /name current observations/u);
  });
});
