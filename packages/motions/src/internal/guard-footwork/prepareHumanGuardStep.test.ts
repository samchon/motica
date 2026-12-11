import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanGuard,
  IAutoMovieMotionHumanStep,
} from "@automovie/interface";

import { readHumanGuardStance } from "../guard-pose/readHumanGuardStance";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { prepareHumanGuardStep } from "./prepareHumanGuardStep";
import { requireMotionValue } from "../test/motions/requireMotionValue";

/**
 * A guarded step opens the stance by its length before the other foot
 * follows, and the open stance spans at most the legs' longest step.
 *
 * Scenarios, from the square standing entry of an m-average body:
 *
 * 1. A 0.3 m side step, wider than the square stance, is admitted.
 * 2. A step 1 cm past the legs' longest step (the trailing hip extended 28
 *    degrees and the leading one flexed 20, in hip heights) less the stance
 *    is refused on `length`, naming that difference as its greatest length.
 * 3. From one planted foot, the other lifted, a step with no length covers
 *    its share of the performer's own fighting stance, read through
 *    `guard.stance.length`, since a lone foot stands no length.
 *
 * @evidence contracts/development/testing.md#behavioral-verification Plans the steps through the guard step's owner on a real body's standing entry.
 * @evidence contracts/development/testing.md#independent-expectations Computes the longest step from Perry and Burnfield's hip angles and the body's hip height.
 */
describe("prepareHumanGuardStep", () => {
  test("admits a side step past the stance's width and refuses one that opens the stance past the legs' longest step", async () => {
    const body = await humanFixtureBody("m-average");
    function step(length: number): ReturnType<typeof prepareHumanGuardStep> {
      return prepareHumanGuardStep(
        motionActionContext<IAutoMovieMotionHumanStep.IParams>(body, {
          direction: "right",
          length,
        }),
      );
    }
    const stance: IAutoMovieMotionHumanGuard.IStance = readHumanGuardStance(
      motionActionContext(body, {}),
    );
    const degrees = (angle: number): number => Math.sin((angle * Math.PI) / 180);
    const longest: number =
      (degrees(28) + degrees(20)) * body.measure.hipHeight - stance.length;
    assert.ok(stance.length < 0.3 && longest > 0.3, "the dodge is wider than the square stance and within the legs' longest step");
    assert.equal(requireMotionValue(step(0.3)).parts.length, 3, "the 0.3 m side step plans its step, its guard and its defaults");
    const declined: ReturnType<typeof prepareHumanGuardStep> = step(longest + 0.01);
    assert.ok(!declined.success);
    assert.equal(declined.value, null);
    const [error]: typeof declined.errors = declined.errors;
    assert.ok(error !== undefined &&
        error.axis === "length" &&
        error.feasible?.kind === "range" &&
        error.feasible.maximum !== null &&
        Math.abs(error.feasible.maximum - longest) < 1e-12,
      "a step past the longest step less the stance is refused on its length",
    );
  });

  test("re-forms the performer's own stance for a default step from one foot", async () => {
    const body = await humanFixtureBody("m-average");
    const standing = motionActionContext<IAutoMovieMotionHumanStep.IParams>(body, {
      direction: "forward",
    });
    const lifted: typeof standing = {
      ...standing,
      entry: {
        ...standing.entry,
        feet: {
          ...standing.entry.feet,
          right: { ...standing.entry.feet.right, planted: false },
        },
        supports: standing.entry.supports.filter(
          (support) => support.part !== "rightFoot",
        ),
      },
    };
    assert.equal(readHumanGuardStance(lifted).length, 0, "a lone foot stands no length");
    const planned: NonNullable<ReturnType<typeof prepareHumanGuardStep>["value"]> = requireMotionValue(prepareHumanGuardStep(lifted));
    const read = planned.parts
      .flatMap((part) => part.variations)
      .find((use) => use.key === "guard.stance.length");
    assert.ok(read !== undefined && read.value > 0, "the step covers its share of the performer's own stance length");
  });
});
