import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineRigidTransform, AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanArmClearance,
  IAutoMovieMotionHumanArmGeometry,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanColliders,
  IAutoMoviePhysicalShapeBox,
  IAutoMoviePose,
  IAutoMovieVector3,
} from "@automovie/interface";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { prepareDecodeHumanArm } from "../arm-placement/prepareDecodeHumanArm";
import { preparePlaceHumanArm } from "../arm-placement/preparePlaceHumanArm";
import type { IContext } from "./human-arm-trajectory-model/IContext";
import { prepareDeepest } from "./human-arm-trajectory-pairs/prepareDeepest";
import { HUMAN_ARM_DIMENSIONS } from "./kinematics/HUMAN_ARM_DIMENSIONS";
import { prepareHumanArmSetup } from "./kinematics/prepareHumanArmSetup";
import { prepareHumanArmTrajectoryContext } from "./prepareHumanArmTrajectoryContext";
import { windowHumanArmTrajectoryContext } from "./kinematics/windowHumanArmTrajectoryContext";
import { syntheticArmPath } from "../test/motions/armPlanner/syntheticArmPath";
import type { IArm as IHumanArmTrajectoryArm } from "./human-arm-trajectory/IArm";
import { prepareHolds as humanArmSeedPrepareHolds } from "./clearance/human-arm-seed/prepareHolds";

const IDENTITY = { x: 0, y: 0, z: 0, w: 1 } as const;

function box(id: string, half: number): IAutoMoviePhysicalShapeBox {
  return {
    kind: "box",
    id,
    material: "leather",
    transform: { position: { x: 0, y: 0, z: 0 }, rotation: IDENTITY },
    halfExtents: { x: half, y: half, z: half },
  };
}

describe("prepareHumanArmTrajectoryContext", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const setup: IAutoMovieMotionHumanArmGeometry.ISetup = prepareHumanArmSetup(body, "right");
  const pose: IAutoMoviePose = { skeleton: body.skeleton.id, root: null, joints: [] };
  const coordinates: number[] = new Array<number>(HUMAN_ARM_DIMENSIONS).fill(0);
  coordinates[3] = 60;
  const rest: IAutoMovieMotionHumanArmClearance.IArm = prepareDecodeHumanArm(setup)(coordinates);
  const of = prepareHumanArmTrajectoryContext(body, ["right"]);
  function still(
    others: readonly IAutoMovieMotionHumanColliders.IPlaced[],
    carried?: IAutoMovieMotionHumanColliders.IFramed,
  ): IContext {
    return of({
      body,
      times: [0],
      bases: [{ pose, others }],
      arms: [{ side: "right", rest, sites: [undefined], ...(carried === undefined ? {} : { held: carried }) }],
      still: true,
    });
  }
  // A box held 0.3 m from the wrist across the hand's length (the wrist to
  // the fingertip, `IFrame.tip`), so no probe of the arm comes near it.
  const tip: IAutoMovieVector3 = still([]).frames[0]![0]!.tip;
  const across: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
    AutoMovieEngineVector3.cross(tip, { x: 0, y: 0, z: 1 }),
  );
  const held: IAutoMovieMotionHumanColliders.IFramed = {
    pose: { position: AutoMovieEngineVector3.scale(across, 0.3), rotation: IDENTITY },
    shapes: [box("shoe", 0.04)],
  };
  // Where the hand carries the box's centre at these coordinates.
  const bare: IContext = still([], held);
  const placed: IAutoMovieMotionHumanArmGeometry.IPlaced =
    preparePlaceHumanArm(setup)(bare.frames[0]![0]!)(coordinates);
  const centre: IAutoMovieVector3 = AutoMovieEngineRigidTransform.preparePoint({
    position: placed.wrist,
    rotation: placed.hand,
  })(held.pose.position);
  // Another body's sphere about the box, 0.08 m round, past the box's half
  // diagonal (0.04 √3 m) however the hand turns it.
  const obstacle: IAutoMovieMotionHumanColliders.IPlaced = {
    bone: "hips",
    pose: { position: centre, rotation: IDENTITY },
    shapes: [
      {
        kind: "sphere",
        id: "partner",
        material: "skin",
        transform: { position: { x: 0, y: 0, z: 0 }, rotation: IDENTITY },
        radius: 0.08,
      },
    ],
  };

  function obstructed(context: IContext): boolean {
    const frame: IAutoMovieMotionHumanArmGeometry.IFrame = context.frames[0]![0]!;
    const index: number = frame.shapes.findIndex((shape) => shape.shape === obstacle.shapes[0]);
    const arm = preparePlaceHumanArm(setup)(frame)(coordinates);
    return Array.from(prepareDeepest(context, 0)(0)(arm)).some(
      (pair) => pair.shape === index && pair.short > 0 && !pair.rested,
    );
  }

  test("an obstacle only the held object reaches is no obstruction of the bare arm", () => {
    assert.equal(obstructed(still([obstacle])), false);
  });

  test("the held object riding the hand is obstructed by it", () => {
    assert.equal(obstructed(still([obstacle], held)), true);
  });

  test("each arm's held object rides every frame of the problem", () => {
    const context: IContext = of({
      body,
      times: [0, 1, 2],
      bases: [0, 1, 2].map(() => ({ pose, others: [] })),
      arms: [{ side: "right", rest, sites: [undefined, undefined, undefined], held }],
    });
    for (const frame of context.frames[0]!)
      assert.deepStrictEqual(frame.colliders.at(-1)!.pose, held.pose);
  });
});

/**
 * When the law fixes the arm at the end of a hold, the last waypoint is a
 * boundary condition that the hold seed skips.
 *
 * The arm begins a hold at 1 s. An end arm with 100 degrees of elbow flexion
 * fixes the last waypoint even though the hold continues to that instant.
 *
 * Scenarios:
 *
 * 1. Without an end arm, the context leaves the last waypoint to be solved.
 * 2. With the end arm, the context fixes the last waypoint: closed, its fixed arm
 *    the end's coordinates.
 * 3. A window of that context ending on its last waypoint stays fixed there, and
 *    one ending earlier on the hold is left to be solved.
 * 4. The hold poses the seed solves include no pose at the fixed last waypoint.
 */
describe("prepareHumanArmTrajectoryContext end hold", () => {
  test("fixes the last waypoint an end arm closes and leaves it out of the hold seed", () => {
    const times = [0, 0.5, 1, 1.5, 2];
    const last = times.length - 1;
    const fixture = syntheticArmPath(times);
    const { rest } = fixture.problem.arms[0]!;
    const end = { ...rest, lower: [100, 0, -25] as const };
    const site = fixture.site(end);
    const arm: IHumanArmTrajectoryArm = {
      side: "right",
      rest,
      sites: [undefined, undefined, site, site, site],
    };
    const problem = { ...fixture.problem, arms: [arm] };
    const ended = { ...problem, arms: [{ ...arm, end }] };
    const of = prepareHumanArmTrajectoryContext(problem.body, ["right"]);
    const free = of(problem);
    assert.ok(free.open, "a hold to the end is solved at its last waypoint");
  
    const fixed = of(ended);
    const expected = fixture.coordinates(end);
    assert.ok(!fixed.open &&
        fixed.back[0]!.length === expected.length &&
        fixed.back[0]!.every((value, index) =>
          nclose(value, expected[index]!, 1e-12),
        ), "the end arm fixes the last waypoint");
  
    const ending = windowHumanArmTrajectoryContext(fixed, [1, 2, 3, 4], false);
    const inner = windowHumanArmTrajectoryContext(fixed, [0, 1, 2, 3], false);
    assert.deepStrictEqual([ending?.open, inner?.open], [false, true], "a window ending on the fixed waypoint stays fixed there");
  
    const seeded = [expected];
    const solved: ReturnType<ReturnType<typeof humanArmSeedPrepareHolds>> = humanArmSeedPrepareHolds(
      ended,
      fixed,
      [1, 1.5, 2],
      [seeded, seeded, seeded],
    )();
    assert.equal(solved.success, true);
    const holds: typeof solved.value = solved.value;
    assert.ok(holds[last - 1] === seeded, "the preceding hold keeps its supplied seed");
    assert.ok(holds[last] === undefined, "the seed solves no hold pose at the fixed last waypoint");
  });
});
