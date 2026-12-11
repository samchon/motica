import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieMotionContactFreedom,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import { requireMotionValue } from "../test/motions/requireMotionValue";
import { delayedHumanInput } from "../test/motions/delayedHumanInput";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { prepareHumanContactFreedom } from "./prepareHumanContactFreedom";

describe("prepareHumanContactFreedom", async () => {
  const context: IAutoMovieMotionHumanActionContext = motionActionContext(await humanFixtureBody("m-average"), {});
  function quarter(axis: IAutoMovieVector3): IAutoMovieQuaternion {
    return AutoMovieEngineQuaternion.prepareAxisAngle(axis)(90);
  }
  // A frame turned a quarter about +X: its +Y is world +Z.
  const tilted: IAutoMovieMotionFrameTarget = {
    type: "world",
    transform: { position: { x: 0, y: 0, z: 1 }, rotation: quarter({ x: 1, y: 0, z: 0 }) },
  };

  test("passes a freedom that names no path or frame, or none, through as it is", (): void => {
    const fixed: IAutoMovieMotionContactFreedom = { type: "fixed" };
    assert.equal(requireMotionValue(prepareHumanContactFreedom(context, fixed)(0, { x: 0, y: 0, z: 0 }, quarter({ x: 0, y: 1, z: 0 }))), fixed);
    assert.equal(requireMotionValue(prepareHumanContactFreedom(context, undefined)(0, { x: 0, y: 0, z: 0 }, quarter({ x: 0, y: 1, z: 0 }))), undefined);
  });

  test("preserves a missing moving frame for both a path and a slab", (): void => {
    const source: IAutoMovieMotionHumanActionContext = delayedHumanInput(context, 2.5);
    const frame: IAutoMovieMotionFrameTarget = { type: "site", entity: "carrier", site: "handle" };
    const requests: readonly IAutoMovieMotionContactFreedom[] = [
      { type: "path", along: frame, length: 1 },
      { type: "slab", of: frame, normal: { x: 1, y: 0, z: 0 } },
    ];
    for (const request of requests) {
      const read: ReturnType<typeof prepareHumanContactFreedom> = prepareHumanContactFreedom(source, request);
      const result: ReturnType<typeof read> = read(0.5, { x: 0, y: 0, z: 0 }, AutoMovieEngineQuaternion.identity());
      assert.ok(!result.success);
      assert.equal(result.value, null);
      assert.equal(result.errors[0]!.axis, "carrier.handle");
      assert.equal(result.errors[0]!.location?.filmTime, 2.5);
      assert.equal(result.warnings?.[0]?.axis, "rail.stop");
    }
  });

  test("states a slab normal another frame names in the hand's frame, keeping its turn and bias", (): void => {
    const read: ReturnType<typeof prepareHumanContactFreedom> = prepareHumanContactFreedom(context, {
      type: "slab",
      normal: { x: 0, y: 1, z: 0 },
      of: tilted,
      turn: { from: -10, to: 10 },
    });
    // The frame's +Y is world +Z, which a hand turned the same quarter
    // holds as its own +Y.
    const slab: IAutoMovieMotionContactFreedom | undefined = requireMotionValue(read(0, { x: 0, y: 0, z: 0 }, quarter({ x: 1, y: 0, z: 0 })));
    if (slab?.type !== "slab") return assert.fail(slab?.type);
    assert.ok(vclose(slab.normal, { x: 0, y: 1, z: 0 }, 1e-12));
    assert.deepEqual(slab.turn, { from: -10, to: 10 });
    assert.equal(slab.of, undefined);
    assert.equal("bias" in slab, false);
  });

  test("resolves a path into the cylinder the contact is on at the second", (): void => {
    const read: ReturnType<typeof prepareHumanContactFreedom> = prepareHumanContactFreedom(context, { type: "path", along: tilted, length: 2 });
    // The run's +X stays world +X under the frame's turn; the contact sits
    // 0.4 m ahead of its centre.
    const cylinder: IAutoMovieMotionContactFreedom | undefined = requireMotionValue(read(0, { x: 0.4, y: 0, z: 1 }, AutoMovieEngineQuaternion.identity()));
    if (cylinder?.type !== "cylinder") return assert.fail(cylinder?.type);
    assert.ok(vclose(cylinder.axis, { x: 1, y: 0, z: 0 }, 1e-12));
    assert.ok(Math.abs(cylinder.slide!.back - 1.4) < 1e-12 && Math.abs(cylinder.slide!.ahead - 0.6) < 1e-12);
  });
});
