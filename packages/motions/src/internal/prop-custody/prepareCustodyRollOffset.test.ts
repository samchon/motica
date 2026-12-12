import type {
  IAutoMovieAffordance,
  IAutoMovieArchetypeError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanProp,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { preparedMotion } from "../test/motions/preparedMotion";
import { standingPerformanceState } from "../test/motions/standingPerformanceState";
import { testAffordance } from "../test/motions/testAffordance";
import { prepareCustodyRollOffset } from "./prepareCustodyRollOffset";

test("a stopped support blocks a roll before finger fitting and retains its travel warning", async (): Promise<void> => {
  const limit: IAutoMovieArchetypeError = {
    domain: "archetype", archetype: "support", kind: "articulation", severity: "warning",
    axis: "slide", path: "support.slide", value: 0.03, feasible: null,
    expected: "travel within the rail", reason: "the rail reached its stop",
    fix: "shorten the slide",
  };
  const jam: IAutoMovieArchetypeError = { ...limit, severity: "error", reason: "the rail is blocked" };
  const slider: IAutoMovieAffordance = testAffordance("slide", "slider", { x: 0, y: 1, z: 0 });
  const rail: IAutoMovieMotionHumanProp = {
    subject: "support",
    frame: {
      position: { x: 0, y: 0, z: 1 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
    },
    points: {},
    affordances: [slider],
    tracks: [{ articulation: slider.id, start: 0, travel: (): number => 0.03 }],
    articulate: (): IAutoMovieMotionHumanProp.ArticulationResult => ({
      success: false,
      value: { affordances: [slider] },
      errors: [jam],
      warnings: [limit],
    }),
  };
  const { context }: standingPerformanceState.IResult = await standingPerformanceState([rail]);
  const rolling: IAutoMovieMotionHumanActionContext = {
    ...context,
    offset: 1,
    beneath: [preparedMotion.part({
      inputs: [
        { name: "rail", target: { type: "site", entity: rail.subject, site: slider.id }, delay: 0.25 },
      ],
    })],
  };
  const rim: IAutoMovieAffordance = testAffordance(
    "rim", "handle", { x: 0, y: 0, z: 0 }, undefined, { radius: 0.01 },
  );
  const rolled: ReturnType<typeof prepareCustodyRollOffset> = prepareCustodyRollOffset(
    rolling, { prop: "coin", side: "left", frame: rail.frame, affordances: [rim] }, rim, 0.75,
  );
  assert.ok(!rolled.success);
  assert.equal(rolled.value, null);
  assert.equal(rolled.errors.length, 1);
  assert.equal(rolled.errors[0]?.source, jam);
  assert.equal(rolled.errors[0]?.location?.filmTime, 1.5);
  assert.equal(rolled.warnings?.length, 1);
  assert.equal(rolled.warnings?.[0]?.source, limit);
  assert.equal(rolled.warnings?.[0]?.location?.filmTime, 1.5);
});
