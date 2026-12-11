import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { humanReachTrajectoryTracked } from "./humanReachTrajectoryTracked";

describe("humanReachTrajectoryTracked", (): void => {
  for (const reader of ["performer", "prop"] as const)
    test(`preserves a broken ${reader} reader while resolving a moving target`, async (): Promise<void> => {
      const entry: IAutoMovieMotionHumanActionContext = motionActionContext(
        await humanFixtureBody("m-average"), {},
      );
      const target: IAutoMovieMotionFrameTarget = { type: "root", entity: "lift" };
      assert.equal(humanReachTrajectoryTracked(entry, target), false);
      const damage: Error = new Error("the binding table is corrupt");
      function broken(): never {
        throw damage;
      }
      const context: IAutoMovieMotionHumanActionContext =
        reader === "performer" ? { ...entry, performer: broken } : { ...entry, prop: broken };
      assert.throws(
        (): boolean => humanReachTrajectoryTracked(context, target),
        (error: unknown): boolean => error === damage,
      );
    });

  /**
   * A patch centred on a person target rides that subject's moving body, so
   * it is read at every second, as a patch centred on the region's site is.
   */
  test("tracks a patch centred on a person target", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const target: IAutoMovieMotionFrameTarget = {
      type: "surfacePatch",
      of: {
        kind: "person",
        subject: "b",
        region: "abdomen",
        tangent: { up: 0.03, out: 0.04 },
      },
      placement: { type: "offset", up: 0, out: 0 },
    };
    assert.equal(
      humanReachTrajectoryTracked(
        motionActionContext(body, {}, { subject: "a" }),
        target,
      ),
      true,
    );
  });
});
