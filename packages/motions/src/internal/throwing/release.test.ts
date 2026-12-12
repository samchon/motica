import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanRelease,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { release } from "./release";

describe("throwing release", (): void => {
  test("refuses the requested empty left hand", async (): Promise<void> => {
    await empty({ hand: "left" }, "left");
  });

  test("refuses the default empty right hand", async (): Promise<void> => {
    await empty({}, "right");
  });

  async function empty(
    params: IAutoMovieMotionHumanRelease.IParams,
    expected: AutoMovieHumanSide,
  ): Promise<void> {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanRelease.IParams> =
      motionActionContext(body, params, { offset: 2 });
    const result: ReturnType<typeof release> = release(context);
    assert.equal(result.success, false);
    assert.equal(result.value, null);
    assert.equal(result.errors.length, 1);
    assert.equal(result.errors[0]?.kind, "affordance");
    assert.equal(result.errors[0]?.axis, "hand");
    assert.equal(result.errors[0]?.value, expected);
    assert.equal(result.errors[0]?.location?.filmTime, context.offset);
  }
});
