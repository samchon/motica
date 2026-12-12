import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieMotionHumanActionContext, IAutoMovieMotionHumanWalkPace } from "@automovie/interface";

import type { IWalkPace } from "./IWalkPace";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { fitWalkPace } from "./fitWalkPace";
import { prepareWalkPace } from "./prepareWalkPace";

const PROPS: IAutoMovieMotionHumanWalkPace.IProps = {
  distance: 4,
  speed: 1.2,
  ratio: 0.4,
  period: (t: number): number => t,
};
const CONTEXT: Pick<IAutoMovieMotionHumanActionContext, "offset" | "subject"> = { subject: "walker", offset: 0 };

test("takes the fewest steps whose cruising step is within the longest", () => {
  const pace: IWalkPace = requireMotionValue(fitWalkPace(CONTEXT, PROPS, 0.8));
  assert.ok(pace.steps >= Math.ceil(4 / 0.8));
  assert.ok(pace.stride <= 0.8 * (1 + 1e-6));
  if (pace.steps > Math.ceil(4 / 0.8))
    assert.ok(prepareWalkPace({ ...PROPS, steps: pace.steps - 1, longest: 0.8 }).stride > 0.8 * (1 + 1e-6));
});

test("takes at least two steps for any way and one for none", () => {
  assert.equal(requireMotionValue(fitWalkPace(CONTEXT, { ...PROPS, distance: 0.1 }, 0.8)).steps, 2);
  assert.equal(requireMotionValue(fitWalkPace(CONTEXT, { ...PROPS, distance: 0 }, 0.8)).steps, 1);
});
