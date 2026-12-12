import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieRealizeConvexSupportLoft } from "@automovie/interface";

import { realize } from "./realize";

/** A 3 × 2 m box section from Y = 1 to 4 m, with constant support offsets. */
function prism(): IAutoMovieRealizeConvexSupportLoft.IInput {
  return {
    loft: {
      planes: [
        { id: "right", normal: [1, 0] },
        { id: "front", normal: [0, 1] },
        { id: "left", normal: [-1, 0] },
        { id: "back", normal: [0, -1] },
      ],
      spans: [
        {
          interval: { lowerY: 1, upperY: 4 },
          offsets: [
            [2, 2, 2, 2],
            [1, 1, 1, 1],
            [1, 1, 1, 1],
            [1, 1, 1, 1],
          ],
        },
      ],
    },
    topologyDomain: "prism",
    tolerance: 1e-6,
    maxPlanes: 4,
    maxEvents: 0,
    maxCells: 4,
    maxVertices: 16,
    minimumDirectionSine: 1e-6,
  };
}

describe("realize", () => {
  test("realizes the open four-face prism with its eight corners", () => {
    const realized = realize(prism());
    assert.ok(realized.success);
    const result = realized.value;
    assert.equal(result.mesh.indices!.length / 3, 8);
    assert.equal(result.mesh.physicalVertices!.sources.length, 8);
    assert.equal(result.intervals, 1);
    assert.equal(result.events, 0);
    for (const [axis, min, max] of [[0, -1, 2], [1, 1, 4], [2, -1, 1]] as const) {
      const values: number[] = result.mesh.positions.filter(
        (_: number, index: number): boolean => index % 3 === axis,
      );
      assert.ok(Math.abs(Math.min(...values) - min) <= 1e-12);
      assert.ok(Math.abs(Math.max(...values) - max) <= 1e-12);
    }
  });

  test("refuses invalid controls, a blank domain and too few or too many planes", () => {
    for (const input of [
      { ...prism(), tolerance: 0 },
      { ...prism(), topologyDomain: "  " },
      { ...prism(), maxPlanes: 3 },
      { ...prism(), loft: { ...prism().loft, planes: prism().loft.planes.slice(0, 2) } },
      { ...prism(), loft: { ...prism().loft, spans: [] } },
    ])
      refuses(input, /invalid-support-loft:/);
  });

  test("refuses duplicate identities and non-unit normals", () => {
    const duplicate = prism();
    duplicate.loft.planes[1] = { id: "right", normal: [0, 1] };
    refuses(duplicate, /invalid-support-plane:/);
    const scaled = prism();
    scaled.loft.planes[1] = { id: "front", normal: [0, 2] };
    refuses(scaled, /invalid-support-plane:/);
  });

  test("refuses normals that leave a half-plane of directions unbounded", () => {
    const open = prism();
    open.loft.planes = [
      { id: "a", normal: [1, 0] },
      { id: "b", normal: [Math.SQRT1_2, Math.SQRT1_2] },
      { id: "c", normal: [0, 1] },
    ];
    open.loft.spans[0]!.offsets = [[1, 1, 1, 1], [1, 1, 1, 1], [1, 1, 1, 1]];
    open.maxPlanes = 3;
    refuses(open, /unbounded-support-directions:/);
  });

  test("refuses unordered spans and mismatched shared endpoints", () => {
    const reversed = prism();
    reversed.loft.spans[0]!.interval = { lowerY: 4, upperY: 1 };
    refuses(reversed, /invalid-support-span:/);
    const broken = prism();
    broken.loft.spans.push({
      interval: { lowerY: 4, upperY: 5 },
      offsets: [
        [2.5, 2, 2, 2],
        [1, 1, 1, 1],
        [1, 1, 1, 1],
        [1, 1, 1, 1],
      ],
    });
    refuses(broken, /invalid-support-coefficients:/);
  });

  test("refuses an exhausted vertex budget without a partial mesh", () => {
    refuses({ ...prism(), maxVertices: 7 }, /support-vertex-budget-exhausted:/);
  });

  test("keeps the first lateral span when the second exceeds a work budget", () => {
    for (const [maxCells, path] of [[4, "$input.maxCells"], [8, "$input.maxVertices"]] as const) {
      const input = prism();
      input.loft.spans.push({
        interval: { lowerY: 4, upperY: 5 },
        offsets: input.loft.spans[0]!.offsets,
      });
      input.maxCells = maxCells;
      const result = realize(input);
      assert.ok(!result.success);
      assert.equal(result.errors[0]?.path, path);
      assert.equal(result.value?.intervals, 1);
      assert.equal(result.value?.mesh.indices!.length, 24);
      assert.equal(result.value?.mesh.physicalVertices!.sources.length, 8);
      assert.equal(result.value?.construction.length, 6);
    }
  });
});

function refuses(input: IAutoMovieRealizeConvexSupportLoft.IInput, reason: RegExp): void {
  const rejected = realize(input);
  assert.ok(!rejected.success);
  assert.equal(rejected.value, null);
  assert.match(rejected.errors[0]!.reason, reason);
}
