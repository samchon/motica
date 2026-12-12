import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionError, IAutoMovieMotionHumanBody } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { createHumanMotionAbort } from "../human-refusal-diagnostics/humanMotionAbort";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import type { ITrajectoryHumanElbowPathTrajectory } from "./ITrajectoryHumanElbowPathTrajectory";
import { trajectoryHumanElbowPathLaid } from "./trajectoryHumanElbowPathLaid";

/** A trajectory of integer knots, each one more than the one before, that fails where asked. */
function counted(
  body: IAutoMovieMotionHumanBody,
  fail: (index: number) => Error | IAutoMovieMotionError | undefined,
): ITrajectoryHumanElbowPathTrajectory<number> {
  return {
    body,
    times: [0, 0.5, 1, 1.5],
    instants: [0, 1.5],
    posture: () => {
      throw new Error("the fitted path reads no posture");
    },
    first: (): number => {
      const error: ReturnType<typeof fail> = fail(0);
      if (error !== undefined) throw error;
      return 10;
    },
    next: (index: number, before: number): number => {
      const error: ReturnType<typeof fail> = fail(index);
      if (error !== undefined) throw error;
      return before + 1;
    },
    arm: () => {
      throw new Error("the fitted path reads no arm");
    },
    seed: () => undefined,
    planned: () => {
      throw new Error("the fitted path plans no arm");
    },
  };
}

describe("trajectoryHumanElbowPathLaid", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");

  test("fits each knot continuing the one before", () => {
    assert.deepEqual(requireMotionValue(trajectoryHumanElbowPathLaid(counted(body, () => undefined))), [10, 11, 12, 13]);
  });

  test("rethrows a fit's refusal for any cause but a vanished arc", () => {
    const other: Error = new Error("no reach");
    assert.throws(
      () => trajectoryHumanElbowPathLaid(counted(body, (i: number) => (i === 2 ? other : undefined))),
      (error: unknown): boolean => error === other,
    );
  });

  for (const failed of [0, 2])
    test(`retains the prefix before a refusal at knot ${failed}`, () => {
      const refusal: IAutoMovieMotionError = createHumanMotionAbort({
        kind: "reach",
        axis: failed === 0 ? "rotation" : "point",
        value: "leftArm",
        reason: "the elbow cannot follow the requested trajectory",
        fix: "move the hand toward its shoulder",
      });
      const result: ReturnType<typeof trajectoryHumanElbowPathLaid<number>> =
        trajectoryHumanElbowPathLaid(counted(body, (i: number) => i === failed ? refusal : undefined));
      assert.equal(result.success, false);
      assert.deepEqual(result.value, failed === 0 ? [] : [10, 11]);
      assert.equal(result.errors.length, 1);
      assert.equal(result.errors[0]!.axis, refusal.axis);
      assert.equal(result.errors[0]!.reason, refusal.reason);
      assert.equal(result.errors[0]!.fix, refusal.fix);
    });
});
