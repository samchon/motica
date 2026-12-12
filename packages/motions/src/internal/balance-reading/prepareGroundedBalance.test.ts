import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineMath, AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanBalance,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrimitive,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { humanFrameForward } from "../floor-support/crawl/humanFrameForward";
import { prepareSupportOffset } from "../law/human-physics/prepareSupportOffset";
import { prepareGroundedBalance } from "./prepareGroundedBalance";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { prepareHumanBalanceSupport } from "./prepareHumanBalanceSupport";

describe("prepareGroundedBalance", async (): Promise<void> => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const standing: IAutoMovieMotionHumanPosture = motionActionContext(body, {}).entry.posture;
  const window: NonNullable<IAutoMovieMotionHumanBalance.Window> = {
    start: 0,
    end: 2,
    by: "hips",
    weight: 0.75,
    ramp: { in: 0, out: 0 },
  };

  test("leaves the posture outside its window and without one", (): void => {
    assert.equal(requireMotionValue(prepareGroundedBalance(body, window))(standing, 2.5), standing);
    assert.equal(requireMotionValue(prepareGroundedBalance(body, null))(standing, 1), standing);
  });

  test("leaves a centre already over the bearing soles", (): void => {
    assert.equal(requireMotionValue(prepareGroundedBalance(body, window, () => ["left", "right"]))(standing, 1), standing);
  });

  test("moves the hips toward the nearest edge of the one bearing sole by the window's weight", (): void => {
    for (const side of ["left", "right"] as const satisfies readonly AutoMovieHumanSide[]) {
      const written: IAutoMovieMotionHumanPosture = requireMotionValue(prepareGroundedBalance(body, window, () => [side]))(standing, 1);
      // The same shift read from a support placed for the bearing side alone.
      const support = prepareHumanBalanceSupport(body, [side])(standing);
      const hull: IAutoMovieVector3[] = AutoMovieEngineMath.prepareConvexHull2D()(support.points);
      const edge = AutoMovieEngineMath.prepareNearestHullEdge(hull)(support.centre);
      const nearest = AutoMovieEngineMath.prepareClosestPointOnSegmentXZ(edge.start, edge.end)(support.centre);
      assert.deepEqual(written.root, {
        x: standing.root.x + window.weight * (nearest.x - support.centre.x),
        y: standing.root.y,
        z: standing.root.z + window.weight * (nearest.z - support.centre.z),
      });
      assert.ok(Math.abs(written.root.x - standing.root.x) > 0.01, side);
    }
  });

  test("prepares its placement before sampling and none while sampling, in any order and side", (): void => {
    let reads: number = 0;
    const counted: IAutoMovieMotionHumanBody = {
      ...body,
      get massModel(): IAutoMovieMotionHumanBody["massModel"] {
        ++reads;
        return body.massModel;
      },
    };
    const sides: readonly (readonly AutoMovieHumanSide[])[] = [["left"], ["right"], ["left", "right"], ["right"]];
    let at: number = 0;
    const bearing: IAutoMovieMotionHumanPrimitive["write"] = requireMotionValue(prepareGroundedBalance(counted, window, () => sides[at]!));
    const sagittal: IAutoMovieMotionHumanPrimitive["write"] = requireMotionValue(prepareGroundedBalance(counted, window));
    const prepared: number = reads;
    for (const t of [0.5, 0.5, 1.5, 0.25, 1.75, 1, 0.5])
      for (at = sides.length - 1; at >= 0; --at) {
        bearing(standing, t);
        sagittal(standing, t);
      }
    assert.equal(reads, prepared);
  });

  test("without bearing sides, shifts the hips along the heading onto the soles' hull", (): void => {
    const leaning: IAutoMovieMotionHumanPosture = {
      ...standing,
      root: AutoMovieEngineVector3.add(standing.root, { x: 0, y: 0, z: 0.3 }),
    };
    const written: IAutoMovieMotionHumanPosture = requireMotionValue(prepareGroundedBalance(body, window))(leaning, 1);
    const direction: IAutoMovieVector3 = humanFrameForward(leaning.yaw);
    const shift = prepareSupportOffset()(prepareHumanBalanceSupport(body)(leaning), direction);
    assert.ok(shift !== null && shift < 0);
    assert.deepEqual(written.root, AutoMovieEngineVector3.addScaled(leaning.root, direction, window.weight * shift));
  });
});
