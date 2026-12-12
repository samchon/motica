import type { IAutoMovieVector3 } from "@automovie/interface";
import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { prepareHumanStandoff } from "./prepareHumanStandoff";

describe("prepareHumanStandoff", () => {
  test("stops gap + chest short of the target on the floor and faces along the horizontal line", () => {
    const stop: ReturnType<typeof prepareHumanStandoff> = prepareHumanStandoff({ offset: 0 }, 0.6, 0.15);
    // 3-4-5 horizontal triangle: dx = 3, dz = 4, d = 5, unit = (0.6, 0, 0.8), back = 0.75.
    const result: ReturnType<typeof stop> = stop({ x: 1, y: 0.9, z: 2 }, { x: 4, y: 1.5, z: 6 });
    assert.ok(result.success);
    assert.ok(vclose(result.value.at, { x: 4 - 0.6 * 0.75, y: 0, z: 6 - 0.8 * 0.75 }, 1e-12));
    assert.ok(nclose(result.value.yaw, (Math.atan2(3, 4) * 180) / Math.PI, 1e-12));

    // Cardinal direction along -X -> yaw = -90 degrees.
    const west: ReturnType<typeof stop> = stop({ x: 5, y: 0, z: 0 }, { x: 0, y: 0, z: 0 });
    assert.ok(west.success);
    assert.ok(vclose(west.value.at, { x: 0.75, y: 0, z: 0 }, 1e-12));
    assert.ok(nclose(west.value.yaw, -90, 1e-12));
  });

  test("refuses a target horizontally coincident with the starting point", () => {
    const stop: ReturnType<typeof prepareHumanStandoff> = prepareHumanStandoff({ offset: 3 }, 0.5, 0.1);
    const result: ReturnType<typeof stop> = stop({ x: 2, y: 0, z: 3 }, { x: 2, y: 1.8, z: 3 });
    assert.ok(!result.success);
    assert.equal(result.errors[0]!.kind, "reach");
    assert.equal(result.errors[0]!.axis, "target");
    assert.equal(result.errors[0]!.value, null);
    assert.equal(result.value, null);
    assert.equal(result.errors[0]!.location?.filmTime, 3);
    assert.deepEqual(result.errors[0]!.location?.point, { x: 2, y: 1.8, z: 3 });
  });
});

test("reports an excessive gap only after finding a horizontal direction", (): void => {
  const stop: ReturnType<typeof prepareHumanStandoff> = prepareHumanStandoff({ offset: 3 }, 0.5, 0.1);
  const from: IAutoMovieVector3 = { x: 2, y: 0, z: 3 };
  const short: ReturnType<typeof stop> = stop(from, { ...from, z: 3.5 });
  assert.ok(!short.success);
  assert.equal(short.value, null);
  assert.equal(short.errors[0]!.axis, "at");
  assert.deepEqual(short.errors[0]!.feasible, { kind: "range", minimum: 0, maximum: 0.4, open: "minimum", unit: "m" });
  assert.ok(stop(from, { ...from, z: 3.6 }).success);
});
