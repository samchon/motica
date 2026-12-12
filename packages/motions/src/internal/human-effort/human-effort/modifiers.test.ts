import type { IAutoMovieMotionHumanEffort } from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { modifiers } from "./modifiers";
import { isHumanMotionAbort } from "../../human-refusal-diagnostics/humanMotionAbort";

test("a neutral or absent Effort leaves every law unchanged", () => {
  const neutral: IAutoMovieMotionHumanEffort.IModifiers = {
    tempo: 1,
    extent: 1,
    step: 1,
    swing: 1,
    elbow: 0,
    curvature: 0,
  };
  // Numeric equality: a neutral elbow is −0.15 · 0, a signed zero.
  for (const got of [
    modifiers(),
    modifiers({ weight: 0, time: 0, space: 0, flow: 0 }),
  ])
    for (const key of Object.keys(neutral) as (keyof typeof neutral)[])
      assert.ok(got[key] === neutral[key], key);
});

test("each factor moves only its own quantities, in EMOTE's direction", () => {
  // Time: sudden is shorter (0.7 of the duration), sustained longer (1.3).
  assert.deepEqual(modifiers({ time: 1 }), { ...modifiers(), tempo: 0.7 });
  assert.deepEqual(modifiers({ time: -1 }), { ...modifiers(), tempo: 1.3 });
  // Space: only indirect movement curves, by 0.15 of the path length.
  assert.deepEqual(modifiers({ space: -1 }), { ...modifiers(), curvature: 0.15 });
  assert.deepEqual(modifiers({ space: 1 }), modifiers());
  // Flow: bound holds in (shorter steps, less swing, elbows in); free releases.
  const bound: IAutoMovieMotionHumanEffort.IModifiers = modifiers({ flow: 1 });
  assert.deepEqual(bound, {
    tempo: 1,
    extent: 0.85,
    step: 0.85,
    swing: 0.6,
    elbow: -0.15,
    curvature: 0,
  });
  const free: IAutoMovieMotionHumanEffort.IModifiers = modifiers({ flow: -1 });
  assert.ok(free.extent > 1 && free.step > 1 && free.swing > 1 && free.elbow > 0);
  // Weight: strong reaches farther and swings more; light less.
  const strong: IAutoMovieMotionHumanEffort.IModifiers = modifiers({ weight: 1 });
  assert.ok(Math.abs(strong.extent - 1.1) < 1e-12);
  assert.ok(Math.abs(strong.swing - 1.2) < 1e-12);
  assert.equal(strong.step, 1);
  const light: IAutoMovieMotionHumanEffort.IModifiers = modifiers({ weight: -1 });
  assert.ok(light.extent < 1 && light.swing < 1);
});

test("refuses a factor outside [-1, 1] on its own axis", () => {
  for (const [name, effort] of [
    ["weight", { weight: 1.5 }],
    ["time", { time: -2 }],
    ["space", { space: 1.01 }],
    ["flow", { flow: -1.01 }],
  ] as const)
    assert.throws(
      () => modifiers(effort),
      (error: unknown): boolean => {
        assert.ok(isHumanMotionAbort(error));
        assert.equal(error.kind, "parameter");
        assert.equal(error.axis, `effort.${name}`);
        assert.equal(error.value, Object.values(effort)[0]);
        return true;
      },
    );
});
