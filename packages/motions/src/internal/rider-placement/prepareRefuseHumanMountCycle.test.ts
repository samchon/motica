import assert from "node:assert/strict";
import { describe, it } from "vitest";
import type { IAutoMovieMotionHumanPerformanceState } from "@automovie/interface";

import { prepareRefuseHumanMountCycle } from "./prepareRefuseHumanMountCycle";

type Visit = IAutoMovieMotionHumanPerformanceState.IMountVisit;
const visit = (subject: string, time: number): Visit => ({ subject, time }) as Visit;

describe("prepareRefuseHumanMountCycle", () => {
  const refuse = prepareRefuseHumanMountCycle("horse");

  it("refuses a chain that reads the same prop again at the same second", () => {
    const result = refuse(2, [visit("cart", 2), visit("horse", 2)]);
    assert.equal(result.success, false);
    if (result.success) return;
    assert.equal(result.value, null);
    assert.equal(result.errors[0]?.axis, "props.horse.mounted");
    assert.equal(result.errors[0]?.location?.filmTime, 2);
  });

  it("admits the same prop at another second and other props at that second", () => {
    assert.equal(refuse(2, [visit("horse", 1.5), visit("cart", 2)]).success, true);
    assert.equal(refuse(2, []).success, true);
  });
});
