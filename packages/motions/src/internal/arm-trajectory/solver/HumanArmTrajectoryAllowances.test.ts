import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanArmGeometry,
  IAutoMovieMotionHumanAuditTangleModel,
  IAutoMoviePhysicalShape,
  IAutoMovieQuaternion,
} from "@automovie/interface";

import { HUMAN_ARM_SURFACE_PROBE } from "../../arm-contact/surface/HUMAN_ARM_SURFACE_PROBE";
import { HUMAN_ARM_TRAJECTORY_DEPTH } from "../../body-kinematics/HUMAN_ARM_TRAJECTORY_DEPTH";
import { ZERO } from "../../reference-frames/ZERO";
import type { IRest } from "../human-arm-trajectory-model/IRest";
import type { ISite } from "../human-arm-trajectory-model/ISite";
import type { IHumanArmTrajectoryContextProblem } from "../kinematics/IHumanArmTrajectoryContextProblem";
import type { IHumanArmTrajectoryWaypoint } from "../kinematics/IHumanArmTrajectoryWaypoint";
import { HumanArmTrajectoryAllowances } from "./HumanArmTrajectoryAllowances";
import type { IHumanArmTrajectoryAllowancesScope } from "./IHumanArmTrajectoryAllowancesScope";

const ID: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };
const SKIN: number = HUMAN_ARM_TRAJECTORY_DEPTH;

function sphereShape(id: string): IAutoMoviePhysicalShape {
  return {
    id,
    kind: "sphere",
    material: "skin",
    radius: 0.05,
    transform: { position: ZERO, rotation: ID },
  };
}

function makeShape(
  bone: IAutoMovieMotionHumanArmGeometry.Segment,
  part: number,
  id: string,
): IAutoMovieMotionHumanArmGeometry.IShape {
  return {
    bone,
    part,
    pose: { position: ZERO, rotation: ID },
    shape: sphereShape(id),
    centre: ZERO,
    radius: 0.05,
  };
}

function makeProbe(
  owner: "upper" | "lower" | "hand",
  bone: AutoMovieHumanoidBone,
  segment: number,
  corner: number,
): IAutoMovieMotionHumanArmGeometry.IFrameProbe {
  return { point: ZERO, owner, bone, segment, corner };
}

function makeModel(): IAutoMovieMotionHumanAuditTangleModel.IModel {
  // 3 model parts: 0=chest, 1=leftLowerArm, 2=rightLowerArm.
  // baseline[i * 3 + j] holds corner reference depths for part i in part j.
  const emptyPart = (bone: AutoMovieHumanoidBone): IAutoMovieMotionHumanAuditTangleModel.IPart => ({
    bone,
    shapes: [],
    probes: [ZERO, ZERO],
    surface: 2,
    centre: ZERO,
    radius: 0.1,
    extent: 0.1,
    offset: 0,
  });
  const baseline: Float64Array[] = Array.from({ length: 9 }, () => Float64Array.of(0, 0));
  // Part 1 (leftLowerArm) corners in part 0 (chest): corner 0 -> 0.011, corner 1 -> 0.022.
  baseline[1 * 3 + 0] = Float64Array.of(0.011, 0.022);
  // Part 1 (leftLowerArm) corners in part 2 (rightLowerArm): corner 0 -> 0.007, corner 1 -> 0.014.
  baseline[1 * 3 + 2] = Float64Array.of(0.007, 0.014);
  // Part 2 (rightLowerArm) corners in part 0 (chest): corner 0 -> 0.005, corner 1 -> 0.009.
  baseline[2 * 3 + 0] = Float64Array.of(0.005, 0.009);
  // Part 0 (chest) corners in part 1 (leftLowerArm): corner 0 -> 0.013, corner 1 -> 0.019.
  baseline[0 * 3 + 1] = Float64Array.of(0.013, 0.019);
  // Part 0 (chest) corners in part 2 (rightLowerArm): corner 0 -> 0.004, corner 1 -> 0.008.
  baseline[0 * 3 + 2] = Float64Array.of(0.004, 0.008);
  return {
    parts: [emptyPart("chest"), emptyPart("leftLowerArm"), emptyPart("rightLowerArm")],
    related: [
      [true, false, false],
      [false, true, false],
      [false, false, true],
    ],
    arms: { left: [false, true, false], right: [false, false, true] },
    rest: [],
    stance: [],
    baseline,
  };
}

function makeFrame(opts: {
  surface: IAutoMovieMotionHumanArmGeometry.IFrameProbe[];
  shapes: IAutoMovieMotionHumanArmGeometry.IShape[];
  resting?: readonly number[];
  colliders?: IAutoMovieMotionHumanArmGeometry.IFrameCollider[];
  body?: IAutoMovieMotionHumanArmGeometry.IFrameBodyItem[];
}): IAutoMovieMotionHumanArmGeometry.IFrame {
  const b: IAutoMovieMotionHumanArmGeometry.IFrameBoundsEntry = {
    centre: ZERO,
    radius: 0.1,
  };
  return {
    reach: { upper: 0.3, lower: 0.3, hand: 0.2 },
    parent: { position: ZERO, rotation: ID },
    tip: ZERO,
    surface: opts.surface,
    bounds: { upper: b, lower: b, hand: b },
    related: [],
    resting: opts.resting ?? [],
    colliders: opts.colliders ?? [],
    shapes: opts.shapes,
    body: opts.body ?? [],
  };
}

function makeWaypoint(
  frames: IAutoMovieMotionHumanArmGeometry.IFrame[],
  colliders: IAutoMovieMotionHumanArmGeometry.IShape[][],
  sites: (ISite | undefined)[],
): IHumanArmTrajectoryWaypoint {
  const placed: IAutoMovieMotionHumanArmGeometry.IPlaced = {
    probes: [],
    shoulder: ZERO,
    elbow: ZERO,
    upper: ID,
    lower: ID,
    wrist: ZERO,
    hand: ID,
  };
  return {
    frames,
    sites,
    placed: frames.map(() => placed),
    colliders,
    touched: frames.map(() => -1),
    heights: frames.map(() => undefined),
    normals: frames.map(() => undefined),
    reachable: frames.map(() => []),
  };
}

function makeScope(
  points: IHumanArmTrajectoryWaypoint[],
  leftRests?: readonly IRest[],
  rightRests?: readonly IRest[],
): IHumanArmTrajectoryAllowancesScope {
  const model = makeModel();
  const times: number[] = points.map((_, i) => i * 0.5);
  const frames: IAutoMovieMotionHumanArmGeometry.IFrame[][] = [
    points.map((pt) => pt.frames[0]!),
    points.map((pt) => pt.frames[1]!),
  ];
  const sites: (ISite | undefined)[][] = [
    points.map((pt) => pt.sites[0]),
    points.map((pt) => pt.sites[1]),
  ];
  const problem = {
    times,
    arms: [
      { side: "left", sites: sites[0]!, rests: leftRests },
      { side: "right", sites: sites[1]!, rests: rightRests },
    ],
  } as unknown as IHumanArmTrajectoryContextProblem;
  return {
    problem,
    setups: [],
    model,
    points,
    frames,
    sites,
  };
}

describe("HumanArmTrajectoryAllowances", () => {
  test("preserves non-square flat strides, reuses identical waypoint layouts and invalidates when part, resting, surface or body layouts change", () => {
    // 3 surface probes (non-square against 2 frame shapes and 1 opposing collider):
    // probe0 = upper (external segment 5), probe1 = lower (part 1, corner 0), probe2 = lower (part 1, corner 1).
    const surfaceA: IAutoMovieMotionHumanArmGeometry.IFrameProbe[] = [
      makeProbe("upper", "leftUpperArm", 5, 0),
      makeProbe("lower", "leftLowerArm", 1, 0),
      makeProbe("lower", "leftLowerArm", 1, 1),
    ];
    // Changed surface for waypoint 2: swaps corner indices on lower arm.
    const surfaceB: IAutoMovieMotionHumanArmGeometry.IFrameProbe[] = [
      makeProbe("upper", "leftUpperArm", 5, 0),
      makeProbe("lower", "leftLowerArm", 1, 1),
      makeProbe("lower", "leftLowerArm", 1, 0),
    ];
    const rightSurface: IAutoMovieMotionHumanArmGeometry.IFrameProbe[] = [
      makeProbe("lower", "rightLowerArm", 2, 0),
    ];

    const shapesBase: IAutoMovieMotionHumanArmGeometry.IShape[] = [
      makeShape("chest", 0, "chest-s"),
      makeShape("prop:top", 4, "ext-s"),
    ];
    // Waypoint 2 marks external part 4 as resting (forearm gets 0 give instead of SKIN).
    const bodyBase: IAutoMovieMotionHumanArmGeometry.IFrameBodyItem[] = [
      { point: ZERO, part: 0, corner: 0, bone: "chest" },
      { point: ZERO, part: 0, corner: 1, bone: "chest" },
    ];
    const bodyChanged: IAutoMovieMotionHumanArmGeometry.IFrameBodyItem[] = [
      { point: ZERO, part: 0, corner: 1, bone: "chest" },
      { point: ZERO, part: 0, corner: 0, bone: "chest" },
    ];
    const leftCollider: IAutoMovieMotionHumanArmGeometry.IFrameCollider = {
      owner: "lower",
      bone: "leftLowerArm",
      part: 1,
      pose: { position: ZERO, rotation: ID },
      // Two shapes on the same collider test copyWithin across shape rows.
      shapes: [sphereShape("c0"), sphereShape("c1")],
    };

    const leftFrame0 = makeFrame({
      surface: surfaceA,
      shapes: shapesBase,
      resting: [],
      colliders: [leftCollider],
      body: bodyBase,
    });
    // Waypoint 1 has identical layout to waypoint 0 (triggers reuse fast paths).
    const leftFrame1 = makeFrame({
      surface: surfaceA.map((p) => ({ ...p })),
      shapes: shapesBase.map((s) => ({ ...s })),
      resting: [],
      colliders: [{ ...leftCollider }],
      body: bodyBase.map((b) => ({ ...b })),
    });
    // Waypoint 2 changes surface, resting and body layout (must invalidate reuse!).
    const leftFrame2 = makeFrame({
      surface: surfaceB,
      shapes: shapesBase,
      resting: [4],
      colliders: [leftCollider],
      body: bodyChanged,
    });
    const rightFrame = makeFrame({
      surface: rightSurface,
      shapes: [makeShape("chest", 0, "chest-r")],
    });

    const rightColliderPart2 = [makeShape("rightLowerArm", 2, "rl-col")];
    const rightColliderExt = [makeShape("prop:handle", 9, "ext-col")];

    const scope = makeScope([
      makeWaypoint([leftFrame0, rightFrame], [[], rightColliderPart2], [undefined, undefined]),
      makeWaypoint([leftFrame1, rightFrame], [[], rightColliderPart2], [undefined, undefined]),
      makeWaypoint([leftFrame2, rightFrame], [[], rightColliderExt], [undefined, undefined]),
    ]);

    const readers = HumanArmTrajectoryAllowances(scope);
    const p0: number = HUMAN_ARM_SURFACE_PROBE;
    const p1: number = HUMAN_ARM_SURFACE_PROBE + 1;
    const p2: number = HUMAN_ARM_SURFACE_PROBE + 2;

    // Waypoint 0 and reused waypoint 1 agree bit-identically across allowed, between, inside.
    for (const k of [0, 1]) {
      // Probe 0 (upper, external seg 5) vs shape 0 (chest) and shape 1 (ext): 0 - SKIN.
      assert.ok(Object.is(readers.allowed(0, k, p0, 0), -SKIN));
      assert.ok(Object.is(readers.allowed(0, k, p0, 1), -SKIN));
      // Probe 1 (lower, part 1 corner 0) vs shape 0 (chest part 0): -0.011 - SKIN.
      assert.ok(Object.is(readers.allowed(0, k, p1, 0), -0.011 - SKIN));
      assert.ok(Object.is(readers.allowed(0, k, p2, 0), -0.022 - SKIN));
      assert.ok(Object.is(readers.allowed(0, k, p1, 1), -SKIN));
      // Between: left lower arm probes vs rightLowerArm collider (part 2).
      assert.ok(Object.is(readers.between(0, k, p1, 0), -0.007 - SKIN));
      assert.ok(Object.is(readers.between(0, k, p2, 0), -0.014 - SKIN));
      // Inside: chest corners 0 and 1 inside both collider shapes (shape 0 and shape 1 via copyWithin).
      for (const shapeIdx of [0, 1]) {
        assert.ok(Object.is(readers.inside(0, k, 0, shapeIdx), -0.013 - SKIN));
        assert.ok(Object.is(readers.inside(0, k, 1, shapeIdx), -0.019 - SKIN));
      }
    }

    // Waypoint 2 invalidated all three reused tables:
    // - surfaceB swapped corners 0 and 1
    assert.ok(Object.is(readers.allowed(0, 2, p1, 0), -0.022 - SKIN));
    assert.ok(Object.is(readers.allowed(0, 2, p2, 0), -0.011 - SKIN));
    // - resting: [4] zeroes forearm give on shape 1 (part 4), leaving upper arm at -SKIN
    assert.ok(Object.is(readers.allowed(0, 2, p0, 1), -SKIN));
    assert.ok(Object.is(readers.allowed(0, 2, p1, 1), 0));
    assert.ok(Object.is(readers.allowed(0, 2, p2, 1), 0));
    // - between opposing collider switched to external part 9 (no model baseline -> -SKIN)
    assert.ok(Object.is(readers.between(0, 2, p1, 0), -SKIN));
    // - inside body corners swapped
    assert.ok(Object.is(readers.inside(0, 2, 0, 0), -0.019 - SKIN));
    assert.ok(Object.is(readers.inside(0, 2, 1, 1), -0.013 - SKIN));
  });

  test("enforces bilateral declared rests and prevents stale waypoint reuse when sites toggle", () => {
    const leftSurface = [makeProbe("lower", "leftLowerArm", 1, 0)];
    const rightSurface = [makeProbe("lower", "rightLowerArm", 2, 0)];
    const leftFrame = makeFrame({
      surface: leftSurface,
      shapes: [makeShape("chest", 0, "chest-s")],
    });
    const rightFrame = makeFrame({
      surface: rightSurface,
      shapes: [makeShape("chest", 0, "chest-r")],
    });
    const leftColliders = [makeShape("leftLowerArm", 1, "l-col")];
    const rightColliders = [makeShape("rightLowerArm", 2, "r-col")];
    const site = {} as ISite;

    // Left arm declares rests on chest and rightLowerArm.
    // Waypoint 0: no sites. Waypoint 1: both arms on hold sites (same frame geometry!).
    const scope = makeScope(
      [
        makeWaypoint([leftFrame, rightFrame], [leftColliders, rightColliders], [undefined, undefined]),
        makeWaypoint([leftFrame, rightFrame], [leftColliders, rightColliders], [site, site]),
      ],
      [
        { part: "lowerArm", on: "chest" },
        { part: "lowerArm", on: "rightLowerArm" },
      ],
    );

    const readers = HumanArmTrajectoryAllowances(scope);
    const p: number = HUMAN_ARM_SURFACE_PROBE;

    // Waypoint 0 (not on hold): rests inactive, full SKIN applies.
    assert.equal(readers.rested(0, 0, p, "chest"), false);
    assert.equal(readers.rested(1, 0, p, "leftLowerArm"), false);
    assert.equal(readers.lying(0, 0, "lowerArm", "chest"), false);
    assert.ok(Object.is(readers.allowed(0, 0, p, 0), -0.011 - SKIN));
    assert.ok(Object.is(readers.between(0, 0, p, 0), -0.007 - SKIN));

    // Waypoint 1 (on hold): declared rests active bilaterally -> zero give (0 instead of SKIN).
    assert.equal(readers.rested(0, 1, p, "chest"), true);
    assert.equal(readers.rested(0, 1, p, "rightLowerArm"), true);
    // Bilateral symmetry: right arm's lowerArm probe is also rested against leftLowerArm!
    assert.equal(readers.rested(1, 1, p, "leftLowerArm"), true);
    assert.equal(readers.lying(0, 1, "lowerArm", "chest"), true);
    assert.ok(Object.is(readers.allowed(0, 1, p, 0), -0.011));
    assert.ok(Object.is(readers.between(0, 1, p, 0), -0.007));
    // A declared cross-arm rest without a fitted witness adds no overlap.
    assert.equal(readers.grasped(0, 1, "lowerArm", "lowerArm", 0), 0);
    assert.equal(readers.grasped(0, 0, "lowerArm", "lowerArm", 0), 0);
  });
});
