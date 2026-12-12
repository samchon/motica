import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieContourLoft64 } from "@automovie/interface";

import { contourStripOracle as O } from "../../test/engine/contourStripOracle";
import { realizeContourLoft64 } from "./realizeContourLoft64";
import { tessellateContourLoft64 } from "./tessellateContourLoft64";

// A 6 by 3 mm rectangle about the y axis, at y.
const rectangle = (y: number): O.V[] => [
  [-3, y, -1.5],
  [3, y, -1.5],
  [3, y, 1.5],
  [-3, y, 1.5],
];
const prism: IAutoMovieContourLoft64 = {
  sections: [0, 3].map((y: number, i: number): IAutoMovieContourLoft64.ISection => ({
    coordinateMm: y,
    loops: [{ curve: O.curve(`prism-${i}`, rectangle(y)), winding: 1 }],
  })),
  events: [],
  intervals: [{ beforeMm: 0, afterMm: 3, groups: [{ before: [0], after: [0], supported: true, reason: null }] }],
  chordToleranceMm: 0.25,
};

describe("tessellateContourLoft64", () => {
  test("tessellates a prism's lateral surface in metres with its exact area", () => {
    const out: IAutoMovieContourLoft64.IResult = tessellateContourLoft64(prism);
    assert.deepEqual(out.unresolved, []);
    assert.equal(out.primitiveRanges!.length, 1);
    const p: number[] = out.mesh.positions;
    const ids: number[] = out.mesh.indices!;
    assert.equal(ids.length % 3, 0);
    assert.ok(ids.every((i: number): boolean => i >= 0 && i < p.length / 3));
    let area: number = 0;
    for (let t: number = 0; t < ids.length; t += 3) {
      const [a, b, c] = [ids[t]!, ids[t + 1]!, ids[t + 2]!].map((i: number): number[] => p.slice(3 * i, 3 * i + 3));
      const u: number[] = [0, 1, 2].map((k: number): number => b![k]! - a![k]!);
      const v: number[] = [0, 1, 2].map((k: number): number => c![k]! - a![k]!);
      area += Math.hypot(u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!) / 2;
    }
    // Perimeter 18 mm times height 3 mm, in square metres.
    assert.ok(Math.abs(area - 54e-6) < 1e-15, `${area}`);
    for (let i: number = 0; i < p.length; i += 3) {
      assert.ok(Math.abs(p[i]!) <= 0.003 + 1e-18 && Math.abs(p[i + 2]!) <= 0.0015 + 1e-18, `${i}`);
      assert.ok(p[i + 1] === 0 || p[i + 1] === 0.003, `${i}`);
    }
    assert.equal(out.mesh.normals!.length, p.length);
    assert.equal(out.mesh.uvs, null);
    assert.equal(out.mesh.skin, null);
  });

  test("publishes each section ring closed, in metres, with one phase per point", () => {
    const out: IAutoMovieContourLoft64.IResult = tessellateContourLoft64(prism);
    assert.equal(out.construction.length, 2);
    out.construction.forEach((ring, i: number): void => {
      assert.equal(ring.closed, true);
      assert.equal(ring.points.length, ring.phases?.length);
      assert.ok(ring.points.every((q) => q[1] === 0.003 * i));
      assert.ok(ring.points.some((q) => q[0] === 0.003 && q[2] === 0.0015));
    });
  });

  test("retains the original ordinal of an unresolved group in unsorted intervals", () => {
    const result = realizeContourLoft64({
      ...prism,
      sections: [...prism.sections, {
        coordinateMm: 6,
        loops: [{ curve: O.curve("prism-2", rectangle(6)), winding: 1 }],
      }],
      intervals: [
        { beforeMm: 3, afterMm: 6, groups: [{ before: [0], after: [0], supported: true, reason: null }] },
        { beforeMm: 0, afterMm: 3, groups: [{ before: [0], after: [0], supported: false, reason: "Saved gap" }] },
      ],
    });
    assert.ok(!result.success);
    assert.ok(result.value !== null && result.value.mesh.indices!.length > 0);
    assert.equal(result.errors[0]!.path, "$input.intervals[1].groups[0]");
    assert.deepEqual(result.value.unresolved, [{
      interval: 1,
      group: 0,
      beforeMm: 0,
      afterMm: 3,
      incoming: 1,
      outgoing: 1,
      reason: "Saved gap",
    }]);
  });

  test("reports explicit brackets against their original intervals and events", () => {
    const interval: IAutoMovieContourLoft64.IInterval = {
      beforeMm: 0, afterMm: 6, groups: [],
    };
    const event: IAutoMovieContourLoft64.IEvent = {
      name: "unbracketed cap",
      kind: "maximum",
      regular: true,
      coordinateMm: 4,
      beforeMm: 0,
      afterMm: 6,
      before: [0],
      after: [],
      terminal: [0, 4, 0],
    };
    const result = realizeContourLoft64({
      ...prism,
      sections: [...prism.sections, { coordinateMm: 6, loops: [] }],
      intervals: [interval],
      events: [event],
    });

    assert.ok(!result.success);
    assert.equal(result.value, null);
    assert.deepEqual(result.errors.map(({ path, value }) => [path, value]), [
      ["$input.intervals[0]", interval],
      ["$input.events[0]", event],
    ]);
  });

  test("retains a valid slab alongside an unaddressable declared interval", () => {
    const invalid: IAutoMovieContourLoft64.IInterval = { beforeMm: 0, afterMm: 6, groups: [] };
    const result = realizeContourLoft64({
      ...prism,
      intervals: [invalid, ...prism.intervals!],
    });

    assert.ok(!result.success && result.value !== null);
    assert.equal(result.errors[0]?.path, "$input.intervals[0]");
    assert.equal(result.errors[0]?.value, invalid);
    assert.equal(result.value.primitiveRanges?.length, 1);
    assert.ok(result.value.mesh.indices!.length > 0);
  });
});
