import type { IAutoMovieMotionHumanPhases } from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanPose } from "../../authoring/AutoMovieMotionHumanPose";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { testAffordance } from "../test/motions/testAffordance";
import { prepareSupportingGrip } from "./prepareSupportingGrip";

/**
 * The support grip's material frame comes from the actual carrying hand.
 *
 * @evidence contracts/development/common.md#meaningful-documentation A rigid bar has an offset support site and a lead hand whose body translates under the support.
 * @evidence contracts/development/testing.md#behavioral-verification The support planner reads the same moved frame for its grasp candidate and its site.
 * @evidence contracts/development/testing.md#independent-expectations A rigid local site advances with the carrier's half-metre translation at the action's midpoint.
 */
test("places a supporting grip on the lead hand's fitted rigid prop", async () => {
  const actor = await humanFixtureBody("m-average");
  const rotation = AutoMovieEngineQuaternion.identity();
  const site: IAutoMovieAffordance = testAffordance(
    "supportGrip",
    "handle",
    { x: 0.2, y: 0, z: 0 },
  );
  const bar: IAutoMovieMotionHumanProp = {
    subject: "bar",
    frame: { position: { x: -0.4, y: 1, z: 0.3 }, rotation },
    points: {},
    affordances: [site],
  };
  const entry = motionActionContext(actor, {}, {
    props: [bar],
    holds: { right: "bar" },
  });
  const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "travel"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(entry, {
    phases: [{ name: "travel", length: 1, fixed: true }],
  }));
  const translated: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanPose.root(entry, {
    phases,
    keys: [
      { time: "start", root: { position: { x: 0, y: 0, z: 0 }, rotation } },
      { time: "end", root: { position: { x: 1, y: 0, z: 0 }, rotation } },
    ],
  }));
  const moving = AutoMovieMotionHumanAuthoring.over(entry, [translated]);
  const reader: IAutoMovieMotionHumanPropReader = moving.prop("bar");
  const support = requireMotionValue(prepareSupportingGrip(moving, "left", reader, site));
  assert.ok(support);
  const fitted: NonNullable<ReturnType<typeof support.fit>["value"]> = requireMotionValue(support.fit(0.5));
  assert.ok(Math.abs(fitted.frame.position.x - 0.1) < 1e-10);
  assert.ok(Math.abs(fitted.site.position.x - 0.3) < 1e-10);
  assert.equal(fitted.reader.frame(0.5), fitted.frame);
  assert.equal(reader.frame(0.5).position.x, -0.4);
  assert.equal(requireMotionValue(prepareSupportingGrip(moving, "right", reader, site)), undefined);
});
