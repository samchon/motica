import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { selectTriangleRegion } from "./selectTriangleRegion";

// Ported from the legacy host geometry/triangleRegionSelection.test.ts.
describe("selectTriangleRegion", () => {
  test("triangle region selection selects the intended incident face region and refuses invalid or nonbounding loops", (): void => {
  const indices: number[] = [
    0, 1, 2, 0, 2, 3, 4, 5, 1, 4, 1, 0, 5, 6, 2, 5, 2, 1, 6, 7, 3, 6, 3, 2, 7,
    4, 0, 7, 0, 3,
  ];
  function select(source: number[], boundary: number[]): number[] {
    const result = selectTriangleRegion({
      indices: source,
      boundary,
    });
    assert.ok(result.success);
    return result.value;
  }
  function refused(
    label: string,
    source: number[],
    boundary: number[],
    message: string,
  ): void {
    const result = selectTriangleRegion({ indices: source, boundary });
    assert.ok(!result.success, label);
    assert.equal(result.value, null, label);
    assert.match(result.errors[0]!.reason, new RegExp(message), label);
  }

  assert.deepStrictEqual(select(indices, [0, 1, 2, 3]), [0, 1], "inner");
  assert.deepStrictEqual(
    select(indices, [4, 5, 6, 7]),
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
    "outer",
  );
  refused("reversed inner", indices, [3, 2, 1, 0], "outside free edge");
  refused("against winding", [0, 1, 2], [2, 1, 0], "oriented region boundary");

  const tetra: number[] = [0, 2, 1, 0, 1, 3, 1, 2, 3, 2, 0, 3];
  assert.deepStrictEqual(select(tetra, [0, 2, 1]), [0], "one face");
  assert.deepStrictEqual(select(tetra, [1, 2, 0]), [1, 2, 3], "other side");

  const torus: number[] = [];
  function vertex(x: number, y: number): number {
    return (y % 3) * 3 + (x % 3);
  }
  for (let y: number = 0; y < 3; y++)
    for (let x: number = 0; x < 3; x++) {
      const [a, b, c, d] = [
        vertex(x, y),
        vertex(x + 1, y),
        vertex(x + 1, y + 1),
        vertex(x, y + 1),
      ];
      torus.push(a, b, c, a, c, d);
    }
  refused(
    "torus cycle",
    torus,
    [0, 1, 2],
    "separate one connected surface patch",
  );

  for (const boundary of [[], [0, 1], [0, 1, 2, 0], [0, 2, 4], [0, 1, -1]])
    refused(`boundary ${boundary}`, indices, boundary, "region");
  for (const broken of [
    [0, 1],
    [0, 0, 1],
    [-1, 1, 2],
    [0, 1, 2, 0, 1, 3],
    [0, 1, 2, 1, 0, 3, 0, 1, 4],
  ])
    refused(`source ${broken}`, broken, [0, 1, 2], "region");
  });
});
