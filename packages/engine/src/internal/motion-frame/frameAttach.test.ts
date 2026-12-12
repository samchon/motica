import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieRigidTransform } from "@automovie/interface";

import { frameAttach } from "./frameAttach";

const identity = { x: 0, y: 0, z: 0, w: 1 };
const at = (x: number, y: number = 0, rotation = identity): IAutoMovieRigidTransform => ({ position: { x, y, z: 0 }, rotation });
const one = (): number => 1;

describe("frameAttach", () => {
  test("refuses an attachment without a parent", () => {
    const result = frameAttach({ child: () => at(0), time: 0, parents: [] });
    assert.ok(!result.success && result.errors[0]?.cause === "parents");
  });

  test("holds the child at the offset it had from its parent at the attach time", () => {
    const result = frameAttach({
      child: () => at(5, 2),
      time: 1,
      parents: [{ frame: (t) => at(t), weight: one }],
    });
    assert.ok(result.success);
    assert.deepEqual(result.value.offsets[0]!.position, { x: 4, y: 2, z: 0 });
    assert.deepEqual(result.value.transform(3).position, { x: 7, y: 2, z: 0 });
  });

  test("blends two parents by weight: equal weights take the midpoint", () => {
    const result = frameAttach({
      child: () => at(0),
      time: 0,
      parents: [
        { frame: () => at(0), weight: one, offset: at(0) },
        { frame: () => at(2), weight: one, offset: at(0) },
      ],
    });
    assert.ok(result.success);
    const frame = result.value.transform(0);
    assert.deepEqual(frame.position, { x: 1, y: 0, z: 0 });
    assert.ok(Math.abs(Math.abs(frame.rotation.w) - 1) < 1e-15);
  });

  test("follows the child when no parent carries weight", () => {
    const result = frameAttach({
      child: (t) => at(10 * t),
      time: 0,
      parents: [
        { frame: () => at(0), weight: () => 0, offset: at(0) },
        { frame: () => at(2), weight: () => 0, offset: at(0) },
      ],
    });
    assert.ok(result.success);
    assert.deepEqual(result.value.transform(0.5).position, { x: 5, y: 0, z: 0 });
  });

  test("weights three or more parents by share: 1, 1, 2 at x = 0, 4, 8 meet at 5", () => {
    const result = frameAttach({
      child: () => at(0),
      time: 0,
      parents: [
        { frame: () => at(0), weight: one, offset: at(0) },
        { frame: () => at(4), weight: one, offset: at(0) },
        { frame: () => at(8), weight: () => 2, offset: at(0) },
      ],
    });
    assert.ok(result.success);
    const frame = result.value.transform(0);
    assert.equal(frame.position.x, 5);
    assert.ok(Math.abs(Math.abs(frame.rotation.w) - 1) < 1e-12);
  });

  test("refuses to derive an offset between parents turned half a revolution apart", () => {
    const result = frameAttach({
      child: () => at(0),
      time: 0,
      parents: [
        { frame: () => at(0), weight: one },
        { frame: () => at(0, 0, { x: 0, y: 1, z: 0, w: 0 }), weight: one },
      ],
    });
    assert.ok(!result.success && result.errors[0]?.cause === "opposed" && result.errors[0]?.path === "$input.parents[1].offset");
  });

  test("collects opposed parents without sampling the child", () => {
    const result = frameAttach({
      child: () => { throw new Error("The child needs no offset when parents are refused."); },
      time: 5,
      parents: [
        { frame: () => at(0), weight: one },
        { frame: () => at(1, 0, { x: 0, y: 1, z: 0, w: 0 }), weight: one },
        { frame: () => at(2, 0, { x: 0, y: 1, z: 0, w: 0 }), weight: one },
      ],
    });
    assert.ok(!result.success);
    assert.deepEqual(result.errors.map(({ path, location }) => ({ path, location })), [
      { path: "$input.parents[1].offset", location: { filmTime: 5, point: { x: 1, y: 0, z: 0 } } },
      { path: "$input.parents[2].offset", location: { filmTime: 5, point: { x: 2, y: 0, z: 0 } } },
    ]);
  });

  test("samples the blended frame's velocity", () => {
    const result = frameAttach({
      child: () => at(0),
      time: 0,
      parents: [{ frame: (t) => at(4 * t), weight: one, offset: at(0) }],
    });
    assert.ok(result.success);
    assert.ok(Math.abs(result.value.sample(1).velocity.x - 4) < 1e-9);
  });
});
