import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieLoftChain, IAutoMovieLoftViewRead } from "@automovie/interface";

import { requireGeometryValue } from "../../test/engine/geometry/requireGeometryValue";
import { bind } from "../engineLoftSectionSource/bind";
import { finish } from "./finish";

const layer = (y: number, v: number): IAutoMovieLoftChain.ILayer => ({
  y,
  coefficients: [v, v, -v, -v],
  slopes: [0, 0, 0, 0],
});
const jets: IAutoMovieLoftViewRead.IJets = {
  extents: [[2, 0.1, 0], [2, 0.1, 0], [2, 0.1, 0], [2, 0.1, 0]],
  shoulders: [[0.4, 0, 0], [0.4, 0, 0], [0.4, 0, 0], [0.4, 0, 0]],
};
const chain = (layers: IAutoMovieLoftChain.ILayer[]): IAutoMovieLoftChain => ({
  name: "finish",
  basis: "spline",
  order: 2,
  rule: "polar",
  samples: 4,
  layers,
});

describe("finish", () => {
  test("returns a chain without section sources unchanged", () => {
    const at: IAutoMovieLoftChain = chain([layer(0, 1), layer(10, 3)]);
    assert.equal(requireGeometryValue(finish(at)), at);
  });

  test("connects each span touching a section source by its law", () => {
    const top: IAutoMovieLoftChain.ILayer = layer(10, 3);
    const sourced: IAutoMovieLoftChain.ILayer = { ...top, sectionSource: bind(top, { kind: "native", inputs: jets }) };
    const out: IAutoMovieLoftChain = requireGeometryValue(finish(chain([layer(-5, 0.5), layer(0, 1), sourced])));
    assert.equal(out.sectionSpans?.length, 1);
    const span = out.sectionSpans![0]!;
    assert.equal(span.kind, "mixed");
    if (span.kind !== "mixed") return;
    assert.deepEqual([span.from, span.to, span.nativeEnd], [0, 10, "top"]);
    // The native top extends to the basis bottom as a constant.
    if (span.native.kind === "native") {
      assert.deepEqual(span.native.ends[0].inputs.extents, Array(4).fill([2, 0, 0]));
      assert.deepEqual(span.native.ends[1].inputs, jets);
    }
  });

  test("replaces a span of the same bounds and keeps disjoint ones", () => {
    const top: IAutoMovieLoftChain.ILayer = layer(10, 3);
    const sourced: IAutoMovieLoftChain.ILayer = { ...top, sectionSource: bind(top, { kind: "native", inputs: jets }) };
    const out: IAutoMovieLoftChain = requireGeometryValue(finish({
      ...chain([layer(-5, 0.5), layer(0, 1), sourced]),
      sectionSpans: [
        { kind: "basis", from: 0, to: 10 },
        { kind: "basis", from: 20, to: 30 },
      ],
    }));
    assert.deepEqual(
      out.sectionSpans!.map((s) => s.kind),
      ["basis", "mixed"],
    );
  });

  test("refuses to overlap an existing composed span", () => {
    const top: IAutoMovieLoftChain.ILayer = layer(10, 3);
    const sourced: IAutoMovieLoftChain.ILayer = { ...top, sectionSource: bind(top, { kind: "native", inputs: jets }) };
    const refused = finish({
      ...chain([layer(0, 1), sourced]),
      sectionSpans: [{ kind: "basis", from: 5, to: 15 }],
    });
    assert.ok(!refused.success);
    assert.equal(refused.value, null);
    assert.deepEqual(refused.errors.map(({ path, value }) => [path, value]), [["$input.sectionSpans", [5, 15]]]);
    assert.match(refused.errors[0]!.reason, /overlaps an existing composed span/);
  });
});
