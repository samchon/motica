import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanColliders, IAutoMovieVector3 } from "@automovie/interface";

import { pointLinkTip } from "./pointLinkTip";

describe("pointLinkTip", () => {
  test("casts inward along the rest direction from one metre outside and returns the hit", () => {
    const calls: [IAutoMovieVector3, IAutoMovieVector3, number][] = [];
    const point: IAutoMovieVector3 = { x: 0, y: 0.08, z: 0 };
    const tip: ReturnType<typeof pointLinkTip> = pointLinkTip(
      (from, direction, reach) => {
        calls.push([from, direction, reach]);
        return { point } as IAutoMovieMotionHumanColliders.IHit;
      },
      "head",
      { x: 0, y: 0.2, z: 0 },
    );
    assert.equal(tip.success, true);
    assert.equal(tip.value, point);
    assert.deepEqual(calls, [[{ x: 0, y: 1, z: 0 }, { x: -0, y: -1, z: -0 }, 1]]);
  });

  test("reports the link whose colliders the ray never meets", () => {
    const tip: ReturnType<typeof pointLinkTip> =
      pointLinkTip(() => undefined, "leftToes", { x: 0, y: 0, z: 0.05 });
    assert.equal(tip.success, false);
    assert.equal(tip.value, null);
    assert.equal(tip.errors[0]!.value, "leftToes");
    assert.match(tip.errors[0]!.reason, /The leftToes has no colliders to end at/);
  });
});
