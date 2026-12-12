import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMoviePlacedContactGripProps, IAutoMovieRigidTransform } from "@automovie/interface";

import { measureGrip } from "./measureGrip";

const half: number = Math.SQRT1_2;
const props: IAutoMoviePlacedContactGripProps = { kind: "grip", path: "$g", maxDistance: 0.01, maxAngle: 0.1 };
const identity: IAutoMovieRigidTransform = { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } };

describe("measureGrip", (): void => {
  test("is exact when the prop sits at the expected offset in the hand frame", (): void => {
    const hand: IAutoMovieRigidTransform = { position: { x: 1, y: 2, z: 3 }, rotation: { x: 0, y: half, z: 0, w: half } };
    // Expected local offset (0,0,1) rotated by +90° yaw is world (1,0,0).
    const result = measureGrip(props, {
      hand,
      prop: { position: { x: 2, y: 2, z: 3 }, rotation: hand.rotation },
      expected: { position: { x: 0, y: 0, z: 1 }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
    });
    assert.ok(result.success && result.value.type === "measured" && result.value.kind === "grip");
    assert.ok(result.value.distance < 1e-15 && result.value.angle < 1e-7);
    assert.equal(result.value.violations.length, 0);
  });

  test("measures the separation and the shortest rotation against the limits", (): void => {
    // A 90° turn about Y and a 0.05 m slide exceed both limits.
    const result = measureGrip(props, {
      hand: identity,
      prop: { position: { x: 0.05, y: 0, z: 0 }, rotation: { x: 0, y: half, z: 0, w: half } },
      expected: identity,
    });
    assert.ok(result.success && result.value.type === "measured" && result.value.kind === "grip");
    assert.ok(Math.abs(result.value.distance - 0.05) < 1e-12);
    assert.ok(Math.abs(result.value.angle - Math.PI / 2) < 1e-12);
    assert.deepEqual(result.value.violations.map(({ path }) => path), ["$g.distance", "$g.angle"]);
  });

  test("refuses an angle limit beyond pi", (): void => {
    const result = measureGrip({ ...props, maxAngle: 4 }, { hand: identity, prop: identity, expected: identity });
    assert.ok(!result.success && result.value.type === "invalid");
    assert.deepEqual(result.errors.map(({ path }) => path), ["$g.maxAngle"]);
  });
});
