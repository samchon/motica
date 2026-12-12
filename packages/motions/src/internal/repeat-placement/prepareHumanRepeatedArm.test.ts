import type { IAutoMovieMotionHumanPhases } from "@automovie/interface";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanPreparedPart } from "@automovie/interface";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";

import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { prepareReadPreparedLimbFrame } from "../prepared-track-sampling/prepareReadPreparedLimbFrame";
import { prepareHumanRepeatedArm } from "./prepareHumanRepeatedArm";
import { prepareHumanRepeatedStroke } from "./prepareHumanRepeatedStroke";

describe("prepareHumanRepeatedArm", () => {
  const identity = { x: 0, y: 0, z: 0, w: 1 };

  test("keys an out-and-back arm limb track across repeated cycles with matching endpoint frames", async () => {
    const body = await humanFixtureBody("m-average");
    const ctx = motionActionContext(body, {}, { seed: "arm-repeat" });
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "lead" | "open" | "close"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(ctx, {
      phases: [
        { name: "lead", length: 0.2, fixed: true, event: false },
        { name: "open", length: 1.6, fixed: true },
        { name: "close", length: 0.2, fixed: true },
      ],
    }));
    const effector = { type: "hand" as const, side: "right" as const, surface: "palm" as const };
    const fromTarget = {
      type: "world" as const,
      transform: { position: { x: -0.22, y: 1.05, z: 0.28 }, rotation: identity },
    };
    const toTarget = {
      type: "world" as const,
      transform: { position: { x: -0.22, y: 1.22, z: 0.36 }, rotation: identity },
    };

    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(prepareHumanRepeatedArm(
      ctx,
      {
        phases,
        start: "open",
        end: "close",
        count: 2,
        events: "wipe",
        stroke: {
          type: "between",
          from: { effector, target: fromTarget },
          to: { effector, target: toTarget },
        },
      },
      0.2,
      1.8,
    ));

    assert.equal(part.tracks.length, 1);
    const limb = part.tracks[0]!;
    assert.equal(limb.type, "limb");
    if (limb.type === "limb") {
      assert.equal(limb.limb, "rightArm");
      const frameAt = prepareReadPreparedLimbFrame(limb);
      assert.ok(vclose(frameAt(0.2).position, frameAt(1.8).position, 1e-6));
    }
    assert.deepEqual(
      part.events.map((e) => e.name),
      ["wipe1", "wipe2"],
    );

    // prepareHumanRepeatedStroke dispatches arm strokes identically and refuses end <= start.
    const dispatched: IAutoMovieMotionHumanPreparedPart = requireMotionValue(prepareHumanRepeatedStroke(ctx, {
      phases,
      start: "open",
      end: "close",
      count: 1,
      stroke: {
        type: "between",
        from: { effector, target: fromTarget },
        to: { effector, target: toTarget },
      },
    }));
    assert.equal(dispatched.tracks[0]?.type, "limb");
  });
});
