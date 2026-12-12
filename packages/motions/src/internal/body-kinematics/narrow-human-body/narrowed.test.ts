import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieJointConstraint, IAutoMovieMotionHumanLimits } from "@automovie/interface";

import { narrowed } from "./narrowed";

const limits: IAutoMovieMotionHumanLimits.IJoint = {
  flexion: { minimum: -10, maximum: 90 },
  abduction: { minimum: -5, maximum: 20 },
  twist: { minimum: -30, maximum: 100 },
} as IAutoMovieMotionHumanLimits.IJoint;

test("intersects each range with the limits and keeps an immobile axis immobile", () => {
  const own = { flexion: { min: -20, max: 60 }, abduction: null, twist: { min: 0, max: 40 } } as unknown as IAutoMovieJointConstraint;
  const out = narrowed(own, limits);
  assert.deepEqual([out.flexion, out.abduction, out.twist], [{ min: -10, max: 60 }, null, { min: 0, max: 40 }]);
});

test("narrows a swing-twist joint's twist and caps the flexed abduction", () => {
  const own = {
    flexion: null, abduction: null, twist: null,
    swingTwist: { swing: 80, twist: { min: -90, max: 90 } },
    abductionFlexed: { flexion: 45, max: 40 },
  } as unknown as IAutoMovieJointConstraint;
  const out = narrowed(own, limits);
  assert.deepEqual(out.swingTwist, { swing: 80, twist: { min: -30, max: 90 } });
  assert.deepEqual(out.abductionFlexed, { flexion: 45, max: 20 });
});

test("caps the flexed external rotation by the twist limit", () => {
  const own = {
    flexion: { min: -30, max: 120 }, abduction: null, twist: { min: -45, max: 45 },
    twistFlexed: { flexion: 90, max: 58.9 },
  } as unknown as IAutoMovieJointConstraint;
  assert.deepEqual(narrowed(own, limits).twistFlexed, { flexion: 90, max: 58.9 });
  assert.deepEqual(
    narrowed(own, { ...limits, twist: { minimum: -30, maximum: 50 } } as IAutoMovieMotionHumanLimits.IJoint).twistFlexed,
    { flexion: 90, max: 50 },
  );
});
