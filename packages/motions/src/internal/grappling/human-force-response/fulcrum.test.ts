import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieMotionHumanBody, IAutoMovieMotionHumanForceResponse } from "@automovie/interface";

import { fulcrum } from "./fulcrum";

import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { motionActionContext } from "../../test/motions/motionActionContext";
import { readMotionFinding } from "../../test/motions/readMotionFinding";
import { requireMotionValue } from "../../test/motions/requireMotionValue";

function read(body: IAutoMovieMotionHumanBody, params: IAutoMovieMotionHumanForceResponse.IParams): ReturnType<typeof fulcrum> {
  return fulcrum(motionActionContext(body, params));
}

test("turns the body over the named thrower's region, onto an optional landing region", async (): Promise<void> => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  assert.deepEqual(requireMotionValue(read(body, { partner: "b", fulcrum: "lowerBack" })), { by: "b", fulcrum: "lowerBack" });
  assert.deepEqual(requireMotionValue(read(body, { partner: "b", fulcrum: "hipRight", on: "upperBack" })), {
    by: "b",
    fulcrum: "hipRight",
    on: "upperBack",
  });
});

test("refuses a throw without both a thrower and a fulcrum", async (): Promise<void> => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  for (const params of [{ fulcrum: "hipRight" }, { partner: "b" }] as const) {
    const result: ReturnType<typeof fulcrum> = read(body, params);
    assert.equal(result.value, null);
    assert.partialDeepStrictEqual(readMotionFinding(result), {
      kind: "participant", axis: "fulcrum", value: "fulcrum" in params ? params.fulcrum : null,
    });
  }
});
