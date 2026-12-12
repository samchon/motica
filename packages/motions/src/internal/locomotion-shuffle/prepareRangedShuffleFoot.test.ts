import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";

import { prepareReadPreparedLimbFrame } from "../prepared-track-sampling/prepareReadPreparedLimbFrame";
import { prepareHumanLegTrack } from "../prepared-tracks/prepareHumanLegTrack";
import { prepareHumanRootTrack } from "../prepared-tracks/prepareHumanRootTrack";
import { prepareRangedShuffleFoot } from "./prepareRangedShuffleFoot";
import { requireMotionValue } from "../test/motions/requireMotionValue";

describe("prepareRangedShuffleFoot", () => {
  test("returns the nominal track unchanged when no swing window alters the ankle and preserves planted endpoints", async () => {
    const body = await humanFixtureBody("m-average");
    const ctx = motionActionContext(body, {});
    const foot = ctx.entry.feet.left;
    const nominal = prepareHumanLegTrack(ctx, {
      side: "left",
      start: 0,
      end: 0.8,
      keys: [
        { type: "stop", time: 0, ankle: foot.ankle, rotation: foot.rotation },
        { type: "stop", time: 0.8, ankle: foot.ankle, rotation: foot.rotation },
      ],
    });
    const root = prepareHumanRootTrack({
      start: 0,
      end: 0.8,
      position: [
        { type: "stop", time: 0, value: ctx.entry.posture.root },
        { type: "stop", time: 0.8, value: ctx.entry.posture.root },
      ],
      rotation: [
        { type: "stop", time: 0, value: { x: 0, y: 0, z: 0, w: 1 } },
        { type: "stop", time: 0.8, value: { x: 0, y: 0, z: 0, w: 1 } },
      ],
    });

    assert.equal(requireMotionValue(prepareRangedShuffleFoot(ctx, "left", root, nominal, [])), nominal);

    const swungNominal = prepareHumanLegTrack(ctx, {
      side: "left",
      start: 0,
      end: 0.8,
      keys: [
        { type: "stop", time: 0, ankle: foot.ankle, rotation: foot.rotation },
        {
          type: "pass",
          time: 0.4,
          ankle: { x: foot.ankle.x, y: foot.ankle.y + 0.12, z: foot.ankle.z - 0.35 },
          rotation: foot.rotation,
        },
        { type: "stop", time: 0.8, ankle: foot.ankle, rotation: foot.rotation },
      ],
    });
    const ranged: NonNullable<ReturnType<typeof prepareRangedShuffleFoot>["value"]> = requireMotionValue(prepareRangedShuffleFoot(ctx, "left", root, swungNominal, [
      { start: 0.1, end: 0.7 },
    ]));
    const read = prepareReadPreparedLimbFrame(ranged);
    assert.ok(vclose(read(0).position, foot.ankle, 1e-9));
    assert.ok(vclose(read(0.8).position, foot.ankle, 1e-9));
  });
});
