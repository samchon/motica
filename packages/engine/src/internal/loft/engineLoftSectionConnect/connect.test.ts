import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieFamily, IAutoMovieLoftChain, IAutoMovieLoftViewRead } from "@automovie/interface";

import { connect } from "./connect";
import { readMissingGeometryRefusal } from "../../test/engine/geometry/readMissingGeometryRefusal";

const lower: IAutoMovieLoftChain.ILayer = { y: 0, coefficients: [1, 1], slopes: [0, 0] };
const upper: IAutoMovieLoftChain.ILayer = { y: 10, coefficients: [2, 2], slopes: [0, 0] };
const basis: IAutoMovieFamily = { kind: "basis", order: 1, rows: [[1, 1], [0, 0], [0, 0]] };
const jets = (r: number, slope: number): IAutoMovieLoftViewRead.IJets => ({
  extents: [[r, slope, 0], [r, slope, 0], [r, slope, 0], [r, slope, 0]],
  shoulders: [[0.4, 0, 0], [0.4, 0, 0], [0.4, 0, 0], [0.4, 0, 0]],
});
const native = (r: number, slope: number): IAutoMovieFamily => ({ kind: "native", inputs: jets(r, slope) });

describe("connect", () => {
  test("refuses bounds that do not increase", () => {
    assert.equal(
      readMissingGeometryRefusal(connect(basis, upper, basis, lower)),
      "A continuation span needs increasing physical bounds.",
    );
  });

  test("connects two basis ends by the basis law", () => {
    assert.deepEqual(connect(basis, lower, basis, upper), {
      success: true,
      value: { kind: "basis", from: 0, to: 10 },
    });
  });

  test("bridges two native ends", () => {
    const out = connect(native(2, 0.1), lower, native(3, -0.1), upper);
    assert.ok(out.success && out.value.kind === "native");
    if (!out.success || out.value.kind !== "native") return;
    assert.deepEqual(out.value.law.ends, [
      { station: 0, inputs: jets(2, 0.1) },
      { station: 10, inputs: jets(3, -0.1) },
    ]);
  });

  test("mixes a native bottom with a basis top, extending the native end as a constant", () => {
    const out = connect(native(2, 0.1), lower, basis, upper);
    assert.ok(out.success && out.value.kind === "mixed");
    if (!out.success || out.value.kind !== "mixed") return;
    assert.equal(out.value.nativeEnd, "bottom");
    assert.deepEqual([out.value.from, out.value.to], [0, 10]);
    assert.equal(out.value.native.kind, "native");
    if (out.value.native.kind === "native")
      assert.deepEqual(out.value.native.ends[1].inputs.extents, Array(4).fill([2, 0, 0]));
    assert.equal(out.value.basis.kind, "endpoint");
    if (out.value.basis.kind === "endpoint") {
      assert.deepEqual(out.value.basis.field, basis);
      assert.equal(out.value.basis.binding.station, 10);
    }
  });

  test("mixes a basis bottom with a native top, binding the basis to the lower layer", () => {
    const out = connect(basis, lower, native(3, 0.2), upper);
    assert.ok(out.success && out.value.kind === "mixed");
    if (!out.success || out.value.kind !== "mixed") return;
    assert.equal(out.value.nativeEnd, "top");
    if (out.value.native.kind === "native")
      assert.deepEqual(out.value.native.ends[0].inputs.extents, Array(4).fill([3, 0, 0]));
    if (out.value.basis.kind === "endpoint") assert.equal(out.value.basis.binding.station, 0);
  });

  test("passes on a bridge refusal", () => {
    const out = connect(native(2, 0), lower, native(1e-310, 1), upper);
    assert.equal(out.success, false);
  });
});
