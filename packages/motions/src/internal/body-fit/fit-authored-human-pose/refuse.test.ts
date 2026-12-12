import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieMotionHumanBodyFitTypes, IAutoMovieMotionHumanPose } from "@automovie/interface";

import { readMotionFinding } from "../../test/motions/readMotionFinding";
import { FIT_CENTRE_PER_DEGREE } from "./FIT_CENTRE_PER_DEGREE";
import { FIT_CONTACT } from "./FIT_CONTACT";
import { refuse } from "./refuse";

const result = (contacts: number[], angles: number[], centre: number) =>
  ({ residuals: contacts.map((point) => ({ point })), angles, centre }) as unknown as IAutoMovieMotionHumanBodyFitTypes.IResult;
const props = {
  centre: { behind: { key: "behind" } },
  angles: [{ degrees: { key: "a0" } }, { degrees: { key: "a1" } }],
} as unknown as IAutoMovieMotionHumanPose.IFit;
const refusal = (
  fit: IAutoMovieMotionHumanPose.IFit,
  r: IAutoMovieMotionHumanBodyFitTypes.IResult,
): ReturnType<typeof readMotionFinding> => readMotionFinding(refuse(fit, r, 0));

test("blames the worst missed hold first, as reach", () => {
  const blamed = refusal(props, result([0, FIT_CONTACT * 2, FIT_CONTACT * 1.5], [9], 99));
  assert.equal(blamed?.kind, "reach");
  assert.equal(blamed?.axis, "holds[1]");
});

test("blames the centre when its miss outweighs the worst angle's", () => {
  const blamed = refusal(props, result([0], [1, -2], 2 * FIT_CENTRE_PER_DEGREE + 1));
  assert.equal(blamed?.axis, "centre.behind");
  assert.equal(blamed?.value, "behind");
});

test("blames the worst angle otherwise", () => {
  const blamed = refusal(props, result([0], [1, -2], 0));
  assert.equal(blamed?.axis, "angles[1].degrees");
  assert.equal(blamed?.value, "a1");
  assert.equal(refusal({} as IAutoMovieMotionHumanPose.IFit, result([0], [3], 1e9))?.axis, "angles[0].degrees");
});
