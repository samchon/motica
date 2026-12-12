import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
  AutoMovieEngineRomTolerance,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanArmAngles,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanColliders,
  IAutoMoviePhysicalSegment,
  IAutoMoviePhysicalShape,
  IAutoMoviePose,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieVector3,
  IAutoMovieMotionHumanArmGeometry,
  IAutoMovieMotionContactFreedom,
} from "@automovie/interface";
import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { prepareHumanArmAnglesAngles } from "../../arm-placement/prepareHumanArmAnglesAngles";
import { HUMAN_ARM_TRAJECTORY_TOLERANCE } from "../../body-kinematics/HUMAN_ARM_TRAJECTORY_TOLERANCE";
import { prepareResolveHumanPosture } from "../../body-kinematics/prepareResolveHumanPosture";
import type { IContext as IHumanArmTrajectoryModelContext } from "../human-arm-trajectory-model/IContext";
import type { IHumanArmTrajectoryContextProblem } from "../kinematics/IHumanArmTrajectoryContextProblem";
import { prepareHumanArmTrajectoryContext } from "../prepareHumanArmTrajectoryContext";
import { prepareHumanArmTrajectoryEvaluate } from "./prepareHumanArmTrajectoryEvaluate";
import { prepareHumanArmTrajectoryInvalid } from "./prepareHumanArmTrajectoryInvalid";
import { preparePlaceHumanArm } from "../../arm-placement/preparePlaceHumanArm";
import { armTrajectoryReading as fixture } from "../../test/motions/armTrajectoryReading";
import type { ISite as IHumanArmTrajectoryModelSite } from "../human-arm-trajectory-model/ISite";
import type { IEvaluation as IHumanArmTrajectoryModelEvaluation } from "../human-arm-trajectory-model/IEvaluation";
import { HUMAN_ARM_TRAJECTORY_ROTATION } from "../kinematics/HUMAN_ARM_TRAJECTORY_ROTATION";
import { preparePinnedHumanArmContact } from "../../arm-contact/preparePinnedHumanArmContact";

/** The resting shoulder's abduction, degrees: the upper arm held off the trunk. */
const ABDUCTION: number = 15;

/**
 * The box's half size, metres: smaller than a fingertip's spacing from the
 * next finger, so only the index distal reaches it.
 */
const HALF: number = 0.004;

/**
 * How far the fingertip sits inside the box, metres: past the planner's
 * millimetre, within a pad's yield (`PAD`).
 */
const SUNK: number = 0.002;

/** The depth the index pad is declared pressed to, metres: a pad's 1.83 mm yield. */
const PAD: number = 0.00183;

/**
 * The worst excess of the average man's hanging right arm, read still at rest,
 * with a small rigid box 2 mm over the tip of his right index distal phalanx,
 * along the phalanx and nowhere near any other part of the arm.
 */
async function prepareReadPressed(): Promise<(pressed?: readonly AutoMovieHumanoidBone[]) => number> {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const pose: IAutoMoviePose = prepareResolveHumanPosture(body)({
    root: { x: 0, y: body.measure.hipHeight, z: 0 },
    yaw: 0,
    pitch: 0,
    roll: 0,
    joints: { rightUpperArm: [0, ABDUCTION, 0] },
    limbs: {},
  }).pose;
  const rest: IAutoMovieMotionHumanArmAngles.IAngles = prepareHumanArmAnglesAngles("right")(pose);

  // The index distal capsule's tip sphere, in the world.
  const bone: IAutoMovieResolvedBone =
    body.poseResolution.resolveMap(pose)[AutoMovieEngineBoneIndex.rightIndexDistal]!;
  const capsule: Extract<IAutoMoviePhysicalShape, { kind: "capsule" }> = body.profile.segments
    .find((s: IAutoMoviePhysicalSegment): boolean => s.bone === "rightIndexDistal")!
    .shapes.find(
      (s: IAutoMoviePhysicalShape): s is Extract<IAutoMoviePhysicalShape, { kind: "capsule" }> =>
        s.kind === "capsule",
    )!;
  const turn: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
    bone.worldRotation,
    capsule.transform.rotation,
  );
  const axis: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(turn, { x: 0, y: 1, z: 0 });
  const tip: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    AutoMovieEngineVector3.add(
      bone.worldPosition,
      AutoMovieEngineQuaternion.rotateVector(bone.worldRotation, capsule.transform.position),
    ),
    AutoMovieEngineVector3.scale(axis, capsule.halfLength),
  );
  const box: IAutoMoviePhysicalShape = {
    id: "box",
    material: "wood",
    kind: "box",
    halfExtents: { x: HALF, y: HALF, z: HALF },
    transform: { position: { x: 0, y: 0, z: 0 }, rotation: AutoMovieEngineQuaternion.identity() },
  };
  return (pressed?: readonly AutoMovieHumanoidBone[]): number => {
    const external: IAutoMovieMotionHumanColliders.IExternal = {
      subject: "support",
      part: "top",
      pose: {
        position: AutoMovieEngineVector3.add(
          tip,
          AutoMovieEngineVector3.scale(axis, capsule.radius - SUNK + HALF),
        ),
        rotation: turn,
      },
      shapes: [box],
      rigid: true,
      ...(pressed === undefined ? {} : { pressed: { bones: pressed, depth: PAD } }),
    };
    const base: IHumanArmTrajectoryContextProblem["bases"][number] = {
      pose,
      others: [],
      externals: [external],
    };
    const context: IHumanArmTrajectoryModelContext = prepareHumanArmTrajectoryContext(body, ["right"])({
      body,
      times: [0, 0.5, 1],
      bases: [base, base, base],
      ratio: (): number => 0,
      arms: [{ side: "right", rest, sites: [undefined, undefined, undefined] }],
      still: true,
    });
    const at: number[] = [...context.rest[0]!];
    return prepareHumanArmTrajectoryEvaluate(context)([[at, at, at]]).worst.value;
  };
}

describe("prepareHumanArmTrajectoryEvaluate", () => {
  for (const [title, pressed, admitted] of [
    ["refuses a fingertip 2 mm inside a rigid support it is not pressed on", undefined, false],
    ["admits the index distal declared pressed on the support to its pad's depth", ["rightIndexDistal"], true],
    ["keeps the support's surface for the index distal where only the thumb is pressed", ["rightThumbDistal"], false],
  ] as const)
    test(title, async () => {
      const read = await prepareReadPressed();
      assert.equal(read(pressed) <= HUMAN_ARM_TRAJECTORY_TOLERANCE, admitted);
    });
});

/**
 * At 0.25 s, a straight held arm has a contact-site miss, a harder task point
 * miss, and two directed clearance violations. Clearance is sampled only at
 * requested waypoints. A task point is checked at its own time regardless of
 * that mask. A forward clearance certificate still leaves a reverse collision
 * to check, and an approach state omits the hold's task.
 *
 * Scenarios:
 *
 * 1. Compare the held, masked and approaching reads of the same two directed
 *    clearance pairs and task points.
 * 2. Change only the fifth knot's wrist angle. The first interior edge keeps its
 *    endpoint chord, but the material encounter between them clears.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Explains timed hold and task misses, directed clearance masks and certification, and remote-knot material recomputation.
 * @evidence contracts/development/testing.md#behavioral-verification Evaluates one arm with and without a clearance mask and certificate, then changes only the distant wrist knot.
 * @evidence contracts/development/testing.md#independent-expectations Independent miss magnitudes determine merit and the forward pair diagnostic. Reverse collision remains after forward certification and the later wrist turn removes only the material encounter.
 */
describe("prepareHumanArmTrajectoryEvaluate model", () => {
  test("reads a held arm's site and task misses and directed clearance only where asked", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const setup: IAutoMovieMotionHumanArmGeometry.ISetup = fixture.setup(
      body,
      "left",
    );
    const empty: IAutoMovieMotionHumanArmGeometry.IFrame = fixture.frame(
      setup,
      0,
      [],
    );
    const hold: IAutoMovieMotionHumanArmGeometry.IFrame = fixture.frame(
      setup,
      0,
      [1 / 128],
      1 / 16,
    );
    const obstacle: number = body.tangle.parts.length;
    hold.shapes = [
      {
        bone: "fixture:external",
        part: obstacle,
        pose: {
          position: fixture.point(-5 / 64),
          rotation: AutoMovieEngineQuaternion.identity(),
        },
        shape: fixture.sphere(1 / 8),
        centre: fixture.point(-5 / 64),
        radius: 1 / 8,
      },
    ];
    hold.body = [
      {
        point: fixture.point(3 / 64),
        part: obstacle,
        corner: 0,
        bone: "fixture:external",
      },
    ];
    const site: IHumanArmTrajectoryModelSite = {
      point: fixture.point(1 / 32),
      contact: fixture.point(0),
      disc: 1 / 64,
      rotation: AutoMovieEngineQuaternion.identity(),
      limits: [{ contact: fixture.point(1 / 16), bound: 1 / 128 }],
    };
    const context: IHumanArmTrajectoryModelContext = {
      ...fixture.context(
        [setup],
        [[empty, hold, empty]],
        [0, 1 / 4, 3 / 4],
        false,
      ),
      sites: [[undefined, site, undefined]],
    };
    const coordinates: number[][][] = [
      [fixture.rest(setup), fixture.rest(setup), fixture.rest(setup)],
    ];
    const siteShort: number = 1000 * (1 / 32 - 1 / 64);
    const limitShort: number = 1000 * (1 / 32 - 1 / 128) + 1;
    const forwardShort: number = 1000 * (1 / 8 - 5 / 64 - 1 / 128);
    const reverseShort: number = 1000 * (1 / 16 - 3 / 64);
  
    const read = prepareHumanArmTrajectoryEvaluate(context, [false, true, false])(
      coordinates,
    );
    assert.deepStrictEqual(read.failing, [
      false,
      true,
      false,
    ], "only the timed hold fails");
    assert.deepStrictEqual({
        term: read.worst.term,
        axis: read.worst.axis,
        at: read.worst.at,
        placement: read.placement.term,
      }, { term: "probe", axis: "region", at: 1, placement: "probe" }, "forward clearance dominates the timed placement");
    assert.ok(read.worst.what.includes("fixture:external") &&
        read.worst.what.includes("0.250 s") &&
        nclose(read.worst.value, forwardShort, MERIT_ROUNDING_MM), "the forward diagnostic names the displaced time and pair");
    assert.ok(nclose(
        read.violation,
        forwardShort + reverseShort + siteShort + limitShort,
        MERIT_ROUNDING_MM,
      ), "merit counts the forward, reverse and two task misses");
  
    const masked = prepareHumanArmTrajectoryEvaluate(context, [
      true,
      false,
      false,
    ])(coordinates);
    assert.deepStrictEqual({
        term: masked.worst.term,
        axis: masked.worst.axis,
        at: masked.worst.at,
        failing: masked.failing,
        pairs: [
          masked.pairs[0]![1]!.deepest.length,
          masked.pairs[0]![1]!.embedded.length,
        ],
      }, {
        term: "limit",
        axis: "target",
        at: 1,
        failing: [false, true, false],
        pairs: [0, 0],
      }, "excluding hold clearance keeps the task at its own waypoint");
    assert.ok(nclose(masked.worst.value, limitShort, MERIT_ROUNDING_MM) &&
        nclose(masked.violation, siteShort + limitShort, MERIT_ROUNDING_MM), "the masked merit has exactly the site and task shortfalls");
  
    const atHold: readonly (readonly number[])[] = [fixture.rest(setup)];
    const unproved = prepareHumanArmTrajectoryInvalid(context)(1).hold(atHold);
    const proved = prepareHumanArmTrajectoryInvalid(context)(1, true).hold(
      atHold,
    );
    const approach = prepareHumanArmTrajectoryInvalid(context)(1, true).approach(
      atHold,
    );
    assert.ok(unproved.what.includes("fixture:external") &&
        nclose(unproved.value, forwardShort, MERIT_ROUNDING_MM), "validity without a certificate reads the forward pair");
    assert.ok(proved.what.includes("task point") &&
        nclose(proved.value, limitShort, MERIT_ROUNDING_MM), "a forward certificate leaves the tighter hold task");
    assert.ok(approach.what.includes("fixture:external") &&
        approach.what.includes("leftHand") &&
        nclose(approach.value, reverseShort, MERIT_ROUNDING_MM), "an approach keeps the reverse pair after removing the hold task");
    readMaterialAfterRemoteKnot(setup);
  });

  
  /**
   * The bind rotations are identities and all geometry is collinear. Budget 64
   * binary64 rounding units at the one-metre scale for the FK, the two distance
   * readings, and their sums, converted to millimetres.
   */
  const MERIT_ROUNDING_MM: number = 64 * 1000 * Number.EPSILON;
  
  /**
   * A native material encounter takes the entire minimum-jerk curve. Solving the
   * jerk and snap continuity equations on seconds 0 through 4 with only the last
   * angle nonzero gives `q(1.5) / q(4) = 210705 / 2480128`. A 45-degree turn
   * therefore moves the 1/8-m corner by 8.339 mm at the obstacle's centre. The
   * 1.953-mm sphere no longer contains it. The chord on seconds 1 to 2 still
   * crosses the centre, and knot 4 lies beyond its adjacent knots 0 to 3.
   *
   * The wrist travels the same chord in reverse over the next interval. The two
   * witnesses read the live frames in interval order using one curve per
   * evaluation. A mask leaving only the preceding stationary edge builds none.
   */
  function readMaterialAfterRemoteKnot(
    setup: IAutoMovieMotionHumanArmGeometry.ISetup,
  ): void {
    const base: IAutoMovieMotionHumanArmGeometry.IFrame = fixture.frame(
      setup,
      0,
      [0],
    );
    const basis: ReturnType<typeof setup.basis> = setup.basis(
      setup.bones.hand,
      "material witness",
    );
    const corner: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
      basis.abduction,
      1 / 8,
    );
    const at: IAutoMovieMotionHumanArmGeometry.IPlaced = preparePlaceHumanArm(
      setup,
      false,
    )(base)(fixture.rest(setup));
    const centre: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      at.wrist,
      AutoMovieEngineQuaternion.rotateVector(at.hand, corner),
    );
    const axis: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      at.hand,
      basis.flexion,
    );
    const radius: number = 1 / 512;
    const shape: IAutoMovieMotionHumanArmGeometry.IShape = {
      bone: "chest",
      part: setup.body.tangle.parts.findIndex((part) => part.bone === "chest"),
      pose: { position: centre, rotation: AutoMovieEngineQuaternion.identity() },
      shape: fixture.sphere(radius),
      centre,
      radius,
    };
  
    /** The wrist translates along its flexion axis and back from seconds 1 to 3. */
    function frame(seconds: number): IAutoMovieMotionHumanArmGeometry.IFrame {
      return {
        ...base,
        bounds: { ...base.bounds, hand: { centre: corner, radius: 0 } },
        parent: {
          ...base.parent,
          position: AutoMovieEngineVector3.addScaled(
            base.parent.position,
            axis,
            (1 / 2 - Math.min(1, Math.abs(seconds - 2))) / 128,
          ),
        },
        shapes: [shape],
        surface: [{ ...base.surface[0]!, point: corner }],
      };
    }
    let preparations: number = 0;
    // Only spline preparation slices this input clock to bind its segments.
    const times: readonly number[] = new Proxy([0, 1, 2, 3, 4], {
      get(target: number[], key: string | symbol, receiver: unknown): unknown {
        if (key === "slice") ++preparations;
        return Reflect.get(target, key, receiver);
      },
    });
    const witnessSeconds: number[] = [];
    let witnessTipReads: number = 0;
    const context: IHumanArmTrajectoryModelContext = {
      ...fixture.context([setup], [times.map(frame)], times, false),
      material: {
        parts: [shape.part],
        frame(_: number, t: number): IAutoMovieMotionHumanArmGeometry.IFrame {
          witnessSeconds.push(t);
          const actual: IAutoMovieMotionHumanArmGeometry.IFrame = frame(t);
          return {
            ...actual,
            get tip(): IAutoMovieVector3 {
              ++witnessTipReads;
              return actual.tip;
            },
          };
        },
      },
    };
    const stillWrist: number[][] = times.map(() => fixture.rest(setup));
    const turningWrist: number[][] = [...stillWrist];
    turningWrist[4] = fixture.rest(setup);
    turningWrist[4]![6] = 45;
    prepareHumanArmTrajectoryEvaluate(context, [true, true, false, false, false])(
      [stillWrist],
    );
    assert.deepStrictEqual(preparations, 0, "a stationary edge prepares no curve");
  
    const evaluate: ReturnType<typeof prepareHumanArmTrajectoryEvaluate> =
      prepareHumanArmTrajectoryEvaluate(context);
    const before: IHumanArmTrajectoryModelEvaluation = evaluate([stillWrist]);
    // Convert the distance rounding bound at the wrist's 1/128 m/s travel speed.
    const timeRounding: number = (128 * MERIT_ROUNDING_MM) / 1000;
    assert.ok(witnessSeconds.length === 2 &&
        nclose(witnessSeconds[0]!, 1.5, timeRounding) &&
        nclose(witnessSeconds[1]!, 2.5, timeRounding), "the material frames are read at the two chord midpoints in order");
    assert.deepStrictEqual(preparations, 1, "two witness intervals prepare one curve");
    assert.deepStrictEqual([before.swept[0]![1]!.length, before.swept[0]![2]!.length], [2, 2], "each crossing chord gains its material row");
  
    const fresh: IHumanArmTrajectoryModelEvaluation = evaluate([turningWrist]);
    const kept: IHumanArmTrajectoryModelEvaluation = evaluate([turningWrist], {
      reading: before,
      laid: [false, false, false, false, true],
    });
    assert.deepStrictEqual(preparations, 3, "each evaluation prepares its own curve");
    assert.deepStrictEqual([before.swept[0]![1]!.length, fresh.swept[0]![1]!.length], [2, 1], "a remote turn clears only the native material encounter");
    assert.deepStrictEqual(kept.swept[0]![1]!.length, fresh.swept[0]![1]!.length, "retaining the first interior edge still recomputes its material");
    assert.deepStrictEqual(witnessTipReads, 0, "material witnesses leave the unrelated axis tip unread");
  }
});

/**
 * A site's rotation is held exactly only where its goal declares a freedom
 * (`IAutoMovieHumanLimbGoal.freedom`). A goal with none states the rotation as
 * a strong preference: the arm planner weighs the hand's turn off it in the
 * objective and never fails a waypoint on it, so a wrist its range clamps a few
 * degrees off the asked attitude still holds the contact. A declared freedom,
 * `fixed` included, fails the waypoint once the swing left after its free turns
 * passes `HumanArmTrajectoryTerms.TURN`, in the evaluation and in the swivel
 * circle's hold alike.
 *
 * The straight reading arm's contact lands on the site's point at its rest
 * coordinates, so the asked rotation, the hand's turned 5 degrees about one of
 * its own axes, is the only difference from a met site. The angle is read by
 * cos of a quaternion dot, about 1e-6 degrees of rounding, so the objective's
 * squared-angle weight is compared to 1e-3.
 *
 * Scenarios:
 *
 * 1. The defect class it closes, failing before: a site that declares no
 *    freedom and asks a rotation 5 degrees off the hand fails no waypoint, and
 *    the swivel circle's hold accepts the frame.
 * 2. The same site declaring `fixed` fails exactly that waypoint, naming the
 *    hand's 5.00-degree turn, and the circle's hold refuses the frame.
 * 3. A slab freeing the turn about that axis absorbs it: no waypoint fails and
 *    the hold accepts.
 * 4. With or without a freedom, the turn is weighed: the objective rises by
 *    `HUMAN_ARM_TRAJECTORY_ROTATION` times the squared turn over the met
 *    site.
 *
 * @evidence contracts/development/common.md#meaningful-documentation States which sites hold their rotation exactly, which only weigh it, and the reading the cases share.
 * @evidence contracts/development/testing.md#behavioral-verification Evaluates one arm against the same site without a freedom, fixed and with a slab, and reads the evaluation and the swivel circle's hold.
 * @evidence contracts/development/testing.md#independent-expectations The turn is built into the asked rotation (5 degrees about the hand's own axis), so the failing waypoint, the named angle and the objective's rise follow from that construction.
 */
describe("prepareHumanArmTrajectoryEvaluate site attitude", () => {
  test("holds a site's rotation exactly only where its goal declares a freedom, and weighs the turn always", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const setup: IAutoMovieMotionHumanArmGeometry.ISetup = fixture.setup(
      body,
      "left",
    );
    const frame: IAutoMovieMotionHumanArmGeometry.IFrame = fixture.frame(
      setup,
      0,
      [],
    );
    const hand: IAutoMovieQuaternion = preparePlaceHumanArm(setup, false)(frame)(
      fixture.rest(setup),
    ).hand;
    const axis: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };
    const TURNED: number = 5;
    assert.ok(TURNED > AutoMovieEngineRomTolerance, "the asked turn is past the planner's tolerance");
  
    function read(
      rotation: IAutoMovieQuaternion,
      freedom: IAutoMovieMotionContactFreedom | undefined,
    ): IReading {
      const site: IHumanArmTrajectoryModelSite = {
        point: fixture.point(0),
        contact: fixture.point(0),
        disc: 1 / 64,
        rotation,
        ...(freedom === undefined ? {} : { freedom }),
      };
      const context: IHumanArmTrajectoryModelContext = {
        ...fixture.context(
          [setup],
          [[frame, frame, frame]],
          [0, 1 / 4, 3 / 4],
          false,
        ),
        sites: [[undefined, site, undefined]],
      };
      const coordinates: number[][][] = [
        [fixture.rest(setup), fixture.rest(setup), fixture.rest(setup)],
      ];
      return {
        evaluation: prepareHumanArmTrajectoryEvaluate(context)(coordinates),
        pinned: preparePinnedHumanArmContact(context, 0, 1)(fixture.rest(setup)),
      };
    }
    const asked: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
      hand,
      AutoMovieEngineQuaternion.prepareAxisAngle(axis)(TURNED),
    );
  
    // 1. No freedom: the turn is weighed, never failed.
    const weighed: IReading = read(asked, undefined);
    assert.deepStrictEqual(weighed.evaluation.failing, [false, false, false], "a site without a freedom fails no waypoint on its rotation");
    assert.ok(weighed.pinned, "the swivel circle holds a site without a freedom");
  
    // 2. Fixed: the turn fails exactly the site's waypoint.
    const fixed: IReading = read(asked, { type: "fixed" });
    assert.deepStrictEqual(fixed.evaluation.failing, [false, true, false], "a fixed site fails its waypoint on the turn");
    assert.ok(fixed.evaluation.worst.what.includes(
        `the hand turned ${TURNED.toFixed(2)}° off its site's attitude at 0.250 s`,
      ), "the fixed site's failure names the hand's turn");
    assert.ok(fixed.pinned === false, "the swivel circle refuses the fixed site's frame");
  
    // 3. A slab about the turned axis frees the turn.
    const slab: IReading = read(asked, { type: "slab", normal: axis });
    assert.deepStrictEqual(slab.evaluation.failing, [false, false, false], "a slab freeing the turn fails no waypoint");
    assert.ok(slab.pinned, "the swivel circle holds the slab");
  
    // 4. The turn is weighed in the objective with or without a freedom.
    const met: IReading = read(hand, undefined);
    const rise: number = HUMAN_ARM_TRAJECTORY_ROTATION * TURNED * TURNED;
    assert.ok(nclose(weighed.evaluation.objective - met.evaluation.objective, rise, 1e-3), "the objective weighs the turn without a freedom");
    assert.ok(nclose(fixed.evaluation.objective - met.evaluation.objective, rise, 1e-3), "the objective weighs the same turn on a fixed site");
  });

  
  /** One evaluation of the arm and its swivel circle's hold at the site. */
  interface IReading {
    /** The arm's evaluation over the three waypoints. */
    evaluation: IHumanArmTrajectoryModelEvaluation;
  
    /** Whether the swivel circle holds the site's frame at its waypoint. */
    pinned: boolean;
  }
});
