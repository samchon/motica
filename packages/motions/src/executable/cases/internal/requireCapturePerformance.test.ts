import assert from "node:assert/strict";
import { test } from "vitest";

import { AutoMovieMotionHumanChain } from "../../../chain/AutoMovieMotionHumanChain";
import { humanFixtureBody } from "../../../internal/test/motions/humanFixtureBody";
import { requireCapturePerformance } from "./requireCapturePerformance";
import { createHumanMotionAbort } from "../../../internal/human-refusal-diagnostics/humanMotionAbort";

test("reports every refused action before capture can read a partial display", async () => {
  const body = await humanFixtureBody("m-average");
  function refusing(subject: string, axis: string, reason: string): AutoMovieMotionHumanChain {
    return AutoMovieMotionHumanChain.subject(subject).play({
      name: "lifted",
      params: {},
      template(): never {
        throw createHumanMotionAbort({
          kind: "reach",
          axis,
          value: 0.9,
          reason,
          fix: "stage the target nearer the performer",
        });
      },
    });
  }
  const first = refusing("actor", "target", "the addressed site is beyond the arm");
  const second = refusing("receiver", "site", "the prop has no handle at the requested site");
  assert.throws(() => requireCapturePerformance({
    seed: "capture refusal",
    performers: ["actor", "receiver"].map((subject) => ({
      subject,
      body,
      at: { x: 0, y: 0, z: 0 },
      yaw: 0,
      proficiency: { type: "level", level: "trained" } as const,
    })),
    composition: { type: "parallel", parts: [first.node, second.node] },
  }), (error: unknown): boolean => {
    assert.ok(error instanceof AggregateError);
    assert.deepEqual(error.errors.map(({ axis, location }) => [axis, location.subject]), [
      ["target", "actor"],
      ["site", "receiver"],
    ]);
    assert.match(error.message, /the addressed site is beyond the arm/);
    assert.match(error.message, /the prop has no handle at the requested site/);
    return true;
  });
});
