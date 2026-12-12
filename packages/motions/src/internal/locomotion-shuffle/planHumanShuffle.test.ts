import type { IAutoMovieMotionHumanPhases } from "@automovie/interface";
import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";

import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import type { IHumanShuffle } from "./IHumanShuffle";
import { planHumanShuffle } from "./planHumanShuffle";

describe("planHumanShuffle", () => {
  test("selects the nearer lateral foot first, horizontalizes travel, and computes step span from follow end", async () => {
    const body = await humanFixtureBody("m-average");
    const ctx = motionActionContext(body, {});
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "lead" | "lift" | "land" | "followEnd" | "followStart"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(ctx, {
      phases: [
        { name: "lead", length: 0.12, fixed: true, event: false },
        { name: "lift", length: 0.3, fixed: true },
        { name: "land", length: 0.3, fixed: true },
        { name: "followEnd", length: 0.48, fixed: true },
      ],
      names: { land: "followStart" },
    }));

    const planned: IHumanShuffle = requireMotionValue(planHumanShuffle(
      ctx,
      {
        phases,
        start: "lift",
        end: "land",
        travel: { x: 0.25, y: 0.99, z: 0 },
        count: 1,
        follow: { type: "drag", start: "followStart", end: "followEnd" },
      },
      0.03,
    ));

    const refused: ReturnType<typeof planHumanShuffle> = planHumanShuffle(
      { ...ctx, offset: 7 },
      { phases, start: "lift", end: "land", count: -1, travel: { x: 1, y: 0, z: 0 } },
      0.03,
    );
    assert.ok(!refused.success);
    assert.equal(refused.value, null);
    assert.equal(refused.errors[0]!.location?.filmTime, 7);
    assert.equal(refused.errors[0]!.path, "count");
    assert.equal(planned.first, "left");
    assert.equal(planned.drag, true);
    assert.equal(planned.travel.y, 0);
    assert.ok(nclose(planned.travel.x, 0.25, 1e-12));
    assert.ok(nclose(planned.span, 0.6 * 1.2 - 0.1 * 1.2, 1e-12));
  });
});
