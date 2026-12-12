import type { IAutoMovieMotionHumanPhases } from "@automovie/interface";
import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";

import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { prepareHumanShuffle } from "./prepareHumanShuffle";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import type { IAutoMovieMotionHumanPreparedPart } from "@automovie/interface";

describe("prepareHumanShuffle", () => {
  test("builds root and leg tracks, ground plant windows, and numbered step events for consecutive shuffle steps", async () => {
    const body = await humanFixtureBody("m-average");
    const ctx = motionActionContext(body, {});
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "lead" | "land" | "trailEnd" | "lift"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(ctx, {
      phases: [
        { name: "lead", length: 0.32, fixed: true, event: false },
        { name: "land", length: 0.32, fixed: true },
        { name: "trailEnd", length: 0.96, fixed: true },
      ],
      names: { start: "lift" },
    }));

    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(prepareHumanShuffle(
      ctx,
      {
        phases,
        start: "lift",
        end: "land",
        travel: { x: 0.18, y: 0, z: 0 },
        count: 2,
        follow: { type: "step", start: "land", end: "trailEnd" },
      },
      0.03,
    ));

    assert.ok(part.tracks.some((t) => t.type === "root"));
    assert.ok(part.tracks.filter((t) => t.type === "limb").length >= 2);
    assert.deepEqual(
      part.events.map((e) => e.name),
      ["step1", "step2"],
    );
    assert.ok(nclose(part.events[0]!.time, 0.64, 1e-12));
    assert.ok(nclose(part.events[1]!.time, 1.28, 1e-12));
    assert.ok(part.contacts.some((c) => c.part === "leftFoot" && c.kind === "plant"));
    assert.ok(part.contacts.some((c) => c.part === "rightFoot" && c.kind === "plant"));
  });
});
