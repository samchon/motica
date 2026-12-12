import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { vehiclePrepareAckermann } from "./vehiclePrepareAckermann";

describe("vehiclePrepareAckermann", () => {
  const prepare = vehiclePrepareAckermann({ wheelbase: 2.6, track: 1.5, rear: 1.2 });

  test("turns the rear axle on sqrt(R² − rear²) about the path's centre", () => {
    const result = prepare({ curvature: 0.2 });
    assert.ok(result.success);
    const axle: number = Math.sqrt(25 - 1.2 * 1.2);
    assert.ok(nclose(result.value.radius, axle, 1e-12));
    assert.ok(nclose(Math.tan((result.value.mean * Math.PI) / 180), 2.6 / axle, 1e-12));
  });

  test("steers the other way in reverse and straight on a straight", () => {
    const ahead = prepare({ curvature: 0.2 });
    const back = prepare({ curvature: 0.2, reverse: true });
    assert.ok(ahead.success && back.success);
    assert.equal(back.value.mean, -ahead.value.mean);
    const straight = prepare({ curvature: 0 });
    assert.ok(straight.success);
    assert.equal(straight.value.mean, 0);
    assert.equal(straight.value.radius, Infinity);
  });

  test("refuses a path tighter than the rear distance and admits it exactly", () => {
    const refused = prepare({ curvature: 1 / 1.1 });
    assert.ok(!refused.success);
    assert.equal(refused.errors[0]!.path, "$input.curvature");
    assert.match(refused.errors[0]!.reason, /shorter than the 1.2 m/);
    const tight = vehiclePrepareAckermann({ wheelbase: 2, track: 1, rear: 0.5 })({ curvature: 2 });
    assert.ok(tight.success);
    assert.equal(tight.value.radius, 0);
  });
});
