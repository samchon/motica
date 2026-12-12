import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMoviePlacedContactSupportProps } from "@automovie/interface";

import { measureSupport } from "./measureSupport";

const half: number = Math.SQRT1_2;
const props: IAutoMoviePlacedContactSupportProps = { kind: "support", path: "$s", maxGap: 0.01, maxSlip: 0.02 };

describe("measureSupport", (): void => {
  test("measures the signed normal gap and tangential slip in the support frame", (): void => {
    // A +90° yaw maps local +X to world -Z, so the world offset (0, 0.005, -0.003)
    // reads as local (0.003, 0.005, 0): 0.005 m above and 0.003 m aside.
    const result = measureSupport(props, {
      point: { x: 1, y: 0.005, z: -0.003 },
      frame: { position: { x: 1, y: 0, z: 0 }, rotation: { x: 0, y: half, z: 0, w: half } },
      anchor: { x: 0, y: 0, z: 0 },
    });
    assert.ok(result.success && result.value.type === "measured" && result.value.kind === "support");
    assert.ok(Math.abs(result.value.gap - 0.005) < 1e-12);
    assert.ok(Math.abs(result.value.slip - 0.003) < 1e-12);
    assert.equal(result.value.violations.length, 0);
  });

  test("reports a gap beyond the limit as a range finding", (): void => {
    const result = measureSupport(props, {
      point: { x: 0, y: -0.05, z: 0 },
      frame: { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
      anchor: { x: 0, y: 0, z: 0 },
    });
    assert.ok(result.success && result.value.type === "measured" && result.value.kind === "support");
    assert.equal(result.value.gap, -0.05);
    assert.deepEqual(result.value.violations.map(({ path }) => path), ["$s.gap"]);
  });

  test("refuses a non-unit frame or negative limits before measuring", (): void => {
    const result = measureSupport(
      { ...props, maxSlip: -1 },
      {
        point: { x: 0, y: 0, z: 0 },
        frame: { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 3 } },
        anchor: { x: 0, y: 0, z: 0 },
      },
    );
    assert.ok(!result.success && result.value.type === "invalid");
    assert.deepEqual(result.errors.map(({ path }) => path), ["$s.frame.rotation", "$s.maxSlip"]);
  });
});
