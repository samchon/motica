import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { loadSweepSpine } from "./loadSweepSpine";

describe("loadSweepSpine", () => {
  test("loads the points and start normal and updates the transport", () => {
    const loaded = loadSweepSpine(
      {
        points: [
          { x: 0, y: 0, z: 0 },
          { x: 3, y: 0, z: 0 },
          { x: 3, y: 4, z: 0 },
        ],
        normal: { x: 0, y: 0, z: 1 },
      },
      false,
    );
    assert.ok(loaded.success);
    const transport = loaded.value;
    assert.equal(transport.count, 3);
    assert.deepEqual([...transport.points], [0, 0, 0, 3, 0, 0, 3, 4, 0]);
    assert.deepEqual([...transport.normal], [0, 0, 1]);
    // The chord length is the polygon's: 3 + 4.
    assert.ok(Math.abs(transport.length() - 7) <= 1e-12, `${transport.length()}`);
    const out: Float64Array = new Float64Array(3);
    transport.point(3 / 7, out, 0);
    assert.ok(
      Math.abs(out[0]! - 3) <= 1e-12 &&
        Math.abs(out[1]!) <= 1e-12 &&
        Math.abs(out[2]!) <= 1e-12,
      `${[...out]}`,
    );
  });

  test("leaves the first point along an authored start tangent", () => {
    const loaded = loadSweepSpine(
      {
        points: [
          { x: 0, y: 0, z: 0 },
          { x: 1, y: 0, z: 0 },
        ],
        normal: { x: 0, y: 0, z: 1 },
        tangents: { start: { x: 1, y: 1, z: 0 } },
      },
      false,
    );
    assert.ok(loaded.success);
    const transport = loaded.value;
    const out: Float64Array = new Float64Array(3);
    transport.tangent(0, out, 0);
    const norm: number = Math.hypot(out[0]!, out[1]!, out[2]!);
    assert.ok(
      Math.abs(out[0]! / norm - Math.SQRT1_2) <= 1e-12 &&
        Math.abs(out[1]! / norm - Math.SQRT1_2) <= 1e-12 &&
        Math.abs(out[2]!) <= 1e-12,
      `${[...out]}`,
    );
  });

  test("refuses a zero authored end tangent", () => {
    for (const [tangents, what] of [
      [{ start: { x: 0, y: 0, z: 0 } }, "start"],
      [{ end: { x: 0, y: 0, z: 0 } }, "end"],
    ] as const) {
      const rejected = loadSweepSpine(
            {
              points: [
                { x: 0, y: 0, z: 0 },
                { x: 1, y: 0, z: 0 },
              ],
              normal: { x: 0, y: 0, z: 1 },
              tangents,
            },
            true,
      );
      assert.ok(!rejected.success);
      assert.equal(rejected.value, null);
      assert.equal(rejected.errors[0]?.path, `$input.spine.tangents.${what}`);
      assert.equal(rejected.errors[0]?.reason, `sweep spine ${what} tangent must not be zero`);
    }
  });
});
