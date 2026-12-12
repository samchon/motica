import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanProp,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanHandFrame,
  AutoMovieMotionHumanJuggling,
} from "../index";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";

/**
 * Compose an authored window with a siteswap pass across both hands.
 *
 * Scenarios:
 * 1. The released ball stays the same prop when it enters left-hand custody.
 * 2. The first throw and the recovery cut retain their authored times.
 * 3. A shorter window cannot contain the same pattern.
 */
describe("exercise juggling plan", () => {
  test("Compose an authored window with a siteswap pass across both hands", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const neutral: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const palm = AutoMovieMotionHumanHandFrame.prepareOfPose(body, "right", "palm")(
      neutral.entry.pose,
    );
    const radius: number = 0.025;
    const rotation = AutoMovieEngineQuaternion.identity();
    const ball: IAutoMovieMotionHumanProp = {
      subject: "ball",
      points: {},
      frame: {
        position: AutoMovieEngineVector3.addScaled(
          palm.point,
          palm.normal,
          radius,
        ),
        rotation,
      },
      shapes: [
        {
          id: "ball",
          kind: "sphere",
          material: "rubber",
          radius,
          transform: { position: { x: 0, y: 0, z: 0 }, rotation },
        },
      ],
    };
    const params: AutoMovieMotionHumanJuggling.IParams = {
      props: [ball.subject],
      pattern: "1",
      height: 0.9,
      throws: 1,
      prepare: 1.5,
      perform: 1.2,
    };
    const context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanJuggling.IParams> =
      motionActionContext(body, params, {
        props: [ball],
        holds: { right: ball.subject },
      });
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanJuggling.juggle(
      context,
    ));
    assert.equal(plan.family, "juggle");
    assert.equal(plan.decisive, "relax");
    const thrown = plan.events.find(({ name }) => name === "throw1");
    const caught = plan.events.find(({ name }) => name === "catch1");
    assert.equal(thrown?.time, 1.5);
    assert.ok(caught && caught.time > 1.5 && caught.time < plan.end);
    assert.equal(plan.events.find(({ name }) => name === "relax")?.time, 2.7);
    assert.equal(plan.interrupts.stand?.[0]?.window.start, "relax");
    assert.deepEqual(
      plan.launches.map(({ prop, time }) => [prop, time]),
      [[ball.subject, 1.5]],
    );
    assert.equal(plan.holds[0]?.prop, ball.subject);
    assert.equal(plan.holds[0]?.side, "left");
    assert.equal(plan.holds[0]?.start, caught.time / plan.end);
    assert.equal(
      readMotionFinding(AutoMovieMotionHumanJuggling.juggle({
          ...context,
          params: { ...params, perform: 0.1 },
        })).axis,
      "phases",
    );
  });
});
