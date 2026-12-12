import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanBody, IAutoMovieMotionHumanPrepared } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { sceneResponseLook } from "./sceneResponseLook";
import { requireMotionValue } from "../test/motions/requireMotionValue";

describe("sceneResponseLook", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");

  test("prepares an overlay head-look plan with full-span inertialize cuts on stand, walk, and look", () => {
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(sceneResponseLook(
      motionActionContext(body, {
        target: { kind: "point", at: { x: 0.4, y: 1.55, z: 1.4 }, frame: "world" },
      }),
    ));
    assert.equal(plan.overlay, true);
    assert.ok(plan.end > 0.6);
    assert.deepEqual(plan.interrupts.stand?.[0]?.window, { start: 0, end: 1 });
    assert.equal(plan.interrupts.stand?.[0]?.kind, "inertialize");
    assert.deepEqual(plan.interrupts.walk?.[0]?.window, { start: 0, end: 1 });
    assert.deepEqual(plan.interrupts.look?.[0]?.window, { start: 0, end: 1 });
    assert.ok(plan.events.some(({ name }) => name === "gazeOn"));
    assert.ok(plan.events.some(({ name }) => name === "settled"));
  });
});
