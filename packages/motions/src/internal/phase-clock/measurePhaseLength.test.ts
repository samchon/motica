import type { IAutoMovieMotionError, IAutoMovieMotionHumanActionContext } from "@automovie/interface";
import assert from "node:assert/strict";
import { beforeAll, test } from "vitest";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { measurePhaseLength } from "./measurePhaseLength";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

let plain: IAutoMovieMotionHumanActionContext;
let slowed: IAutoMovieMotionHumanActionContext;
beforeAll(async (): Promise<void> => {
  plain = motionActionContext(await humanFixtureBody("m-average"), {});
  slowed = { ...plain, tempo: 1.5 };
});

function refuses(axis: string): (error: IAutoMovieMotionError) => boolean {
  return (error: IAutoMovieMotionError): boolean =>
    error.kind === "parameter" && error.axis === axis;
}

test("takes given seconds as they are, reading no variation", () => {
  assert.deepEqual(requireMotionValue(measurePhaseLength(plain, "a", 0.75)), { duration: 0.75, uses: [] });
  assert.deepEqual(requireMotionValue(measurePhaseLength(plain, "a", 0)), { duration: 0, uses: [] });
});

test("scales action-tempo seconds by the action's time scale", () => {
  const length = { type: "action-tempo", seconds: 2 } as const;
  assert.deepEqual(requireMotionValue(measurePhaseLength(slowed, "a", length)), { duration: 3, uses: [] });
  assert.deepEqual(requireMotionValue(measurePhaseLength({ ...plain, tempo: undefined }, "a", length)), { duration: 2, uses: [] });
});

test("refuses negative seconds on the length's axis", () => {
  assert.ok(refuses("phases[0].length")(readMotionFinding(measurePhaseLength(plain, "phases[0].length", -0.1))));
  assert.ok(refuses("b")(readMotionFinding(measurePhaseLength(slowed, "b", { type: "action-tempo", seconds: -1 }))));
});
