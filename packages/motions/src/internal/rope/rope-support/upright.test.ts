import { requireMotionValue } from "../../test/motions/requireMotionValue";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieAffordance, IAutoMovieMotionHumanProp } from "@automovie/interface";

import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { motionActionContext } from "../../test/motions/motionActionContext";

import { AutoMovieMotionHumanEvaluator } from "../../../perform/AutoMovieMotionHumanEvaluator";
import { AutoMovieMotionHumanPosture } from "../../../posture/AutoMovieMotionHumanPosture";
import { upright } from "./upright";
import { readMotionFinding } from "../../test/motions/readMotionFinding";

describe("upright", () => {
  const identity = { x: 0, y: 0, z: 0, w: 1 };
  const quarterZ = { x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 };

  function verticalRope(length: number): IAutoMovieMotionHumanProp {
    const bar: IAutoMovieAffordance = {
      id: "line",
      kind: "bar",
      frame: {
        translation: { x: 0, y: length / 2, z: 0 },
        rotation: quarterZ,
        scale: { x: 1, y: 1, z: 1 },
      },
      extent: null,
      length,
    };
    return {
      subject: "rope",
      fixed: true,
      frame: { position: { x: 0, y: 0, z: 0 }, rotation: identity },
      points: {},
      affordances: [bar],
    };
  }

  test("plans an upright rope climb ending hanging with 6 rope defaults and refuses an insufficient rope height", async () => {
    const body = await humanFixtureBody("m-average");
    const tallRope = verticalRope(5);
    const climbCtx = motionActionContext(
      body,
      { kind: "climb" as const, rope: "rope", line: "line", rise: 0.8 },
      { at: { x: 0, y: 0, z: -0.35 }, yaw: 0, props: [tallRope] },
    );

    const climbed = requireMotionValue(upright(climbCtx, climbCtx.params));
    assert.equal(climbed.ends?.kind, "hanging");
    assert.equal(climbed.defaults.length, 6);
    assert.ok(climbed.end > 0);

    const shortRope = verticalRope(1.8);
    const shortCtx = motionActionContext(
      body,
      { kind: "climb" as const, rope: "rope", line: "line", rise: 0.8 },
      { at: { x: 0, y: 0, z: -0.35 }, yaw: 0, props: [shortRope] },
    );
    assert.equal(readMotionFinding(upright(shortCtx, shortCtx.params)).axis, "rise");
  });

  test("plans an upright hand-over-hand descent ending standing and refuses non-positive speed", async () => {
    const body = await humanFixtureBody("m-average");
    const tallRope = verticalRope(5);
    const climbCtx = motionActionContext(
      body,
      { kind: "climb" as const, rope: "rope", line: "line", rise: 0.8 },
      { at: { x: 0, y: 0, z: -0.35 }, yaw: 0, props: [tallRope] },
    );
    const climbed = requireMotionValue(upright(climbCtx, climbCtx.params));
    const endPose = AutoMovieMotionHumanPosture.prepareDisplay(body)(
      AutoMovieMotionHumanEvaluator.prepareRead(body, climbed)(climbed.end, []),
    );

    const descendCtx = motionActionContext(
      body,
      { kind: "descend" as const, rope: "rope", line: "line" },
      {
        at: { x: 0, y: 0, z: -0.35 },
        yaw: 0,
        pose: endPose,
        base: { kind: "hanging" },
        props: [tallRope],
      },
    );
    const descended = requireMotionValue(upright(descendCtx, descendCtx.params));
    assert.equal(descended.ends?.kind, "standing");
    assert.equal(descended.defaults.length, 7);

    const refused = readMotionFinding(upright(descendCtx, {
          kind: "descend",
          rope: "rope",
          line: "line",
          speed: 0,
    }));
    assert.equal(refused.axis, "speed");
  });
});
