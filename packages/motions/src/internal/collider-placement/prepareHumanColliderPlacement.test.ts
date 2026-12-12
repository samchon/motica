import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEnginePhysics } from "@automovie/engine";
import {
  prepareWardrobeFoot,
} from "../footwear/prepareWardrobeFoot";
import { prepareHumanColliderPlacement } from "./prepareHumanColliderPlacement";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { footwearEntryFixture } from "../test/motions/authoring/footwearEntryFixture";
import { requireMotionValue } from "../test/motions/requireMotionValue";

/**
 * Put the opposite hand on the real held pull while the foot goes into the
 * shoe. The forearm stays outside the moving shank and thigh at the opening,
 * the toe transition and the heel seat.
 *
 * @evidence contracts/development/testing.md#behavioral-verification Resolve the prepared insertion poses and check their native collider pairs.
 * @evidence contracts/development/testing.md#independent-expectations The body's signed shape-pair distances witness the room beside the working leg.
 */
describe("prepareHumanColliderPlacement", () => {
  test("keeps the pulling forearm outside the moving leg while the foot enters the shoe", async () => {
    const body = await humanFixtureBody("m-average");
    const { entry, shoe } = footwearEntryFixture(body);
    const prepared = requireMotionValue(prepareWardrobeFoot(
      { ...entry, params: { prop: shoe.subject } },
      "right",
      "left",
      false,
    ));
    const { opening, clear } = prepared.clock;
    const crossing = prepared.keys.filter(
      ({ time }) => opening <= time && time <= clear,
    );
    assert.ok(crossing.some(({ time }) => opening < time && time < clear));

    const place = prepareHumanColliderPlacement(body);
    for (const { time, pose } of crossing) {
      const parts = place(body.poseResolution.resolveMap(pose));
      const forearm = parts.find(({ bone }) => bone === "leftLowerArm");
      assert.ok(forearm?.shapes.length);
      for (const leg of ["rightUpperLeg", "rightLowerLeg"] as const) {
        const working = parts.find(({ bone }) => bone === leg);
        assert.ok(working?.shapes.length);
        for (const armShape of forearm.shapes)
          for (const legShape of working.shapes) {
            const pair = AutoMovieEnginePhysics.preparePhysicalShapePairDistance(
              armShape,
              legShape,
            );
            const room = pair(forearm.pose, working.pose);
            assert.ok(
              room >= 0,
              `the forearm overlaps ${leg} by ${-room} m at ${time} s`,
            );
          }
      }
    }
  });
});
