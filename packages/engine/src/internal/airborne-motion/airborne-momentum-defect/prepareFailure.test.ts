import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieTrajectoryIntegrationError } from "@automovie/interface";
import { prepareFailure } from "./prepareFailure";

const IDENTITY = { x: 0, y: 0, z: 0, w: 1 };

function finding(
  time: number,
  step: number,
  rejection?: IAutoMovieTrajectoryIntegrationError.IRejection,
): IAutoMovieTrajectoryIntegrationError {
  return {
    domain: "trajectory-integration",
    kind: "step-resolution",
    severity: "error",
    path: "$input.h",
    value: step,
    expected: "A representable interval",
    reason: "The step shrank below the interval resolution",
    fix: "Adjust the rate on this interval",
    time,
    step,
    attempts: 1,
    ...(rejection === undefined ? {} : { rejection }),
  };
}

describe("prepareFailure", (): void => {
  test("attaches start, trial-end, and probe physical snapshots to the original finding data", (): void => {
    const enrich = prepareFailure(
      (t: number) => ({
        inertia: { moments: { x: 1 + t, y: 2, z: 3 }, rotation: IDENTITY },
        relative: { x: 0, y: t, z: 0 },
      }),
      { x: 0, y: 10, z: 0 },
      { relative: 0.1, absolute: 0.5 },
    );

    const original = finding(1, 0.25, {
      step: 0.5,
      rms: 2,
      physical: 3,
      kind: "physical",
      start: { q: IDENTITY, w: { x: 1, y: 0, z: 0 } },
      end: { q: IDENTITY, w: { x: 0, y: 2, z: 0 } },
      probe: { time: 1.25, q: IDENTITY, w: { x: 0, y: 0, z: 3 }, error: 3 },
    });

    const enriched = enrich(original);
    assert.equal(enriched.rejection, original.rejection);
    assert.equal(original.airborne, undefined);
    const context = enriched.airborne;
    assert.ok(context !== undefined);
    assert.deepEqual(context.targetMomentum, { x: 0, y: 10, z: 0 });
    assert.deepEqual(context.momentumBudget, { relative: 0.1, absolute: 0.5 });
    assert.equal(context.trialEndTime, 1.5);
    assert.equal(context.failedProbeTime, 1.25);
    assert.deepEqual(context.startPrincipalMoments, { x: 2, y: 2, z: 3 });
    assert.deepEqual(context.endPrincipalMoments, { x: 2.5, y: 2, z: 3 });
    assert.deepEqual(context.principalMoments, { x: 2.25, y: 2, z: 3 });
    assert.deepEqual(context.relativeMomentum, { x: 0, y: 1.25, z: 0 });
    assert.ok(enriched.reason.includes("; airborne {"));
  });

  test("records secondary history errors cleanly without losing the original trajectory failure", (): void => {
    const enrich = prepareFailure(
      () => {
        throw new Error("corrupted instant");
      },
      { x: 0, y: 5, z: 0 },
      undefined,
    );
    const original = finding(2, 0.1);
    const enriched = enrich(original);
    assert.equal(enriched.time, original.time);
    assert.equal(enriched.step, original.step);
    const context = enriched.airborne;
    assert.ok(context !== undefined);
    assert.equal(context.momentumBudget, null);
    assert.equal(context.startHistoryError, "corrupted instant");
    assert.equal(context.trialEndTime, null);
  });
});
