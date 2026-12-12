import type { IAutoMovieMotionHumanPhases } from "@automovie/interface";
import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";

import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import type { IAutoMovieMotionHumanPreparedPart } from "@automovie/interface";
import { prepareReadPreparedVector } from "../prepared-track-sampling/prepareReadPreparedVector";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { prepareHumanRepeatedJoints } from "./prepareHumanRepeatedJoints";

describe("prepareHumanRepeatedJoints", () => {
  test("creates additive joint tracks that return to zero at cycle boundaries and emits numbered decisive events", async () => {
    const body = await humanFixtureBody("m-average");
    const ctx = motionActionContext(body, {}, { seed: "joint-repeat" });
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "lead" | "open" | "close"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(ctx, {
      phases: [
        { name: "lead", length: 0.2, fixed: true, event: false },
        { name: "open", length: 1.6, fixed: true },
        { name: "close", length: 0.2, fixed: true },
      ],
    }));

    const swingPart: IAutoMovieMotionHumanPreparedPart = requireMotionValue(prepareHumanRepeatedJoints(
      ctx,
      {
        phases,
        start: "open",
        end: "close",
        count: 2,
        events: "nod",
        stroke: {
          type: "joint",
          angles: { neck: [24, 0, 0] },
        },
      },
      0.2,
      1.8,
    ));

    assert.equal(swingPart.tracks.length, 1);
    const track = swingPart.tracks[0]!;
    assert.equal(track.type, "joint");
    if (track.type === "joint") {
      assert.equal(track.bone, "neck");
      assert.equal(track.blend, "add");
      const readAngles = prepareReadPreparedVector(track.angles);
      assert.ok(nclose(readAngles(0.2).x, 0, 1e-9));
      assert.ok(nclose(readAngles(1.8).x, 0, 1e-9));
    }
    assert.deepEqual(
      swingPart.events.map((e) => e.name),
      ["nod1", "nod2"],
    );

    const orbitPart: IAutoMovieMotionHumanPreparedPart = requireMotionValue(prepareHumanRepeatedJoints(
      ctx,
      {
        phases,
        start: "open",
        end: "close",
        count: 1,
        stroke: {
          type: "joint",
          angles: { head: [20, 0, 0] },
          orbit: { neck: [0, 15, 0] },
        },
      },
      0.2,
      1.8,
    ));
    assert.equal(orbitPart.tracks.length, 2);
  });
});
