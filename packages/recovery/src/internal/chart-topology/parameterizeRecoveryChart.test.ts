import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieRecoveryChartMap } from "@automovie/interface";
import { parameterizeRecoveryChart } from "./parameterizeRecoveryChart";

const square: IAutoMovieRecoveryChartMap.IInput = {
  vertices: 6,
  triangles: [
    [0, 1, 4],
    [0, 4, 3],
    [3, 4, 5],
    [3, 5, 2],
    [4, 1, 5],
    [1, 2, 5],
  ],
  fixed: [
    { vertex: 0, u: 0, v: 0 },
    { vertex: 1, u: 1, v: 0 },
    { vertex: 2, u: 1, v: 1 },
    { vertex: 3, u: 0, v: 1 },
  ],
  tolerance: 1e-12,
  maxIterations: 10,
};


test("solves a harmonic coordinate pair in original vertex order", (): void => {
  const result = parameterizeRecoveryChart(square);
  assert.ok(result.success);
  const harmonic = result.value;
  assert.equal(
    harmonic.qualified &&
      harmonic.residual <= square.tolerance &&
      harmonic.parameters[4].every((value) => nclose(value, 2 / 5)) &&
      harmonic.parameters[5].every((value) => nclose(value, 3 / 5)),
    true,
    "free UVs solve the coupled original Laplacian",
  );
  assert.deepStrictEqual(
    harmonic.parameters.slice(0, 4),
    [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
    "source-order anchor coordinates",
  );
});

test("records a truncated solve and original reversed-triangle addresses", (): void => {
  const limited = parameterizeRecoveryChart({ ...square, maxIterations: 1 });
  assert.ok(!limited.success && limited.value !== null);
  const limitedMap = limited.value;
  assert.deepStrictEqual(
    limitedMap.iterations,
    [1, 1],
    "map budget counts by axis",
  );
  assert.equal(
    !limitedMap.qualified &&
      nclose(limitedMap.residual, 3 / 8) &&
      limitedMap.failedTriangles.length === 0,
    true,
    "one map step retains valid coordinates with unresolved equations",
  );
  const reflected = parameterizeRecoveryChart({
    ...square,
    triangles: square.triangles.map(([a, b, c]): [number, number, number] => [
      a,
      c,
      b,
    ]),
  });
  assert.ok(!reflected.success && reflected.value !== null);
  const reversed = reflected.value;
  assert.deepStrictEqual(
    reversed.failedTriangles,
    [0, 1, 2, 3, 4, 5],
    "reversed map keeps original failed triangle addresses",
  );
  assert.equal(
    reversed.qualified,
    false,
    "reversed map remains an unqualified result",
  );
});

test("refuses invalid anchors, source incidence and equation budgets", (): void => {
  const mapRefusals: [
    string,
    Partial<IAutoMovieRecoveryChartMap.IInput>,
    string,
  ][] = [
    ["two vertices", { vertices: 2 }, "parameterization budgets"],
    ["zero map cap", { maxIterations: 0 }, "parameterization budgets"],
    ["zero map tolerance", { tolerance: 0 }, "parameterization budgets"],
    [
      "outside triangle address",
      { triangles: [[0, 1, 6]] },
      "triangle addresses are invalid",
    ],
    [
      "repeated triangle address",
      { triangles: [[0, 1, 1]] },
      "three distinct addresses",
    ],
    [
      "outside anchor address",
      { fixed: [{ vertex: 6, u: 0, v: 0 }] },
      "unit-square fixed chart coordinates",
    ],
    [
      "anchor outside the unit square",
      { fixed: [{ vertex: 0, u: 2, v: 0 }] },
      "unit-square fixed chart coordinates",
    ],
    ["missing connected anchor", { fixed: [] }, "fixed boundary or guide"],
  ];
  for (const [name, edit, reason] of mapRefusals) {
    const result = parameterizeRecoveryChart({ ...square, ...edit });
    assert.ok(!result.success, name);
    assert.equal(result.value, null, name);
    assert.ok(result.errors[0]?.reason.includes(reason), name);
  }
});

test("keeps fixed and free UV ownership when incidence and anchor order change", (): void => {
  // Each free vertex has four neighbours. Solving 4a - b = 1 and
  // 4b - a = 2 gives a = 2/5 and b = 3/5 on each axis.
  const reordered = parameterizeRecoveryChart({
    ...square,
    triangles: [...square.triangles].reverse().map(([a, b, c]) => [b, c, a]),
    fixed: [...square.fixed].reverse(),
  });
  assert.ok(reordered.success);
  const permuted = reordered.value;
  assert.ok(permuted.qualified);
  assert.deepEqual(permuted.failedTriangles, []);
  assert.ok(permuted.parameters[4].every((value) => nclose(value, 2 / 5, 1e-12)));
  assert.ok(permuted.parameters[5].every((value) => nclose(value, 3 / 5, 1e-12)));
});
