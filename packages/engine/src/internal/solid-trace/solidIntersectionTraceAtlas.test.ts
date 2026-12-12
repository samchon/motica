import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieSolidAtlas, IAutoMovieSolidSurface } from "@automovie/interface";

import { solidIntersectionTraceAtlas } from "./solidIntersectionTraceAtlas";

const surface: IAutoMovieSolidSurface = { name: "trunk", orientation: 1, jet: () => assert.fail("never evaluated") };

describe("solidIntersectionTraceAtlas", () => {
  test("keeps an atlas and wraps a surface as a one-face atlas keeping everything", () => {
    const atlas: IAutoMovieSolidAtlas = {
      name: "a",
      faces: [surface],
      kept: () => ({ success: true, value: false }),
      across: () => ({ success: true, value: null }),
    };
    assert.equal(solidIntersectionTraceAtlas({ type: "atlas", atlas }), atlas);
    assert.equal(solidIntersectionTraceAtlas(atlas), atlas);
    for (const host of [surface, { type: "surface" as const, surface }]) {
      const wrapped: IAutoMovieSolidAtlas = solidIntersectionTraceAtlas(host);
      assert.equal(wrapped.name, "trunk");
      assert.deepEqual(wrapped.faces, [surface]);
      assert.deepEqual(wrapped.kept(0, 0, 0), { success: true, value: true });
      assert.deepEqual(wrapped.across(0, 0, 0), { success: true, value: null });
    }
  });
});
