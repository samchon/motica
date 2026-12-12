import assert from "node:assert/strict";
import { requireLoftSample } from "../../test/engine/geometry/requireLoftSample";
import { describe, test } from "vitest";
import { value } from "./value";

const E: number = Math.SQRT2 - 1;

describe("value", () => {
  test("reads the radius of a four-quarter circle at every phase", () => {
    const read: ReturnType<typeof value> = value({
      extents: [6, 6, 6, 6],
      shoulders: [E, E, E, E],
    });
    for (const phi of [0, 1, 3, 5]) assert.ok(Math.abs(requireLoftSample(read, phi) - 6) < 1e-9);
  });

  test("reads a chain's point distance from the origin", () => {
    const read: ReturnType<typeof value> = value({
      extents: [6, 6, 6, 6],
      shoulders: [E, E, E, E],
      touch: [0, 0, 0, 0],
    });
    for (const phi of [0, 1, 3, 5]) assert.ok(Math.abs(requireLoftSample(read, phi) - 6) < 1e-9);
  });

  test("reads the guide half extents of an unequal box at the guide phases", () => {
    const read: ReturnType<typeof value> = value({
      extents: [6, 2, 3, 4],
      shoulders: [E, E, E, E],
    });
    assert.ok(Math.abs(requireLoftSample(read, 0) - 6) < 1e-9);
    assert.ok(Math.abs(requireLoftSample(read, Math.PI / 2) - 2) < 1e-9);
    assert.ok(Math.abs(requireLoftSample(read, Math.PI) - 3) < 1e-9);
    assert.ok(Math.abs(requireLoftSample(read, (3 * Math.PI) / 2) - 4) < 1e-9);
  });
});
