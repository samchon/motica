import { requireMotionValue } from "../test/motions/requireMotionValue";
import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanProp,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { readMotionFinding } from "../test/motions/readMotionFinding";

import { AutoMovieMotionHumanEvaluator } from "../../perform/AutoMovieMotionHumanEvaluator";
import { AutoMovieMotionHumanPosture } from "../../posture/AutoMovieMotionHumanPosture";
import { prepareRopeFastSlide } from "./prepareRopeFastSlide";
import { upright } from "./rope-support/upright";

describe("prepareRopeFastSlide", () => {
  const identity = { x: 0, y: 0, z: 0, w: 1 };
  const quarterZ = { x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 };

  function ropeProp(length: number): IAutoMovieMotionHumanProp {
    const bar: IAutoMovieAffordance = {
      id: "line",
      kind: "bar",
      frame: {
        translation: { x: 0, y: length / 2, z: 0.28 },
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

  function withRestingRope<P extends object>(
    ctx: IAutoMovieMotionHumanActionContext<P>,
    resting: boolean = true,
  ): IAutoMovieMotionHumanActionContext<P> {
    return {
      ...ctx,
      prop: (name: string) => ({
        ...ctx.prop(name),
        restsThrough: () => resting,
      }),
    };
  }

  test("plans a stop-to-stop quintic slide of duration (distance / speed) * (15 / 8) from a 4-point rope lock", async () => {
    const body = await humanFixtureBody("m-average");
    const rope = ropeProp(3.4);
    const climbCtx = motionActionContext(
      body,
      { kind: "climb" as const, rope: "rope", line: "line", rise: 0.16 },
      { at: { x: 0, y: 0, z: 0 }, yaw: 0, props: [rope] },
    );
    const climbed = requireMotionValue(upright(climbCtx, climbCtx.params));
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const lockPose = display(
      AutoMovieMotionHumanEvaluator.prepareRead(body, climbed)(climbed.end, []),
    );

    const lineSupport = {
      kind: "prop" as const,
      subject: "rope",
      point: "line",
      carries: false,
    };
    const slideCtx = withRestingRope(
      motionActionContext(
        body,
        {
          kind: "descend" as const,
          style: "fastRope" as const,
          rope: "rope",
          line: "line",
          distance: 0.06,
          speed: 0.4,
        },
        {
          pose: lockPose,
          base: { kind: "hanging" },
          props: [rope],
          supports: [
            { part: "leftHand", kind: "bear", support: lineSupport },
            { part: "rightHand", kind: "bear", support: lineSupport },
            { part: "leftFoot", kind: "plant", support: lineSupport },
            { part: "rightFoot", kind: "plant", support: lineSupport },
          ],
        },
      ),
    );

    const slide: IAutoMovieMotionHumanPrepared = requireMotionValue(
      prepareRopeFastSlide(slideCtx, slideCtx.params),
    );
    assert.ok(nclose(slide.end, (0.06 / 0.4) * (15 / 8), 1e-12));
    assert.equal(slide.ends?.kind, "hanging");
    assert.deepEqual(
      slide.events.map((e) => e.name),
      ["slide", "stopped"],
    );
    const readSlide = AutoMovieMotionHumanEvaluator.prepareRead(body, slide);
    const startRoot = display(readSlide(0, [])).root!;
    const endRoot = display(readSlide(slide.end, [])).root!;
    assert.ok(nclose(startRoot.translation.y - endRoot.translation.y, 0.06, 1e-6));
  });

  test("refuses standing entry, non-positive distance, moving bar, or floor-piercing slide distance", async () => {
    const body = await humanFixtureBody("m-average");
    const rope = ropeProp(3.4);
    const standingCtx = motionActionContext(
      body,
      {
        kind: "descend" as const,
        style: "fastRope" as const,
        rope: "rope",
        line: "line",
        distance: 0.06,
      },
      { props: [rope] },
    );
    assert.equal(
      readMotionFinding(prepareRopeFastSlide(standingCtx, standingCtx.params)).axis,
      "base",
    );

    const climbCtx = motionActionContext(
      body,
      { kind: "climb" as const, rope: "rope", line: "line", rise: 0.16 },
      { at: { x: 0, y: 0, z: 0 }, yaw: 0, props: [rope] },
    );
    const climbed = requireMotionValue(upright(climbCtx, climbCtx.params));
    const lockPose = AutoMovieMotionHumanPosture.prepareDisplay(body)(
      AutoMovieMotionHumanEvaluator.prepareRead(body, climbed)(climbed.end, []),
    );
    const lineSupport = {
      kind: "prop" as const,
      subject: "rope",
      point: "line",
      carries: false,
    };
    const baseHanging = motionActionContext(
      body,
      {
        kind: "descend" as const,
        style: "fastRope" as const,
        rope: "rope",
        line: "line",
        distance: 0,
      },
      {
        pose: lockPose,
        base: { kind: "hanging" },
        props: [rope],
        supports: [
          { part: "leftHand", kind: "bear", support: lineSupport },
          { part: "rightHand", kind: "bear", support: lineSupport },
          { part: "leftFoot", kind: "plant", support: lineSupport },
          { part: "rightFoot", kind: "plant", support: lineSupport },
        ],
      },
    );
    assert.equal(
      readMotionFinding(
        prepareRopeFastSlide(withRestingRope(baseHanging), baseHanging.params),
      ).axis,
      "distance",
    );
    assert.equal(
      readMotionFinding(
        prepareRopeFastSlide(withRestingRope(baseHanging, false), {
          ...baseHanging.params,
          distance: 0.06,
        }),
      ).axis,
      "line",
    );
    assert.equal(
      readMotionFinding(
        prepareRopeFastSlide(withRestingRope(baseHanging, true), {
          ...baseHanging.params,
          distance: 4.5,
        }),
      ).axis,
      "distance",
    );
  });
});
