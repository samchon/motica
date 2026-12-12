import { readGeometryRefusal } from "../../test/engine/geometry/readGeometryRefusal";
import { readGeometryFailureReason } from "../../geometry-result/readGeometryFailureReason";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieLoftSectionBoundary, IAutoMovieLoftViewRead, IAutoMovieViewSectionField, IAutoMovieGeometryError, IAutoMovieResult } from "@automovie/interface";

import { CHAIN } from "./CHAIN";
import { create } from "./create";
import { transform } from "./transform";

const jets = (
  extent: IAutoMovieViewSectionField.IStationJet,
  shoulder: IAutoMovieViewSectionField.IStationJet,
): IAutoMovieLoftViewRead.IJets => ({
  extents: [extent, extent, extent, extent],
  shoulders: [shoulder, shoulder, shoulder, shoulder],
});
const first: IAutoMovieLoftSectionBoundary.IEnd = { station: 0, inputs: jets([2, 0.2, 0.02], [0.4, 0, 0]) };
const last: IAutoMovieLoftSectionBoundary.IEnd = { station: 10, inputs: jets([3, -0.1, 0], [0.6, 0.01, 0]) };

describe("create", () => {
  test("bridges copies of the endpoint jets with their transformed controls", () => {
    const out: IAutoMovieResult<
      IAutoMovieLoftSectionBoundary.IBridge,
      IAutoMovieGeometryError,
      null
    > = create(first, last);
    assert.ok(out.success);
    if (!out.success) return;
    assert.equal(out.value.kind, "native");
    assert.deepEqual(out.value.ends, [first, last]);
    assert.notEqual(out.value.ends[0].inputs.extents[0], first.inputs.extents[0]);
    assert.deepEqual(out.value.controls, [transform(first.inputs), transform(last.inputs)]);
  });

  test("refuses a chain endpoint by name", () => {
    const chain: IAutoMovieLoftSectionBoundary.IEnd = {
      station: 10,
      inputs: { ...last.inputs, touch: last.inputs.extents },
    };
    assert.deepEqual(readGeometryRefusal(create(first, chain)), CHAIN);
  });

  test("refuses stations that do not increase and invalid scalars", () => {
    for (const [a, b] of [
      [first, { ...last, station: 0 }],
      [first, { ...last, inputs: jets([3, 0, 0], [1, 0, 0]) }],
    ] as const) {
      const out = create(a, b);
      assert.equal(out.success, false);
      if (!out.success) assert.match(readGeometryFailureReason(out), /two increasing stations/);
    }
  });

  test("refuses an endpoint whose log slope overflows", () => {
    // 1 / 1e-310 = 1e310 rounds to an infinity.
    const out = create(first, { station: 10, inputs: jets([1e-310, 1, 0], [0.5, 0, 0]) });
    assert.equal(out.success, false);
    if (!out.success) assert.match(readGeometryFailureReason(out), /not finitely representable/);
  });
});
