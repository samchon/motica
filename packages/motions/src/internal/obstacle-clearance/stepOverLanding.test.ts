import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionError, IAutoMovieMotionHumanActionContext, IAutoMovieMotionHumanActionParams, IAutoMovieMotionHumanBody, IAutoMovieMotionHumanProp, IAutoMovieQuaternion } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

import { prepareHumanFrame } from "../floor-support/crawl/prepareHumanFrame";
import { prepareHumanFootOffset } from "../jump/prepareHumanFootOffset";
import type { ILanding } from "./step-over-landing/ILanding";
import { stepOverLanding } from "./stepOverLanding";

describe("stepOverLanding", (): void => {
  const identity: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };
  const framed: ReturnType<typeof prepareHumanFrame> = prepareHumanFrame({ origin: { x: 0, y: 0, z: 0 }, yaw: 0 });

  function stepProp(width: number, depth: number, zCenter: number): IAutoMovieMotionHumanProp {
    return {
      subject: "curb",
      fixed: true,
      frame: { position: { x: 0, y: 0, z: 0 }, rotation: identity },
      points: {},
      affordances: [
        {
          id: "top",
          kind: "surface",
          width,
          depth,
          frame: {
            translation: { x: 0, y: 0.18, z: zCenter },
            rotation: identity,
            scale: { x: 1, y: 1, z: 1 },
          },
          extent: null,
        },
      ],
    };
  }

  test("returns floor stride when onto is omitted and pulls over-long strides back onto the named surface", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const floorCtx: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanActionParams["stepOver"]> = motionActionContext(body, { obstacle: "curb" });
    assert.deepEqual(
      requireMotionValue(stepOverLanding(floorCtx, framed, { left: 0.1, right: -0.1 }, 0.45, 0.72)),
      { height: 0, z: 0.72 },
    );

    const reach: number = Math.max(
      prepareHumanFootOffset(body, "left", "toe")().z,
      prepareHumanFootOffset(body, "right", "toe")().z,
    );
    const surfaceCtx: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanActionParams["stepOver"]> = motionActionContext(
      body,
      { obstacle: "curb", onto: { prop: "curb", point: "top" } },
      { props: [stepProp(0.8, 0.6, 0.7)] },
    );
    // Surface spans z in [0.4, 1.0]; stride 0.98 is pulled back to 1.0 - reach.
    const landed: ILanding = requireMotionValue(stepOverLanding(
      surfaceCtx,
      framed,
      { left: 0.1, right: -0.1 },
      0.55,
      0.98,
    ));
    assert.ok(nclose(landed.height, 0.18, 1e-12));
    assert.ok(nclose(landed.z, 1.0 - reach, 1e-12));
  });

  test("refuses a surface too narrow or shallow to hold both landing feet", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const narrowCtx: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanActionParams["stepOver"]> = motionActionContext(
      body,
      {
        obstacle: "curb",
        onto: { prop: "curb", point: "top" },
      },
      { props: [stepProp(0.12, 0.6, 0.7)] },
    );
    const refused: IAutoMovieMotionError = readMotionFinding(stepOverLanding(
          narrowCtx,
          framed,
          { left: 0.12, right: -0.12 },
          0.55,
          0.7,
        ));
    assert.deepEqual([refused.kind, refused.axis], ["affordance", "onto.point"]);
  });
});
