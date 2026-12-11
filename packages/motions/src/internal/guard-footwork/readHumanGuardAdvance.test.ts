import { requireMotionValue } from "../test/motions/requireMotionValue";
import type { IHumanReachMeasuredResult } from "../reach-placement/IHumanReachMeasuredResult";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose } from "@automovie/config";
import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanEffector,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanReachMeasuredTarget } from "../reach-placement/prepareHumanReachMeasuredTarget";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { readHumanGuardAdvance } from "./readHumanGuardAdvance";

describe("readHumanGuardAdvance", () => {
  test("stands still when the target is already within reach and advances horizontally along the target ray up to stance length", async () => {
    const body = await humanFixtureBody("m-average");
    const context = motionActionContext(body, {});
    const effector = { type: "hand" as const, side: "right" as const, surface: "fist" as const };

    const near: IAutoMovieVector3 = requireMotionValue(readHumanGuardAdvance(context, {
      side: "right",
      effector,
      target: at({ x: 0, y: 1.35, z: 0.35 }),
    }));
    assert.deepEqual(near, { x: 0, y: 0, z: 0 });

    const far: IAutoMovieVector3 = requireMotionValue(readHumanGuardAdvance(context, {
      side: "right",
      effector,
      target: at({ x: 3, y: 1.35, z: 4 }),
    }));
    assert.equal(far.y, 0);
    assert.ok(far.x > 0 && far.z > 0);
    // Direction matches horizontal ray (3, 0, 4) -> x / z = 3 / 4.
    assert.ok(Math.abs(far.x / far.z - 0.75) <= 0.02);
    assert.ok(Math.hypot(far.x, far.z) < 1.5);
  });

  test("closes a raised target until the wrist the strike lays lies the arm's reach from the shoulder", async () => {
    const body = await humanFixtureBody("m-average");
    const context = motionActionContext(body, {});
    const effector: IAutoMovieMotionHumanEffector = {
      type: "hand",
      side: "right",
      surface: "fist",
    };
    const measure: ReturnType<typeof prepareHumanReachMeasuredTarget> = prepareHumanReachMeasuredTarget(context, {
      limb: "rightArm",
      side: "right",
      effector,
      align: "contact",
    });
    // A world target lays its wrist at a fixed offset from its point, read
    // once, so a point is chosen whose wrist lies 40 mm past the reach,
    // raised a third of the way above the shoulder's level.
    const probe: IHumanReachMeasuredResult = requireMotionValue(measure(at({ x: 0, y: 0, z: 0 }))(0));
    const offset: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      probe.end,
      probe.frame.position,
    );
    const rise: IAutoMovieVector3 = AutoMovieEngineVector3.normalize({ x: 0, y: 1, z: 3 });
    const point: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      AutoMovieEngineVector3.add(
        probe.root,
        AutoMovieEngineVector3.scale(rise, probe.measured.reach + 0.04),
      ),
      offset,
    );
    const judged: IHumanReachMeasuredResult = requireMotionValue(measure(at(point))(0));
    assert.ok(nclose(judged.measured.distance, judged.measured.reach + 0.04, 1e-9));

    const travel: IAutoMovieVector3 = requireMotionValue(readHumanGuardAdvance(context, {
      side: "right",
      effector,
      target: at(point),
    }));
    assert.equal(travel.y, 0);
    assert.ok(travel.z > 0);
    // A level step by the straight-line lack alone leaves the raised wrist
    // short; the travel sets it on the reach.
    assert.ok(Math.hypot(travel.x, travel.z) > 0.04);
    assert.ok(
      nclose(
        AutoMovieEngineVector3.distance(
          AutoMovieEngineVector3.add(judged.root, travel),
          judged.end,
        ),
        judged.measured.reach,
        1e-9,
      ),
    );
  });

  test("sets a knee exactly a thigh from its target, closing on a far one and backing off a near one", async () => {
    const body = await humanFixtureBody("m-average");
    const context = motionActionContext(body, {});
    const effector: IAutoMovieMotionHumanEffector = { type: "knee", side: "right" };
    const thigh: number = context.body.measure.thigh;
    const hip: IAutoMovieVector3 = requireMotionValue(prepareHumanReachMeasuredTarget(context, {
      limb: "rightLeg",
      side: "right",
      effector,
    })(at({ x: 0, y: 0, z: 0 }))(0)).root;
    for (const share of [0.9, 1.1]) {
      const point: IAutoMovieVector3 = { x: hip.x, y: hip.y, z: hip.z + share * thigh };
      const travel: IAutoMovieVector3 = requireMotionValue(readHumanGuardAdvance(context, {
        side: "right",
        effector,
        target: at(point),
      }));
      assert.ok(share < 1 ? travel.z < 0 : travel.z > 0);
      assert.ok(
        nclose(
          AutoMovieEngineVector3.distance(AutoMovieEngineVector3.add(hip, travel), point),
          thigh,
          1e-9,
        ),
      );
    }
  });
});

function at(position: IAutoMovieVector3): IAutoMovieMotionFrameTarget {
  return {
    type: "world",
    transform: { position, rotation: { x: 0, y: 0, z: 0, w: 1 } },
  };
}
