import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionError, IAutoMovieMotionWarp } from "@automovie/interface";

import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { admitHumanWarpMask } from "./admitHumanWarpMask";

describe("admitHumanWarpMask", () => {
  test("passes undefined and boundary [0, 1] weights with rotationRate >= 1, and refuses out-of-range weights or sub-unit rotationRate", () => {
    assert.equal(requireMotionValue(admitHumanWarpMask(undefined)), undefined);

    const valid: IAutoMovieMotionWarp.IMask = {
      translation: { x: 0, y: 0.5, z: 1 },
      rotation: 1,
      rotationRate: 1,
    };
    assert.equal(requireMotionValue(admitHumanWarpMask(valid)), valid);

    for (const mask of [
      { translation: { x: 0.5, y: -0.01, z: 0.5 } },
      { rotation: 1.05 },
    ]) {
      const finding: IAutoMovieMotionError = readMotionFinding(admitHumanWarpMask(mask));
      assert.equal(finding.kind, "parameter");
      assert.equal(finding.axis, "mask");
    }
    const rate: IAutoMovieMotionError = readMotionFinding(admitHumanWarpMask({ rotation: 0.8, rotationRate: 0.99 }));
    assert.equal(rate.kind, "parameter");
    assert.equal(rate.axis, "mask.rotationRate");
    assert.equal(rate.value, 0.99);
  });
});
