import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanBody } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { prepareHumanVariationProfile } from "./prepareHumanVariationProfile";

describe("prepareHumanVariationProfile", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");

  test("couples comfortable speed to measured step and cadence and scales body proportions by stature", () => {
    const profiled = requireMotionValue(prepareHumanVariationProfile(body, { kind: "elderly" }));
    const stepUse = profiled.uses.find(({ key }) => key === "variation.profile.step")!;
    const cadenceUse = profiled.uses.find(({ key }) => key === "variation.profile.cadence")!;
    assert.ok(Math.abs(profiled.speed - (stepUse.value * cadenceUse.value) / 60) < 1e-12);
    assert.equal(profiled.stoop, profiled.gait.lean);
    assert.ok(Math.abs(profiled.proportions.leg - body.measure.hipHeight / body.measure.stature) < 1e-12);
    assert.ok(
      Math.abs(
        profiled.proportions.shoulders - (2 * body.measure.shoulderHalfWidth) / body.measure.stature,
      ) < 1e-12,
    );
    assert.equal(profiled.gait.limp, undefined);
  });

  test("attaches prosthetic asymmetry as a limp on the specified or default right side", () => {
    const rightDefault = requireMotionValue(prepareHumanVariationProfile(body, {
      kind: "prosthetic",
      level: "belowKnee",
    }));
    const leftSide = requireMotionValue(prepareHumanVariationProfile(body, {
      kind: "prosthetic",
      level: "aboveKnee",
      side: "left",
    }));
    assert.equal(rightDefault.gait.limp?.side, "right");
    assert.ok((rightDefault.gait.limp?.share ?? 0) > 0);
    assert.equal(leftSide.gait.limp?.side, "left");
    assert.ok((leftSide.gait.limp?.share ?? 0) > 0);
  });
});
