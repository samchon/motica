import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { swingConeAngle } from "./swingConeAngle";

describe("swingConeAngle", () => {
  test("reads a single axis's swing as its own angle", () => {
    assert.equal(swingConeAngle(180, 0), 180);
    assert.ok(Math.abs(swingConeAngle(120, 0) - 120) <= 1e-12);
    assert.ok(Math.abs(swingConeAngle(0, -90) - 90) <= 1e-12);
    assert.ok(Math.abs(swingConeAngle(0, 0.000001) - 0.000001) <= 1e-12);
  });

  test("combines orthogonal axes as 2·acos(cos(f/2)·cos(a/2))", () => {
    // cos 45° · cos 45° = 1/2, so the cone is 2 · 60° = 120°.
    assert.ok(Math.abs(swingConeAngle(90, 90) - 120) <= 1e-12);
    assert.equal(swingConeAngle(180, 180), 180);
    assert.ok(swingConeAngle(120, 45) > 120);
  });
});


test("computes the angle of composed orthogonal swings", (): void => {
  assert.equal(
    nclose(swingConeAngle(90, 0), 90, 1e-12),
    true,
    "one axis",
  );
  assert.equal(
    nclose(swingConeAngle(90, 90), 120, 1e-12),
    true,
    "both axes",
  );
  assert.deepEqual(
    swingConeAngle(0, 0),
    0,
    "no swing",
  );
});
