import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineBoneIndex, AutoMovieEngineVector3, AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieMotionError, IAutoMovieResult, IAutoMovieHumanLimbGoal, IAutoMovieMotionHumanBody, IAutoMovieMotionHumanPosture, IAutoMoviePose, IAutoMovieResolvedBones, IAutoMovieSeededChainFit, IAutoMovieVector3, IAutoMovieResolvedBone, IAutoMovieSwivelNear } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { prepareReadHumanLimbSeed } from "../body-kinematics/prepareReadHumanLimbSeed";
import { prepareResolveHumanPosture } from "../body-kinematics/prepareResolveHumanPosture";
import { prepareFitHumanLimb } from "./prepareFitHumanLimb";

import {
  prepareStandPosture,
} from "../locomotion/prepareStandPosture";
import { prepareApplyHumanLimbFit } from "../limb-chain-placement/prepareApplyHumanLimbFit";
import { nclose } from "@automovie/config";
import {
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanEveryday,
  AutoMovieMotionHumanPerformance,
} from "../../index";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { mirrorHumanLimbGoal } from "../bone-symmetry/mirrorHumanLimbGoal";
import { mirrorHumanPose } from "../bone-symmetry/mirrorHumanPose";
import { prepareFitted as humanLimbPairPrepareFitted } from "../body-kinematics/human-limb-pair/prepareFitted";
import { readMotionFinding } from "../test/motions/readMotionFinding";

test("both limb fit frames report all independent invalid fields at the requested second", async (): Promise<void> => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const pose: IAutoMoviePose = prepareResolveHumanPosture(body)(
    prepareStandPosture(body)({ x: 0, y: 0, z: 0 }, 0),
  ).pose;
  const goal: IAutoMovieHumanLimbGoal = {
    point: { x: NaN, y: 1, z: 0 },
    bend: { x: 1, y: Infinity, z: 0 },
    rotation: { x: 0, y: 0, z: NaN, w: 1 },
    contact: { x: 0, y: 0, z: -Infinity },
    reach: "exact",
  };
  const film: number = 7.125;
  for (const result of [
    prepareFitHumanLimb(body, "leftArm")(pose, goal, [], undefined, undefined, film),
    prepareApplyHumanLimbFit(body, "leftArm")(pose, goal, [], undefined, undefined, false, undefined, film),
  ]) {
    assert.equal(result.success, false);
    assert.equal(result.value, null);
    assert.deepEqual(result.errors.map((error: IAutoMovieMotionError): string => error.path), [
      "leftArm.point", "leftArm.bend", "leftArm.rotation", "leftArm.contact",
    ]);
    for (const error of result.errors) {
      assert.equal(error.kind, "parameter");
      assert.equal(error.severity, "error");
      assert.equal(error.location?.filmTime, film);
      assert.ok(error.fix.length > 0);
    }
  }
});

/**
 * How near a fitted hand lies to its goal, metres: a millimetre, the goal
 * tolerance an arm's plan is solved to (`HUMAN_ARM_TRAJECTORY_TOLERANCE`).
 */
const REACH: number = 1e-3;

// Legacy test_motions_posture_limb_fit 2: on the average man standing with his
// arms down, the left hand's goal is its own place moved 0.15 m up and 0.2 m
// forward.
describe("prepareFitHumanLimb", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const standing: IAutoMovieMotionHumanPosture = {
    root: { x: 0, y: body.measure.hipHeight, z: 0 },
    yaw: 0,
    pitch: 0,
    roll: 0,
    joints: {},
    limbs: {},
  };
  const pose: IAutoMoviePose = prepareResolveHumanPosture(body)(standing).pose;
  const bones: IAutoMovieResolvedBones = body.poseResolution.resolveMap(pose);
  const rest: IAutoMovieVector3 = bones[AutoMovieEngineBoneIndex.leftHand]!.worldPosition;
  const elbow: IAutoMovieVector3 = bones[AutoMovieEngineBoneIndex.leftLowerArm]!.worldPosition;
  const goal: IAutoMovieHumanLimbGoal = {
    point: { x: rest.x, y: rest.y + 0.15, z: rest.z + 0.2 },
    bend: { x: elbow.x + 0.1, y: elbow.y, z: elbow.z - 0.1 },
  };

  test("puts the hand on its goal within a millimetre and leaves a seed", () => {
    const fitted: IAutoMovieSeededChainFit = requireMotionValue(prepareFitHumanLimb(body, "leftArm")(pose, goal, [
      "left",
      "right",
    ]));
    const hand: IAutoMovieVector3 =
      body.poseResolution.resolveMap(fitted.pose)[AutoMovieEngineBoneIndex.leftHand]!.worldPosition;
    assert.ok(Math.hypot(hand.x - goal.point.x, hand.y - goal.point.y, hand.z - goal.point.z) <= REACH);
    assert.notEqual(prepareReadHumanLimbSeed(body, "leftArm")(fitted.pose), null);
  });
});

/**
 * A limb goal that misses a required field, or places the limb by a number that
 * is not finite, is refused at the limb fit's door with the limb and the field
 * named, instead of reaching the solver (where a NaN made the engine's rotation
 * recovery recurse until the stack overflowed).
 *
 * The stored average man stands at the origin; his right arm is fitted onto the
 * goal its resting wrist and elbow give, and onto copies of that goal with one
 * field broken, through both doors of the fit (`applyHumanLimbFit` and
 * `fitHumanLimb`).
 *
 * Scenarios:
 *
 * 1. The resting goal fits through both doors.
 * 2. A NaN point coordinate, an infinite rotation component, a NaN contact
 *    coordinate and a missing bend are each refused through both doors as
 *    `parameter` on `rightArm.point`, `rightArm.rotation`, `rightArm.contact`
 *    and `rightArm.bend`.
 */
describe("prepareFitHumanLimb admission", () => {
  test("refuses a goal with a missing field or a non-finite number at both fit doors", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const pose: IAutoMoviePose = prepareResolveHumanPosture(body)(
      prepareStandPosture(body)({ x: 0, y: 0, z: 0 }, 0),
    ).pose;
    const bones = body.poseResolution.resolveMap(pose);
    const resting: IAutoMovieHumanLimbGoal = {
      point: bones[AutoMovieEngineBoneIndex.rightHand]!.worldPosition,
      bend: bones[AutoMovieEngineBoneIndex.rightLowerArm]!.worldPosition,
      rotation: bones[AutoMovieEngineBoneIndex.rightHand]!.worldRotation,
    };
    type Reading = IAutoMovieResult<IAutoMovieSeededChainFit, IAutoMovieMotionError, null>;
    const doors: ((goal: IAutoMovieHumanLimbGoal) => Reading)[] = [
      (goal: IAutoMovieHumanLimbGoal): Reading => prepareApplyHumanLimbFit(body, "rightArm")(pose, goal, []),
      (goal: IAutoMovieHumanLimbGoal): Reading => prepareFitHumanLimb(body, "rightArm")(pose, goal, []),
    ];

    // 1. A finite goal fits.
    for (const door of doors) assert.ok(requireMotionValue(door(resting)).pose, "the resting goal fits through both doors");

    // 2. Broken goals are refused, the field named.
    const broken: [string, IAutoMovieHumanLimbGoal][] = [
      ["point", { ...resting, point: { ...resting.point, x: Number.NaN } }],
      [
        "rotation",
        { ...resting, rotation: { ...resting.rotation!, w: Infinity } },
      ],
      ["contact", { ...resting, contact: { x: 0, y: Number.NaN, z: 0 } }],
      [
        "bend",
        { ...resting, bend: undefined } as unknown as IAutoMovieHumanLimbGoal,
      ],
    ];
    for (const [field, goal] of broken)
      for (const [d, door] of doors.entries()) {
        const result: Reading = door(goal);
        const finding: IAutoMovieMotionError = readMotionFinding(result);
        assert.equal(result.value, null);
        assert.equal(finding.kind, "parameter");
        assert.deepStrictEqual(finding.axis, `rightArm.${field}`, `door ${d} refuses the broken ${field}`);
      }
  });
});

/**
 * A limb goal states what it promises when the limb cannot reach its point
 * (`IAutoMovieHumanLimbGoal.reach`): an exact goal past the limb's reach is
 * refused with its shortfall, and a goal that reaches toward its point is
 * fitted short of it.
 *
 * The stored average man stands at the origin. His right arm's reach is its two
 * segments, shoulder to elbow and elbow to wrist; a goal lies straight ahead of
 * the shoulder, either 0.1 m past that reach or 0.1 m within it, and is fitted
 * through both doors of the fit (`applyHumanLimbFit` and `fitHumanLimb`).
 *
 * Scenarios:
 *
 * 1. The exact goal 0.1 m past reach is refused as `reach` on `rightArm.point`,
 *    its value the shortfall, 100 mm (to 0.5 mm).
 * 2. The same point reaching `toward`, or with no `reach`, is fitted: the wrist
 *    stops within the arm's reach (1 mm), short of the point.
 * 3. An exact goal 0.1 m within reach is fitted, its wrist on the point (1 mm).
 */
describe("prepareFitHumanLimb reach", () => {
  test("refuses an exact goal past reach by its shortfall and fits a reaching goal short", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const pose: IAutoMoviePose = prepareResolveHumanPosture(body)(
      prepareStandPosture(body)({ x: 0, y: 0, z: 0 }, 0),
    ).pose;
    const bones = body.poseResolution.resolveMap(pose);
    const shoulder: IAutoMovieVector3 =
      bones[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition;
    const length: number =
      AutoMovieEngineVector3.distance(
        shoulder,
        bones[AutoMovieEngineBoneIndex.rightLowerArm]!.worldPosition,
      ) +
      AutoMovieEngineVector3.distance(
        bones[AutoMovieEngineBoneIndex.rightLowerArm]!.worldPosition,
        bones[AutoMovieEngineBoneIndex.rightHand]!.worldPosition,
      );
    function ahead(distance: number): IAutoMovieVector3 {
      return { x: shoulder.x, y: shoulder.y, z: shoulder.z + distance };
    }
    function goal(
      distance: number,
      reach?: IAutoMovieHumanLimbGoal["reach"],
    ): IAutoMovieHumanLimbGoal {
      return {
        point: ahead(distance),
        bend: { x: shoulder.x - 0.3, y: shoulder.y - 0.3, z: shoulder.z },
        ...(reach === undefined ? {} : { reach }),
      };
    }
    type Reading = IAutoMovieResult<IAutoMovieSeededChainFit, IAutoMovieMotionError, null>;
    const doors: ((goal: IAutoMovieHumanLimbGoal) => Reading)[] = [
      (goal: IAutoMovieHumanLimbGoal): Reading => prepareApplyHumanLimbFit(body, "rightArm")(pose, goal, []),
      (goal: IAutoMovieHumanLimbGoal): Reading => prepareFitHumanLimb(body, "rightArm")(pose, goal, []),
    ];
    function wrist(fit: IAutoMovieSeededChainFit): IAutoMovieVector3 {
      return body.poseResolution.resolveMap(fit.pose)[
        AutoMovieEngineBoneIndex.rightHand
      ]!.worldPosition;
    }

    // 1. Exact past reach: refused with its shortfall.
    for (const [d, door] of doors.entries()) {
      const result: Reading = door(goal(length + 0.1, "exact"));
      const refused: IAutoMovieMotionError = readMotionFinding(result);
      assert.equal(result.value, null);
      assert.ok(refused.kind === "reach" &&
          refused.axis === "rightArm.point" &&
          typeof refused.value === "number" &&
          nclose(refused.value, 100, 0.5), `door ${d} refuses the exact goal past reach with its shortfall`);
    }

    // 2. Toward, or unmarked: fitted short of the point.
    for (const reach of ["toward", undefined] as const)
      for (const [d, door] of doors.entries()) {
        const at: IAutoMovieVector3 = wrist(requireMotionValue(door(goal(length + 0.1, reach))));
        assert.ok(AutoMovieEngineVector3.distance(shoulder, at) <= length + 0.001, `door ${d} fits the ${reach ?? "unmarked"} goal within the arm's reach`);
      }

    // 3. Exact within reach: on the point.
    for (const [d, door] of doors.entries())
      assert.ok(AutoMovieEngineVector3.distance(
          wrist(requireMotionValue(door(goal(length - 0.1, "exact")))),
          ahead(length - 0.1),
        ) <= 0.001, `door ${d} fits the exact goal within reach on its point`);
  });
});

/**
 * Continued limb fits follow the constraints their own chain uses.
 *
 * Scenarios:
 *
 * 1. Fit both ankles around a small interval and measure their velocity.
 * 2. Fit a wrist cold, refuse its disconnected continuation, and check the
 *    reported side in both single-arm and paired fits of a pose and its
 *    mirror.
 * 3. Continue a hand turn no elbow path takes, whose cold fit misses it, with the
 *    hand on its point and the turn giving way, and refuse one another elbow
 *    path takes, whose cold fit meets it.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Covers mirrored free-leg continuity and a disconnected wrist branch in single-arm and paired fits.
 * @evidence contracts/development/testing.md#behavioral-verification Fits both ankles across a time interval, compares the cold wrist with the continued refusal, and checks its structured and textual arm labels through both reflection boundaries.
 * @evidence contracts/development/testing.md#independent-expectations Each ankle moves upward at 1 m/s within 1e-6. The cold wrist reaches its goal while the continued wrist refuses. Reflecting the input arm also reflects the refusal's arm label.
 */
describe("prepareFitHumanLimb continuation", () => {
  /** A shifted hip swivel interval still admits the mirrored free-leg targets. */
  function legs(body: IAutoMovieMotionHumanBody, pose: IAutoMoviePose): void {
    const bones = body.poseResolution.resolveMap(pose);
    const foot = bones[AutoMovieEngineBoneIndex.rightFoot]!;
    const quiet: IAutoMovieSeededChainFit = requireMotionValue(prepareFitHumanLimb(body, "rightLeg")(
      pose,
      {
        point: foot.worldPosition,
        bend: bones[AutoMovieEngineBoneIndex.rightLowerLeg]!.worldPosition,
        rotation: foot.worldRotation,
      },
      [],
    ));
    const hip: IAutoMovieVector3 =
      bones[AutoMovieEngineBoneIndex.rightUpperLeg]!.worldPosition;
    const start: IAutoMovieHumanLimbGoal = {
      point: AutoMovieEngineVector3.add(hip, { x: 0.55, y: -0.55, z: -0.15 }),
      bend: AutoMovieEngineVector3.add(hip, { x: 0, y: -0.4, z: 1 }),
      rotation: body.poseResolution.resolveMap(quiet.pose)[
        AutoMovieEngineBoneIndex.rightFoot
      ]!.worldRotation,
    };
    const interval: number = 0.0001;
    for (const side of ["right", "left"] as const) {
      const limb = `${side}Leg` as const;
      const end = `${side}Foot` as const;
      const goal = side === "right" ? start : mirrorHumanLimbGoal(start);
      const previous: IAutoMovieSeededChainFit = requireMotionValue(prepareFitHumanLimb(body, limb)(pose, goal, []));
      const prior = previous.seed!;
      const held = body.poseResolution.resolveMap(previous.pose)[
        AutoMovieEngineBoneIndex[end]
      ]!.worldRotation;
      function sample(height: number): IAutoMovieResolvedBone {
        const point = AutoMovieEngineVector3.add(goal.point, {
          x: 0,
          y: height,
          z: 0,
        });
        const cold: IAutoMovieSeededChainFit = requireMotionValue(prepareFitHumanLimb(body, limb)(
          pose,
          { ...goal, point, rotation: held },
          [],
        ));
        const rotation = body.poseResolution.resolveMap(cold.pose)[
          AutoMovieEngineBoneIndex[end]
        ]!.worldRotation;
        const fitted: IAutoMovieSeededChainFit = requireMotionValue(prepareFitHumanLimb(body, limb)(
          pose,
          { ...goal, point, rotation },
          [],
          undefined,
          { ...prior, tolerance: 0.0001 },
        ));
        const shown = body.poseResolution.resolveMap(fitted.pose)[
          AutoMovieEngineBoneIndex[end]
        ]!;
        const miss: number = AutoMovieEngineVector3.distance(shown.worldPosition, point);
        const angle: number = AutoMovieEngineQuaternion.angle(shown.worldRotation, rotation);
        assert.ok(fitted.seed?.vanished === true &&
            fitted.seed.branch === prior.branch &&
            miss <= 1e-6 && angle <= 1e-6,
          `${limb} keeps its branch and meets the admitted ankle target at ${height} m: ${JSON.stringify({ prior, seed: fitted.seed, miss, angle })}`);
        return shown;
      }
      const before = sample(0.055 - interval);
      const after = sample(0.055 + interval);
      const velocity = AutoMovieEngineVector3.scale(
        AutoMovieEngineVector3.subtract(
          after.worldPosition,
          before.worldPosition,
        ),
        1 / (2 * interval),
      );
      assert.ok(AutoMovieEngineVector3.distance(velocity, { x: 0, y: 1, z: 0 }) <= 1e-6, `${limb} keeps the ankle's 1 m/s upward velocity`);
    }
  }

  /** An arm's continued fit still refuses the disconnected wrist turn. */
  function arm(body: IAutoMovieMotionHumanBody, pose: IAutoMoviePose): void {
    function goal(
      flexion: number,
      abduction: number,
      twist: number,
    ): IAutoMovieHumanLimbGoal {
      const controlled = ["rightUpperArm", "rightLowerArm", "rightHand"];
      const bones = body.poseResolution.resolveMap({
        ...pose,
        joints: [
          ...pose.joints.filter((joint) => !controlled.includes(joint.bone)),
          { bone: "rightUpperArm", flexion, abduction, twist: 0 },
          { bone: "rightLowerArm", flexion: 150, abduction: 0, twist },
          { bone: "rightHand", flexion: 0, abduction: 0, twist: 0 },
        ],
      });
      const hand = bones[AutoMovieEngineBoneIndex.rightHand]!;
      return {
        point: hand.worldPosition,
        bend: bones[AutoMovieEngineBoneIndex.rightLowerArm]!.worldPosition,
        rotation: hand.worldRotation,
      };
    }
    const first: IAutoMovieSeededChainFit = requireMotionValue(prepareFitHumanLimb(body, "rightArm")(
      pose,
      goal(145, 110, 0),
      [],
    ));
    const next = goal(-20, 0, -80);
    const cold: IAutoMovieSeededChainFit = requireMotionValue(prepareFitHumanLimb(body, "rightArm")(pose, next, []));
    const hand = body.poseResolution.resolveMap(cold.pose)[
      AutoMovieEngineBoneIndex.rightHand
    ]!;
    const near: IAutoMovieSwivelNear = { ...first.seed!, tolerance: 0.0001 };
    assert.ok(first.seed?.admitted !== undefined &&
        cold.seed?.admitted !== undefined &&
        AutoMovieEngineVector3.distance(hand.worldPosition, next.point) <=
          0.001 &&
        AutoMovieEngineQuaternion.angle(hand.worldRotation, next.rotation!) <=
          Math.PI / 180, "the arm reaches the next hand turn cold");
    assert.ok(refused((): IAutoMovieResult<unknown, IAutoMovieMotionError, null> =>
        prepareFitHumanLimb(body, "rightArm")(pose, next, [], undefined, near),
      ) === "rightArm", "the arm's earlier wrist arc cannot continue to that turn");

    function refused(fit: () => IAutoMovieResult<unknown, IAutoMovieMotionError, null>): "leftArm" | "rightArm" {
      const result: ReturnType<typeof fit> = fit();
      const finding: IAutoMovieMotionError = readMotionFinding(result);
      assert.equal(result.value, null);
      assert.equal(finding.kind, "reach");
      assert.equal(finding.axis, "rotation");
      assert.ok(finding.value === "leftArm" || finding.value === "rightArm");
      assert.ok(finding.reason.includes(finding.value));
      return finding.value;
    }
    const image: IAutoMoviePose = mirrorHumanPose(pose);
    const reflected: IAutoMovieHumanLimbGoal = mirrorHumanLimbGoal(next);
    const bones = body.poseResolution.resolveMap(pose);
    const other: IAutoMovieHumanLimbGoal = {
      point: bones[AutoMovieEngineBoneIndex.leftHand]!.worldPosition,
      bend: bones[AutoMovieEngineBoneIndex.leftLowerArm]!.worldPosition,
    };
    assert.deepStrictEqual([
        refused((): IAutoMovieResult<unknown, IAutoMovieMotionError, null> =>
          prepareFitHumanLimb(body, "rightArm")(pose, next, [], undefined, near),
        ),
        refused((): IAutoMovieResult<unknown, IAutoMovieMotionError, null> =>
          prepareFitHumanLimb(body, "leftArm")(
            image,
            reflected,
            [],
            undefined,
            near,
          ),
        ),
        refused((): IAutoMovieResult<unknown, IAutoMovieMotionError, null> =>
          humanLimbPairPrepareFitted(body)(
            pose,
            { left: other, right: next },
            { right: near },
          ),
        ),
        refused((): IAutoMovieResult<unknown, IAutoMovieMotionError, null> =>
          humanLimbPairPrepareFitted(body)(
            image,
            { left: reflected, right: mirrorHumanLimbGoal(other) },
            { left: near },
          ),
        ),
      ], ["rightArm", "leftArm", "rightArm", "leftArm"], "each refusal reports the arm in the caller's pose");
  }

  /**
   * An arm's continued fit tells a hand turn no elbow path takes from one that
   * another elbow path takes (`IAutoMovieSwivelSeed.unreached`): the cold fit of
   * the first misses the turn and the continued arm gives way on its own seed,
   * the cold fit of the second meets it and the continued arm refuses the jump.
   * Guards the refusal of a turn no path takes, which stopped a sheathing hand
   * 1.6 degrees short of its turn.
   */
  function unreachable(
    body: IAutoMovieMotionHumanBody,
    pose: IAutoMoviePose,
  ): void {
    function goal(
      flexion: number,
      abduction: number,
      elbow: number,
      axis: IAutoMovieVector3,
      turn: number,
    ): IAutoMovieHumanLimbGoal {
      const controlled = ["rightUpperArm", "rightLowerArm", "rightHand"];
      const bones = body.poseResolution.resolveMap({
        ...pose,
        joints: [
          ...pose.joints.filter((joint) => !controlled.includes(joint.bone)),
          { bone: "rightUpperArm", flexion, abduction, twist: 0 },
          { bone: "rightLowerArm", flexion: elbow, abduction: 0, twist: 0 },
          { bone: "rightHand", flexion: 0, abduction: 0, twist: 0 },
        ],
      });
      const hand = bones[AutoMovieEngineBoneIndex.rightHand]!;
      return {
        point: hand.worldPosition,
        bend: bones[AutoMovieEngineBoneIndex.rightLowerArm]!.worldPosition,
        rotation: AutoMovieEngineQuaternion.multiply(
          hand.worldRotation,
          AutoMovieEngineQuaternion.prepareAxisAngle(axis)(turn),
        ),
      };
    }
    function read(
      flexion: number,
      abduction: number,
      elbow: number,
      axis: IAutoMovieVector3,
      turn: number,
    ): {
      miss: number;
      asked: IAutoMovieHumanLimbGoal;
      continued: () => ReturnType<ReturnType<typeof prepareFitHumanLimb>>;
    } {
      const first: IAutoMovieSeededChainFit = requireMotionValue(prepareFitHumanLimb(body, "rightArm")(
        pose,
        goal(flexion, abduction, elbow, axis, 0),
        [],
      ));
      const asked = goal(flexion, abduction, elbow, axis, turn);
      const cold: IAutoMovieSeededChainFit = requireMotionValue(prepareFitHumanLimb(body, "rightArm")(pose, asked, []));
      return {
        miss: AutoMovieEngineQuaternion.angle(
          body.poseResolution.resolveMap(cold.pose)[
            AutoMovieEngineBoneIndex.rightHand
          ]!.worldRotation,
          asked.rotation!,
        ),
        asked,
        continued: (): ReturnType<ReturnType<typeof prepareFitHumanLimb>> =>
          prepareFitHumanLimb(body, "rightArm")(pose, asked, [], undefined, {
            ...first.seed!,
            tolerance: 0.0001,
          }),
      };
    }
    // No elbow path takes the turn: the arm continues on its own seed, the
    // hand on its point and the turn giving way.
    const none = read(0, 10, 90, { x: 0, y: 1, z: 0 }, -90);
    const given: IAutoMovieSeededChainFit = requireMotionValue(none.continued());
    assert.ok(none.miss > (10 * Math.PI) / 180 &&
        given.seed?.vanished === true &&
        given.seed.unreached === true &&
        AutoMovieEngineVector3.distance(
          body.poseResolution.resolveMap(given.pose)[
            AutoMovieEngineBoneIndex.rightHand
          ]!.worldPosition,
          none.asked.point,
        ) <= 0.001, "a turn no elbow path takes gives way on the continued arm");
    // Another elbow path takes the turn: the continued arm refuses the jump.
    const other = read(60, 20, 10, { x: 1, y: 0, z: 0 }, 180);
    const declined: ReturnType<typeof other.continued> = other.continued();
    const finding: IAutoMovieMotionError = readMotionFinding(declined);
    assert.equal(declined.value, null);
    assert.equal(finding.kind, "reach");
    assert.equal(finding.axis, "rotation");
    const jumped: string = finding.reason;
    assert.ok(other.miss <= 1e-6 &&
        jumped.includes("the next lies on another elbow path"), "a turn on another elbow path refuses");
  }

  test("continues a limb fit within its own chain's constraints and refuses a disconnected path", async () => {
    const body = await humanFixtureBody("m-average");
    const performance = new AutoMovieMotionHumanPerformance({
      seed: "leg-witness",
      performers: [
        {
          subject: "a",
          body,
          at: { x: 0, y: 0, z: 0 },
          yaw: 0,
          proficiency: { type: "level", level: "trained" },
        },
      ],
      composition: AutoMovieMotionHumanChain.subject("a").play({
        name: "stand",
        template: AutoMovieMotionHumanEveryday.stand,
        params: { hold: 1 },
      }).node,
    });
    const pose = performance.pose("a")(0);
    arm(body, pose);
    unreachable(body, pose);
    legs(body, pose);
  });
});
