import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IEquineHeadClearanceSegment } from "./IEquineHeadClearanceSegment";
import { requireClearEquineHeadClearance } from "./requireClearEquineHeadClearance";

const HEAD: IEquineHeadClearanceSegment = { id: "head", from: { x: 0, y: 1, z: 0 }, to: { x: 0, y: 1, z: 0.5 }, radius: 0.125 };

function forearm(x: number): IEquineHeadClearanceSegment {
  return { id: "leftForeRadius", from: { x, y: 0.5, z: 0.25 }, to: { x, y: 1.5, z: 0.25 }, radius: 0.0625 };
}

describe("requireClearEquineHeadClearance", (): void => {
  // Binary-exact radii and offsets make the touching case exact.
  test("admits bars apart or exactly touching", (): void => {
    assert.equal(requireClearEquineHeadClearance("horse", HEAD, forearm(0.25), { x: 0, y: 0, z: 1 }), undefined);
    assert.equal(requireClearEquineHeadClearance("horse", HEAD, forearm(0.1875), { x: 0, y: 0, z: 1 }), undefined);
  });

  test("refuses an overlap on the target axis by its depth", (): void => {
    const error = requireClearEquineHeadClearance("horse", HEAD, forearm(0.125), { x: 0, y: 0, z: 1 });
    assert.ok(error !== undefined);
    assert.equal(error.domain, "archetype");
    assert.equal(error.axis, "target");
    assert.equal(error.archetype, "horse");
    assert.match(error.reason, /^the head reaches the target only through the leftForeRadius, by 0\.0625 m/);
  });
});
