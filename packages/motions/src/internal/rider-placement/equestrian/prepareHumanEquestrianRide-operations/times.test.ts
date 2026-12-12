import assert from "node:assert/strict";
import { describe, it } from "vitest";
import type { IAutoMovieScheduleCue } from "@automovie/interface";

import { humanFixtureBody } from "../../../test/motions/humanFixtureBody";
import { motionActionContext } from "../../../test/motions/motionActionContext";
import type { Context } from "./Context";
import { times } from "./times";

describe("times", async () => {
  const body = await humanFixtureBody("m-average");
  const context = (offset: number, cues: readonly number[]): Context => ({
    ...motionActionContext(body, { on: "horse", duration: 4 }, { offset }),
    cue: () => ({
      success: true,
      value: cues.map((time: number): IAutoMovieScheduleCue => ({ name: "hoof", time })),
    }),
  });
  it("returns distinct local seconds in increasing order", () => {
    const result: ReturnType<typeof times> = times(context(10, [13, 11, 13, 12, 11]), "hoof");
    assert(result.success);
    assert.deepEqual(result.value, [1, 2, 3]);
  });

  it("returns no instant for an empty track", () => {
    const result: ReturnType<typeof times> = times(context(0, []), "hoof");
    assert(result.success);
    assert.deepEqual(result.value, []);
  });
});
