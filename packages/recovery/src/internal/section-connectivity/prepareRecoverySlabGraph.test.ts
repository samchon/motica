import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieRecoverySlabGraph } from "@automovie/interface";

import { requireRecoveryValue } from "../test/requireRecoveryValue";
import { prepareRecoverySlabGraph } from "./prepareRecoverySlabGraph";

test("reuses prepared disconnected faces with crossed boundary order and no failed-query state", (): void => {
  const read = requireRecoveryValue(prepareRecoverySlabGraph({
    triangles: [[0, 1, 2], [3, 4, 5]],
    heights: [0, 1, 2, 0, 1, 2],
    canon: Int32Array.of(0, 1, 2, 3, 4, 5),
  }));
  const query: Omit<IAutoMovieRecoverySlabGraph.IObserveInput, "triangles" | "canon" | "heights"> = {
    beforeMm: 1 / 4,
    afterMm: 7 / 4,
    before: [new Set([1]), new Set([0])],
    after: [new Set([0]), new Set([1])],
    defects: [],
  };
  const expected = [
    { before: [0], after: [1], supported: true, reason: null },
    { before: [1], after: [0], supported: true, reason: null },
  ];
  const first = requireRecoveryValue(read(query));
  assert.deepEqual(first, expected);
  const invalid = read({ ...query, candidates: [1, 0] });
  assert.equal(invalid.success, false);
  assert.match(invalid.errors[0]!.reason, /increasing original face addresses/u);
  assert.deepEqual(requireRecoveryValue(read(query)), expected);
  assert.deepEqual(first, expected);
});

test("connects a boundary pair through one clipped face, reports defects, and refuses malformed admission or queries", (): void => {
  const source: IAutoMovieRecoverySlabGraph.IObserveInput = {
    triangles: [[0, 1, 2]],
    heights: [0, 1, 2],
    canon: Int32Array.of(0, 1, 2),
    beforeMm: 1 / 4,
    afterMm: 7 / 4,
    before: [new Set([0])],
    after: [new Set([0])],
    defects: [],
  };
  const read = requireRecoveryValue(prepareRecoverySlabGraph(source));
  assert.deepEqual(requireRecoveryValue(read(source)), [
    { before: [0], after: [0], supported: true, reason: null },
  ]);
  assert.deepEqual(requireRecoveryValue(read({ ...source, defects: [new Set([0])] })), [
    {
      before: [0],
      after: [0],
      supported: false,
      reason: "Open, isolated or unrepresented source contour in this slab component",
    },
  ]);
  const refusals = [
    [prepareRecoverySlabGraph({ ...source, canon: Int32Array.of(0, 1) }), /An aligned scalar chart is required/u],
    [prepareRecoverySlabGraph({ ...source, triangles: [[0, 3, 2]] }), /Slab triangle addresses do not align with the scalar chart/u],
    [read({ ...source, beforeMm: 7 / 4, afterMm: 1 / 4 }), /Increasing slab bounds/u],
    [read({ ...source, candidates: [1] }), /increasing original face addresses/u],
    [read({ ...source, before: [new Set([1])] }), /invalid source face/u],
  ] as const;
  for (const [refused, reason] of refusals) {
    assert.equal(refused.success, false);
    assert.match(refused.errors[0]!.reason, reason);
    assert.equal(refused.value, null);
  }
});
