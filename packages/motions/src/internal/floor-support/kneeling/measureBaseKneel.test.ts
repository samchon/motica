import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanBody,
} from "@automovie/interface";

import { requireMotionValue } from "../../test/motions/requireMotionValue";
import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { motionActionContext } from "../../test/motions/motionActionContext";
import { WALK_ROOT_REFERENCE_HIP } from "../../locomotion/WALK_ROOT_REFERENCE_HIP";
import { measureBaseKneel } from "./measureBaseKneel";

describe("measureBaseKneel", () => {
  const close = (
    actual: IAutoMovieMotionHumanBase.IKneelMeasure,
    expected: IAutoMovieMotionHumanBase.IKneelMeasure,
  ): void => {
    assert.ok(Math.abs(actual.descent - expected.descent) <= 1e-12, `${actual.descent}`);
    assert.ok(Math.abs(actual.contact - expected.contact) <= 1e-12, `${actual.contact}`);
    assert.equal(actual.second, expected.second);
  };

  test("lands one knee at the end of the step and lowering, both after the second knee's phase", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(body, {});
    // Seconds scale by the root of the hip over the walk's reference hip.
    const scale: number = Math.sqrt(body.measure.hipHeight / WALK_ROOT_REFERENCE_HIP);
    // step 0.7 s + lower 1.0 s, and the second knee's 0.9 s after it.
    close(requireMotionValue(measureBaseKneel(context, { knees: "one" })), {
      descent: 1.7 * scale,
      contact: 1,
      second: 1,
    });
    close(requireMotionValue(measureBaseKneel(context, { knees: "both" })), {
      descent: 2.6 * scale,
      contact: 1.7 / 2.6,
      second: 1,
    });
  });

  test("scales the seconds by the body's hip height and the action's time scale", async () => {
    const average: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const small: IAutoMovieMotionHumanBody = await humanFixtureBody("f-small");
    const of = (body: IAutoMovieMotionHumanBody, tempo?: number): number =>
      requireMotionValue(measureBaseKneel(
        tempo === undefined
          ? motionActionContext(body, {})
          : { ...motionActionContext(body, {}), tempo },
        { knees: "one" },
      )).descent;
    const ratio: number = Math.sqrt(average.measure.hipHeight / small.measure.hipHeight);
    assert.ok(Math.abs(of(average) / of(small) - ratio) <= 1e-12);
    assert.ok(Math.abs(of(average, 1.5) - 1.5 * of(average)) <= 1e-12);
  });
});
