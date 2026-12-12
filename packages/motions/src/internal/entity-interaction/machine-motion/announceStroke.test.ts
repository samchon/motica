import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionProp } from "@automovie/interface";

import { fixtureEntities } from "../../test/motions/fixtureEntities";
import { holdEntityPlan } from "../../nonhuman-transport/holdEntityPlan";
import { refusePropMotion } from "../prop-motion/refusePropMotion";
import { announceStroke } from "./announceStroke";

describe("announceStroke", () => {
  test("cues departure at the plan start and arrival at its end, keeping its poses", () => {
    const pose = () => ({ root: fixtureEntities.ORIGIN, links: {}, travels: { leaf: 7 } });
    const source: Extract<IAutoMovieMotionProp.IArticulateResult<"frame" | "leaf">, { success: true }> = {
      success: true,
      value: {
        entity: fixtureEntities.door(),
        start: 2,
        end: 5.5,
        pose,
        rate: () => null,
        cycles: [],
        instants: [{ name: "kept", time: 3 }],
      },
    };
    const announced = announceStroke(source);
    assert.equal(announced.success, true);
    if (!announced.success) return;
    assert.deepEqual(announced.value.instants, [
      { name: "depart", time: 2 },
      { name: "arrive", time: 5.5 },
    ]);
    assert.equal(announced.value.pose, pose);
    assert.equal(announced.value.end, 5.5);
  });

  test("passes a refusal through unchanged", () => {
    const value = holdEntityPlan(fixtureEntities.door(), fixtureEntities.ORIGIN, 2);
    const refused = refusePropMotion("door", "stroke", value, "pose", {
      axis: "tracks",
      value: 110.01,
      feasible: null,
      reason: "past the stop",
      fix: "stop at the limit",
    });
    assert.equal(announceStroke(refused), refused);
  });
});
