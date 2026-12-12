import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieMotionHumanArmGeometry, IAutoMovieMotionHumanBody, IAutoMovieVector3 } from "@automovie/interface";
import { type IPlacedHumanArmColliders, preparePlacedHumanArmColliders } from "../../arm-shape/HumanArmShapes";
import { preparePlaceHumanArm } from "../../arm-placement/preparePlaceHumanArm";
import { armTrajectoryReading as fixture } from "../../test/motions/armTrajectoryReading";
import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import type { IContext as IHumanArmTrajectoryModelContext } from "../human-arm-trajectory-model/IContext";
import { prepareDeepest as humanArmTrajectoryPairsPrepareDeepest } from "../human-arm-trajectory-pairs/prepareDeepest";
import { prepareEmbedded } from "./prepareEmbedded";
import { prepareCrossing } from "./prepareCrossing";
import type { IEmbedded as IHumanArmTrajectoryOverlapEmbedded } from "./IEmbedded";

/**
 * The collinear signed gap uses the radius and absolute axial distance, then
 * applies the allowance and converts to millimetres. Even charging 32 binary64
 * rounding units for placement and the gap at a one-metre scale, the error is
 * at most this many millimetres.
 */
const GAP_ROUNDING_MM: number = 32 * 1000 * Number.EPSILON;

/**
 * Obstruction pairs retain one signed depth per directed part pair. The first
 * arm's two probes and two external corners give different depths into
 * axis-aligned spheres. A related part is omitted even when it overlaps.
 *
 * Crossing reads a different probe in each direction. It subtracts that
 * direction's rest and approach-grasp allowances from the depth, and excuses
 * the holding direction entirely once its grasp allowance is unbounded.
 *
 * The two corners of a modelled cluster share one solid clearance query
 * unless both have a declared rest, when only their exact corner gaps matter.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Defines signed obstruction per directed part pair, related-pair omission and directional grasp allowances.
 * @evidence contracts/development/testing.md#behavioral-verification Queries both directions of a fixture whose probe and corner depths differ, then tests allowed and unbounded grasp directions.
 * @evidence contracts/development/testing.md#independent-expectations Independent sphere depths and declared allowance subtraction give different directed results. An unbounded allowance excuses only its own direction.
 */
describe("prepareCrossing", () => {
  test("keeps one signed depth per directed pair, less each direction's allowances", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const left: IAutoMovieMotionHumanArmGeometry.ISetup = fixture.setup(
      body,
      "left",
    );
    const right: IAutoMovieMotionHumanArmGeometry.ISetup = fixture.setup(
      body,
      "right",
    );
    const external: number = body.tangle.parts.length;
    const first: IAutoMovieMotionHumanArmGeometry.IFrame = fixture.frame(
      left,
      0,
      [3 / 128, 1 / 128],
      1 / 32,
    );
    const related: number = body.tangle.parts.findIndex(
      (part) => part.bone === "leftLowerArm",
    );
    first.related[fixture.hand(left)] = [];
    first.related[fixture.hand(left)]![related] = true;
    first.shapes = [
      {
        bone: "fixture:external",
        part: external,
        pose: {
          position: fixture.point(0),
          rotation: AutoMovieEngineQuaternion.identity(),
        },
        shape: fixture.sphere(1 / 32),
        centre: fixture.point(0),
        radius: 1 / 32,
      },
      {
        bone: "leftLowerArm",
        part: related,
        pose: {
          position: fixture.point(0),
          rotation: AutoMovieEngineQuaternion.identity(),
        },
        shape: fixture.sphere(1 / 32),
        centre: fixture.point(0),
        radius: 1 / 32,
      },
    ];
    first.body = [
      {
        point: fixture.point(-3 / 128),
        part: external,
        corner: 0,
        bone: "fixture:external",
      },
      {
        point: fixture.point(-1 / 128),
        part: external,
        corner: 1,
        bone: "fixture:external",
      },
    ];
    const placed: IAutoMovieMotionHumanArmGeometry.IPlaced = preparePlaceHumanArm(
      left,
    )(first)(fixture.rest(left));
    const context: IHumanArmTrajectoryModelContext = {
      ...fixture.context([left], [[first]], [0], true),
      allowed: () => -1 / 128,
      inside: () => -1 / 256,
      rested: (_a, _k, _probe, bone) => bone === "fixture:external",
      lying: (_a, _k, segment, bone) =>
        segment === "hand" && bone === "fixture:external",
    };
  
    const forward = [
      ...humanArmTrajectoryPairsPrepareDeepest(context, 0)(0)(placed),
    ];
    assert.deepStrictEqual(forward.map(({ probe, shape, rested }) => ({ probe, shape, rested })), [{ probe: 9, shape: 0, rested: true }], "one forward pair, with the related part suppressed");
    assert.ok(nclose(
        forward[0]!.short,
        1000 * (1 / 32 - 1 / 128 - 1 / 128),
        GAP_ROUNDING_MM,
      ), "forward probe's allowed depth");
  
    const reverse = [
      ...prepareEmbedded(context, 0)(0)(placed),
    ];
    assert.deepStrictEqual(reverse.map(({ corner, index, owner, bone, shape, rested }) => ({
        corner,
        index,
        owner,
        bone,
        armBone: shape.bone,
        rested,
      })), [
        {
          corner: 1,
          index: 0,
          owner: "hand",
          bone: "fixture:external",
          armBone: "leftHand",
          rested: true,
        },
      ], "one reverse pair, with the deepest external corner");
    assert.ok(nclose(
        reverse[0]!.short,
        1000 * (1 / 32 - 1 / 128 - 1 / 256),
        GAP_ROUNDING_MM,
      ), "reverse corner's separate allowed depth");
    readClusterCertificate(left, related);
  
    const second: IAutoMovieMotionHumanArmGeometry.IFrame = fixture.frame(
      right,
      1 / 64,
      [1 / 128],
      1 / 32,
    );
    const partner: IAutoMovieMotionHumanArmGeometry.IPlaced =
      preparePlaceHumanArm(right)(second)(fixture.rest(right));
    const crossing: IHumanArmTrajectoryModelContext = {
      ...fixture.context([left, right], [[first], [second]], [0], true),
      between: (a) => (a === 0 ? -1 / 256 : 0),
      grasped: (a, _k, own, other, index) =>
        a === 0 && own === "hand" && other === "hand" && index === 0
          ? 1 / 256
          : undefined,
      rested: (a, _k, _probe, bone) => a === 0 && bone === "rightHand",
    };
    const directions = [
      ...prepareCrossing(crossing)(0)(placed, partner),
    ];
    assert.deepStrictEqual(directions.map(({ a, probe, bone, owner, rested }) => ({
        a,
        probe,
        bone,
        owner,
        rested,
      })), [
        { a: 0, probe: 8, bone: "rightHand", owner: "hand", rested: true },
        { a: 1, probe: 8, bone: "leftHand", owner: "hand", rested: false },
      ], "both crossing directions identify their opposite collider");
    assert.ok(nclose(
        directions[0]!.short,
        1000 * (1 / 32 - 1 / 128 - 2 / 256),
        GAP_ROUNDING_MM,
      ), "one crossing keeps both allowances");
    assert.ok(nclose(directions[1]!.short, 1000 * (1 / 32 - 3 / 128), GAP_ROUNDING_MM), "the opposite crossing keeps the whole depth");
    const held = prepareCrossing({
      ...crossing,
      grasped: (a) => (a === 0 ? 0 : undefined),
    })(0)(placed, partner);
    assert.ok(held.some(({ a, short }) => a === 0 && short > 0), "a grasp without a fitted depth still reports penetration");
  });
});

function readClusterCertificate(
  arm: IAutoMovieMotionHumanArmGeometry.ISetup,
  part: number,
): void {
  const frame: IAutoMovieMotionHumanArmGeometry.IFrame = fixture.frame(
    arm,
    0,
    [0],
    1 / 32,
  );
  const bone: IAutoMovieMotionHumanArmGeometry.Segment =
    arm.body.tangle.parts[part]!.bone;
  const centre: IAutoMovieVector3 = fixture.point(0);
  frame.shapes = [
    {
      bone,
      part,
      pose: {
        position: centre,
        rotation: AutoMovieEngineQuaternion.identity(),
      },
      shape: fixture.sphere(1 / 64),
      centre,
      radius: 1 / 64,
    },
  ];
  frame.body = [-1 / 64, 1 / 64].map(
    (x: number, corner: number): IAutoMovieMotionHumanArmGeometry.IFrameBodyItem => ({
      point: fixture.point(x),
      part,
      corner,
      bone,
    }),
  );
  const placed: IAutoMovieMotionHumanArmGeometry.IPlaced = preparePlaceHumanArm(
    arm,
  )(frame)(fixture.rest(arm));
  const colliders: IPlacedHumanArmColliders =
    preparePlacedHumanArmColliders(frame)(placed);
  const context: IHumanArmTrajectoryModelContext = fixture.context(
    [arm],
    [[frame]],
    [0],
    true,
  );
  let solids: number = 0;
  const reads: IPlacedHumanArmColliders = {
    ...colliders,
    solid: (index: number): ReturnType<typeof colliders.solid> => {
      ++solids;
      return colliders.solid(index);
    },
  };
  for (const rest of [true, false]) {
    solids = 0;
    const pairs: IHumanArmTrajectoryOverlapEmbedded[] =
      prepareEmbedded(
        { ...context, lying: (): boolean => rest },
        0,
        0,
      )(0)(placed, undefined, reads);
    assert.deepStrictEqual(solids, rest ? 0 : 1, "cluster solid reads");
    assert.deepStrictEqual(pairs.map(({ corner, rested }) => [corner, rested]), [[0, rest]], "the first of the equally deep corners retains the pair");
    assert.ok(nclose(pairs[0]!.short, 1000 / 64, GAP_ROUNDING_MM), "the cluster keeps its signed corner depth");
  }
}
