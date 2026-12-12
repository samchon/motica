import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionError } from "@automovie/interface";

import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { admitSurfaceSwimWater } from "./admitSurfaceSwimWater";

describe("admitSurfaceSwimWater", (): void => {
  test("returns a declared plane, a zero or negative height included", (): void => {
    for (const water of [0, -2.5, 1.25]) assert.equal(requireMotionValue(admitSurfaceSwimWater(water)), water);
  });

  test("refuses an undeclared plane as a base fault on the water axis", (): void => {
    const refusal: IAutoMovieMotionError = readMotionFinding(admitSurfaceSwimWater(undefined));
    assert.equal(refusal.kind, "base");
    assert.equal(refusal.axis, "water");
  });
});
