import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose, qclose, throwsError, vclose } from "@automovie/config";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineDefaultHumanoidRom,
  AutoMovieEngineHingedArmSwivel,
  AutoMovieEngineHumanoidJointAxes,
  AutoMovieEngineHumanoidRestFrame,
  AutoMovieEngineKinematics,
  AutoMovieEngineKinematicsChains,
  AutoMovieEngineMath,
  AutoMovieEngineMotionAirborneRotation,
  AutoMovieEngineMotionAirborneTakeoff,
  AutoMovieEngineMotionKinematics,
  AutoMovieEnginePhysicalInertiaTensor,
  AutoMovieEngineQuaternion,
  AutoMovieEngineSkeletonPose,
  AutoMovieEngineVector3,
  AutoMovieEngineViolationCollector,
} from "@automovie/engine";
import { AutoMovieHumanCanonicalBody } from "@automovie/human";
import type {
  AutoMovieHumanoidBone,
  AutoMovieHumanoidRegion,
  AutoMovieHumanSide,
  IAutoMovieAxisFrame,
  IAutoMovieBodyMeasure,
  IAutoMovieBodyMomentum,
  IAutoMovieBone,
  IAutoMovieCurlChainUntilContact,
  IAutoMovieFitDigitToTarget,
  IAutoMovieHumanBindBone,
  IAutoMovieHumanCanonicalBody,
  IAutoMovieHumanoidSurfaces,
  IAutoMovieIntegrateAirborneRotation,
  IAutoMovieJointConstraint,
  IAutoMovieJointPose,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanSegment,
  IAutoMoviePhysicalProfile,
  IAutoMoviePhysicalSegment,
  IAutoMoviePose,
  IAutoMovieQuaternion,
  IAutoMovieResolveCenterOfMass,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieResolveHumanoidRingModules,
  IAutoMovieResult,
  IAutoMovieSkeleton,
  IAutoMovieSkeletonPoseResolution,
  IAutoMovieSkeletonTopology,
  IAutoMovieSolveAirborneTakeoff,
  IAutoMovieSwivelSeed,
  IAutoMovieTrajectoryIntegrationError,
  IAutoMovieVector3,
  IAutoMovieViolationCollector,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBody,
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanHand,
  AutoMovieMotionHumanPhases,
} from "../index";
import {
  FADE as HUMAN_SEGMENT_CLOCK_FADE,
} from "../internal/action-placement/human-segment-clock/FADE";
import {
  prepareReadHumanLimbSeed,
} from "../internal/body-kinematics/prepareReadHumanLimbSeed";
import {
  preparePosedHumanFrame,
} from "../internal/frame-composition/preparePosedHumanFrame";
import {
  prepareHumanLimbAt,
} from "../internal/limb-chain-placement/prepareHumanLimbAt";
import {
  settleHumanSegments,
} from "../internal/limb-swivel/settleHumanSegments";
import {
  prepareHumanLimbReference,
} from "../internal/mobility-aids/crutches/prepareHumanLimbReference";
import {
  composeHumanSegment,
} from "../internal/part-composition/composeHumanSegment";
import type {
  IHumanFixture,
} from "../internal/test/engine/fixtures/IHumanFixture";
import { humanFixture } from "../internal/test/human/fixtures/humanFixture";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { motionHumanBody } from "../internal/test/human/motionHumanBody";
import {
  indexHumanPerformanceView,
} from "../internal/test/motions/indexHumanPerformanceView";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { preparedMotion } from "../internal/test/motions/preparedMotion";
import {
  standingPerformanceState,
} from "../internal/test/motions/standingPerformanceState";
import type {
  IMotionHumanPerson,
} from "../internal/test/people/IMotionHumanPerson";
import {
  MOTION_HUMAN_PEOPLE,
} from "../internal/test/people/MOTION_HUMAN_PEOPLE";

describe("perform segment anchors", () => {
  /** Film seconds of the two anchors and the switch between the two holds. */
  const START: number = 1;

  const DURATION: number = 0.005;

  const END: number = START + DURATION;

  const MIDDLE: number = START + DURATION / 2;

  /** Swivel interpolation rounding, degrees. */
  const ROUNDING: number = 1e-9;

  /**
   * Placed segment preparation anchors the swivel of an arm carrying a hold.
   * The 5 ms action has only its start and end anchors.
   *
   * Scenarios:
   *
   * 1. Read the segment before preparation, then prepare it without a hold.
   *    Neither state has anchors.
   * 2. Give the right arm two nearby swivels on the same branch. Its prepared
   *    swivel follows the rest-to-rest quintic between the two fits.
   * 3. Start with the elbow bent in extension on a rig that admits it. Bring the
   *    arm to full reach, where the hinge roots merge. Read each branch on its
   *    side of the midpoint.
   * 4. Give only the first anchor a carry. Its seed remains available on the
   *    second half, where the nearest anchor has no fit.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names absent preparation, the carry requirement, the same-branch blend, the branch change and the single available fit.
   * @evidence contracts/development/testing.md#behavioral-verification Runs placed segment preparation with typed holds and reads its resulting right-arm anchors. The anchor inputs are real limb fits of prepared posture and carry data.
   * @evidence contracts/development/testing.md#independent-expectations The direct endpoint fits give the angles independently of the anchor reader. A rest-to-rest quintic covers 53/512 of the swivel turn at one quarter and half at the midpoint. Elbow extension selects the negative hinge root before full reach merges both roots into branch zero. A missing fit leaves the earlier seed as the sole candidate.
   */
  test("Placed segment preparation anchors the swivel of an arm carrying a hold", async () => {
    const { state, context } = await standingPerformanceState();
    const source = state.people[0]!;
    const fixture = await humanFixture("m-average");
    // A bidirectional hinge gives the negative root a legal bent pose.
    const body = AutoMovieMotionHumanBody.create(
      {
        ...fixture.skeleton,
        bones: fixture.skeleton.bones.map((bone) =>
          bone.bone === "rightLowerArm"
            ? {
                ...bone,
                constraint: {
                  ...AutoMovieEngineDefaultHumanoidRom.rightLowerArm!,
                  flexion: { min: -30, max: 150 },
                },
              }
            : bone,
        ),
      },
      fixture.profile,
      fixture.anthropometry,
    );
    const posed = preparePosedHumanFrame(body);
    const bones = body.poseResolution.prepareBones([
      "chest",
      "rightUpperArm",
      "rightLowerArm",
      "rightHand",
    ]).map;
    const reference = prepareHumanLimbReference("rightArm");
    const posture: IAutoMovieMotionHumanPosture = {
      ...source.initial,
      joints: {
        ...source.initial.joints,
        rightUpperArm: [0, 90, 0],
        rightLowerArm: [25, 0, 0],
        rightHand: [0, 0, 0],
      },
      limbs: {},
    };

    function pose(flexion: number): IAutoMoviePose {
      return posed({
        ...posture,
        joints: { ...posture.joints, rightLowerArm: [flexion, 0, 0] },
      });
    }

    function carry(
      arm: IAutoMoviePose,
      extension: number = 0,
    ): IAutoMovieMotionHumanSegment.ICarry {
      const at = bones(arm);
      const chest: IAutoMovieResolvedBone = at[AutoMovieEngineBoneIndex.chest]!;
      const shoulder = at[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition;
      const elbow = at[AutoMovieEngineBoneIndex.rightLowerArm]!.worldPosition;
      const hand: IAutoMovieResolvedBone = at[AutoMovieEngineBoneIndex.rightHand]!;
      const inverse = AutoMovieEngineQuaternion.inverse(chest.worldRotation);
      function local(point: IAutoMovieVector3): IAutoMovieVector3 {
        return AutoMovieEngineQuaternion.rotateVector(
          inverse,
          AutoMovieEngineVector3.subtract(point, chest.worldPosition),
        );
      }
      const point: IAutoMovieVector3 =
        extension === 0
          ? hand.worldPosition
          : AutoMovieEngineVector3.add(
              hand.worldPosition,
              AutoMovieEngineVector3.scale(
                AutoMovieEngineVector3.normalize(
                  AutoMovieEngineVector3.subtract(hand.worldPosition, shoulder),
                ),
                extension,
              ),
            );
      return {
        frame: "chest",
        position: local(point),
        elbow: local(elbow),
        rotation: AutoMovieEngineQuaternion.multiply(inverse, hand.worldRotation),
        reference: reference(arm),
        digits: {},
      };
    }

    function place(
      holds: IAutoMovieMotionHumanSegment.IHeld[],
    ): IAutoMovieMotionHumanSegment.IPerson {
      const segment: IAutoMovieMotionHumanSegment = {
        ...source.segments[0]!,
        context: { ...context, body, offset: START },
        offset: START,
        entryTime: START,
        end: END,
        anchors: undefined,
        prepare: undefined,
        motion: {
          ...preparedMotion.of([
            {
              type: "posture",
              name: "carrier",
              slot: 0,
              over: false,
              start: 0,
              end: DURATION,
              channels: ["root", "trunk", "rightArm"],
              driven: [],
              read: () => posture,
            },
          ]),
          end: DURATION,
        },
      };
      const person: IAutoMovieMotionHumanSegment.IPerson = {
        ...source,
        performer: { ...source.performer, body },
        entered: undefined,
        segments: [segment],
        holds,
      };
      segment.composed = composeHumanSegment(person, segment);
      return person;
    }

    function prepare(
      person: IAutoMovieMotionHumanSegment.IPerson,
    ): IAutoMovieMotionHumanSegment {
      settleHumanSegments(
        indexHumanPerformanceView({ ...state, people: [person], props: [], strikes: [] }),
      );
      return person.segments[0]!;
    }

    function hold(
      value: IAutoMovieMotionHumanSegment.ICarry,
      early: boolean,
    ): IAutoMovieMotionHumanSegment.IHeld {
      return {
        side: "right",
        prop: early ? "first" : "second",
        fingers: {},
        carry: value,
        ...(early
          ? { start: 0, end: MIDDLE - HUMAN_SEGMENT_CLOCK_FADE, riding: true }
          : { start: MIDDLE, end: Infinity }),
      };
    }

    assert.ok(prepare(place([])).anchors === undefined, "a prepared carrier with no holds has no anchor reader");

    const bent: IAutoMoviePose = pose(25);
    const first: IAutoMovieMotionHumanSegment.ICarry = carry(bent);
    const at = bones(bent);
    const goal = {
      point: at[AutoMovieEngineBoneIndex.rightHand]!.worldPosition,
      bend: at[AutoMovieEngineBoneIndex.rightLowerArm]!.worldPosition,
    };
    const bentSeed = prepareReadHumanLimbSeed(body, "rightArm")(bent)!;
    const turned = prepareHumanLimbAt(body, "rightArm")(bent, goal)(
      goal.point,
      bentSeed.swivel + 0.5,
      bentSeed.branch,
    )!;
    const same = place([hold(first, true), hold(carry(turned.pose), false)]);
    assert.ok(same.segments[0]!.anchors === undefined, "a carrier with holds has no anchor reader before preparation");
    const leaf = same.segments[0]!.composed.leaf;
    const initial = leaf(START).fits;
    const from: IAutoMovieSwivelSeed = initial.carried.rightArm!;
    const to: IAutoMovieSwivelSeed = leaf(END, {
      fits: initial,
      tolerance: AutoMovieEngineHingedArmSwivel.RESOLUTION,
    }).fits.carried.rightArm!;
    const turn: number = AutoMovieEngineMath.wrapDegrees(to.swivel - from.swivel);
    assert.ok(from.branch === to.branch && Math.abs(turn) > 0.1, "the endpoint fits differ on one branch");
    const sameAnchors = prepare(same).anchors!;
    for (const [u, share] of [
      [0, 0],
      [0.25, 53 / 512],
      [0.5, 0.5],
      [1, 1],
    ] as const) {
      const seed = sameAnchors(START + u * DURATION).carried.rightArm!;
      assert.ok(seed.branch === from.branch &&
          nclose(
            AutoMovieEngineMath.wrapDegrees(seed.swivel - from.swivel),
            share * turn,
            ROUNDING,
          ), `the swivel lies on the rest-to-rest quintic at share ${u}`);
    }

    const different = place([
      hold(carry(pose(-5)), true),
      // 0.1 mm past full extension collapses the two roots and is within the
      // carrying hand's 1 mm position tolerance.
      hold(carry(pose(0), 0.0001), false),
    ]);
    const branch = prepare(different).anchors!;
    const early = branch(START).carried.rightArm!;
    const late = branch(END).carried.rightArm!;
    assert.deepStrictEqual([
        early.branch,
        branch(1.002).carried.rightArm?.branch,
        branch(1.004).carried.rightArm?.branch,
        late.branch,
      ], [1, 1, 0, 0], "the nearest anchor supplies the branch on either half");
    assert.ok(nclose(branch(1.002).carried.rightArm!.swivel, early.swivel, ROUNDING) &&
        nclose(branch(1.004).carried.rightArm!.swivel, late.swivel, ROUNDING), "the selected branch keeps its own anchor's swivel");

    const single = place([hold(first, true)]);
    assert.ok(single.segments[0]!.composed.leaf(END).fits.carried.rightArm === undefined, "the ending anchor has no carrying fit");
    const only = prepare(single).anchors!(1.004).carried.rightArm!;
    assert.ok(only.branch === from.branch && nclose(only.swivel, from.swivel, ROUNDING), "the one available seed spans the empty half");
  });
});

/**
 * A hand shape's joint angles as the public hand owner writes them
 * (`AutoMovieMotionHumanHand.shape`): the prepared motion read in the middle
 * of its window, where its influence is whole, over a standing body's entry
 * posture.
 *
 * @param body The body.
 * @param side The hand.
 * @param shape The working shape.
 * @returns The hand's finger and thumb angles, clinical degrees, by bone.
 */
function motionHandShape(
  body: IAutoMovieMotionHumanBody,
  side: AutoMovieHumanSide,
  shape: IAutoMovieMotionHumanHand.Shape,
): IAutoMovieMotionHumanPosture["joints"] {
  const context: IAutoMovieMotionHumanActionContext = motionActionContext(
    body,
    {},
  );
  const phases: IAutoMovieMotionHumanPhases = requireMotionValue(AutoMovieMotionHumanPhases.of(
    context,
    { approach: 1, hold: 1, release: 1 },
  ));
  const part: IAutoMovieMotionHumanPreparedPart =
    requireMotionValue(AutoMovieMotionHumanHand.shape(context, {
      phases,
      side,
      shape,
      start: "start",
      end: "end",
    }));
  const motion: IAutoMovieMotionHumanPrepared =
    requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: preparedMotion.part(),
      parts: [part],
    }));
  const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
    AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
  const written: IAutoMovieMotionHumanPosture = read(
    phases.end / 2,
    [],
    undefined,
    context.entry.posture,
  );
  return Object.fromEntries(
    Object.entries(written.joints).filter(
      ([bone]: [string, unknown]): boolean =>
        bone.startsWith(side) && /(Thumb|Index|Middle|Ring|Little)/.test(bone),
    ),
  ) as IAutoMovieMotionHumanPosture["joints"];
}

/** Mass of each end part of the three-mass core fixture, kilograms. */
const AIRBORNE_CORE_END_MASS: number = 5;

/** The identity orientation of a principal frame. */
const STILL: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };

/**
 * A primitive body: point-like parts of given mass and principal moments, each
 * riding a bone at the bone's own origin.
 *
 * @param parts The bone, mass in kilograms and principal moments in kg m^2 of
 *   each part.
 * @returns The centre-of-mass model of those parts.
 */
function airbornePrimitive(
  parts: {
    bone: AutoMovieHumanoidBone;
    mass: number;
    inertia: IAutoMovieVector3;
  }[],
): IAutoMovieResolveCenterOfMass.IModel {
  return {
    mass: parts.reduce(
      (sum: number, part: { mass: number }): number => sum + part.mass,
      0,
    ),
    segments: parts.map(
      (part: {
        bone: AutoMovieHumanoidBone;
        mass: number;
        inertia: IAutoMovieVector3;
      }): IAutoMovieResolveCenterOfMass.ISegment => ({
        bone: part.bone,
        mass: part.mass,
        point: { x: 0, y: 0, z: 0 },
        inertia: part.inertia,
        axes: STILL,
      }),
    ),
  };
}

/**
 * A three-mass body: a 30 kg core of moments (1.2, 0.4, 1.1) kg m^2 and two 5
 * kg ends of moments 0.02 kg m^2 that ride the head and the left foot, which a
 * test places at a reach above and below the core.
 */
const AIRBORNE_CORE: IAutoMovieResolveCenterOfMass.IModel =
  airbornePrimitive([
    { bone: "hips", mass: 30, inertia: { x: 1.2, y: 0.4, z: 1.1 } },
    {
      bone: "head",
      mass: AIRBORNE_CORE_END_MASS,
      inertia: { x: 0.02, y: 0.02, z: 0.02 },
    },
    {
      bone: "leftFoot",
      mass: AIRBORNE_CORE_END_MASS,
      inertia: { x: 0.02, y: 0.02, z: 0.02 },
    },
  ]);

/**
 * The straight body of a layout: both arms lowered 80 degrees from the rig's
 * T-pose to the sides, and each arm raised sideways by a further angle.
 *
 * The sign of upper-arm abduction that lowers the left hand, and the sign that
 * mirrors the right arm across the sagittal plane, are read from the posed
 * hands rather than assumed, so a test does not rest on a sign convention.
 *
 * @param person The stored person whose rig is posed.
 * @returns The posed bones for an extra raise of the left and right arm,
 *   degrees.
 */
function airborneHumanLayout(
  person: IHumanFixture,
): (
  left: number,
  right: number,
) => IAutoMovieResolvedBones {
  const pose: ReturnType<typeof AutoMovieEngineKinematics.prepareResolvePose> =
    AutoMovieEngineKinematics.prepareResolvePose(person.skeleton);
  const skeleton: string = person.skeleton.id;
  const rest: IAutoMovieResolvedBone[] = pose({
    skeleton,
    root: null,
    joints: [],
  });
  const slots: readonly number[] = rest.map(
    (bone: IAutoMovieResolvedBone): number =>
      AutoMovieEngineBoneIndex[bone.bone],
  );
  const leftHand: number = AutoMovieEngineBoneIndex.leftHand;
  const rightHand: number = AutoMovieEngineBoneIndex.rightHand;
  function posed(
    joints: IAutoMovieJointPose[],
  ): IAutoMovieResolvedBones {
    const bones: IAutoMovieResolvedBone[] = pose({
      skeleton,
      root: null,
      joints,
    });
    const resolved: (IAutoMovieResolvedBone | undefined)[] = [];
    for (let index: number = 0; index < slots.length; ++index)
      resolved[slots[index]!] = bones[index];
    return resolved;
  }
  function arms(left: number, right: number): IAutoMovieJointPose[] {
    return [
      { bone: "leftUpperArm", flexion: 0, abduction: left, twist: 0 },
      { bone: "rightUpperArm", flexion: 0, abduction: right, twist: 0 },
    ];
  }
  const lower: number =
    posed(arms(80, 0))[leftHand]!.worldPosition.y <
    posed(arms(-80, 0))[leftHand]!.worldPosition.y
      ? 1
      : -1;
  const reference: IAutoMovieVector3 =
    posed(arms(lower * 40, 0))[leftHand]!.worldPosition;
  function miss(sign: number): number {
    return AutoMovieEngineVector3.length(
      AutoMovieEngineVector3.subtract(
        posed(arms(0, sign * lower * 40))[rightHand]!.worldPosition,
        {
          x: -reference.x,
          y: reference.y,
          z: reference.z,
        },
      ),
    );
  }
  const mirror: number = miss(-1) < miss(1) ? -1 : 1;
  return (
    left: number,
    right: number,
  ): IAutoMovieResolvedBones =>
    posed(arms(lower * (80 - left), mirror * lower * (80 - right)));
}

/**
 * Prepare synthetic bone placements in canonical slots.
 *
 * @param bones The placed bones, in the same order as the supplied positions.
 * @returns A reader of positions in metres and a shared rotation.
 */
function airbornePlaced(
  bones: readonly AutoMovieHumanoidBone[],
): (
  positions: readonly IAutoMovieVector3[],
  rotation?: IAutoMovieQuaternion,
) => IAutoMovieResolvedBones {
  const slots: readonly number[] = bones.map(
    (bone: AutoMovieHumanoidBone): number => AutoMovieEngineBoneIndex[bone],
  );
  return (
    positions: readonly IAutoMovieVector3[],
    rotation: IAutoMovieQuaternion = STILL,
  ): IAutoMovieResolvedBones => {
    const resolved: (IAutoMovieResolvedBone | undefined)[] = [];
    for (let index: number = 0; index < slots.length; ++index)
      resolved[slots[index]!] = {
        bone: bones[index]!,
        localRotation: rotation,
        worldPosition: positions[index]!,
        worldRotation: rotation,
      };
    return resolved;
  };
}

/**
 * The winding of the observed long axis of a flight about the take-off X axis,
 * in radians: the long axis (the body Y axis) projected on the YZ plane of the
 * take-off frame, its angle unwrapped over 121 reads of the flight.
 *
 * @param flight The flight whose orientation is read over [0, 1].
 * @param q0 The take-off orientation that defines the frame.
 * @returns The signed total turn of the long axis.
 */
function airborneWinding(
  flight: IAutoMovieIntegrateAirborneRotation.IFlight,
  q0: IAutoMovieQuaternion,
): number {
  let winding: number = 0;
  let previous: number = 0;
  const inverse: IAutoMovieQuaternion = AutoMovieEngineQuaternion.inverse(q0);
  // Two reads per 60 Hz display frame keep adjacent samples well within a half turn.
  const samples: number = 120;
  for (let k: number = 0; k <= samples; ++k) {
    const relative: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
      inverse,
      flight.orientation(k / samples),
    );
    const long: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      relative,
      {
        x: 0,
        y: 1,
        z: 0,
      },
    );
    const angle: number = Math.atan2(long.z, long.y);
    const change: number = angle - previous;
    winding += change - 2 * Math.PI * Math.round(change / (2 * Math.PI));
    previous = angle;
  }
  return winding;
}

describe("AutoMovieEngineKinematics digit fitting", (): void => {
  /**
   * A reached point's bound, metres: #3444's first two acceptance lines (each
   * workspace point within 0.5 mm; an unreachable point's residual within 0.5
   * mm).
   */
  const REACH: number = 5e-4;

  /**
   * The largest joint move between targets 1 mm apart, degrees: #3444's third
   * acceptance line.
   */
  const STEP: number = 5;

  /**
   * The opposition bound, metres: #3444's fourth acceptance line (the thumb tip
   * on the index pad within 1 mm).
   */
  const PINCH: number = 1e-3;

  /** The digits by rig name. */
  const DIGITS = ["Thumb", "Index", "Middle", "Ring", "Little"] as const;

  /**
   * A deterministic generator in [0, 1): Park and Miller's minimal standard
   * (1988).
   */
  function lcg(seed: number): () => number {
    let s: number = seed;
    return (): number => {
      s = (s * 16807) % 2147483647;
      return s / 2147483647;
    };
  }

  /** A digit's joints, proximal to distal, as the rig names them. */
  function digitBones(
    side: "left" | "right",
    digit: (typeof DIGITS)[number],
  ): readonly AutoMovieHumanoidBone[] {
    return AutoMovieEngineKinematics.humanoidDigitBones(`${side}${digit}`);
  }

  /** A pose with the given digit joints over the rest. */
  function posed(
    body: IDigitBody,
    joints: readonly IAutoMovieJointPose[],
  ): IAutoMoviePose {
    return {
      skeleton: body.skeleton.id,
      root: null,
      joints: [...joints],
    };
  }

  /** A digit region's world point under a pose. */
  function prepareSurfacePoint(
    body: IDigitBody,
    region: AutoMovieHumanoidRegion,
  ): (pose: IAutoMoviePose) => IAutoMovieVector3 {
    const frame: IAutoMovieHumanoidSurfaces.IFrame =
      body.surfaces.regions[region];
    const index: number = AutoMovieEngineBoneIndex[frame.bone];
    const demand: IAutoMovieSkeletonPoseResolution.IBoneDemand =
      body.poseResolution.prepareBones([frame.bone]);
    const point: ReturnType<
      typeof AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint
    > =
      AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(
        frame,
      );
    return (pose: IAutoMoviePose): IAutoMovieVector3 =>
      point(demand.map(pose)[index]!);
  }

  /** Random in-range angles of a digit's free axes. */
  function random(
    bones: readonly AutoMovieHumanoidBone[],
    constraints: readonly (IAutoMovieJointConstraint | null)[],
    draw: () => number,
  ): IAutoMovieJointPose[] {
    return bones.map(
      (bone: AutoMovieHumanoidBone, i: number): IAutoMovieJointPose => {
        const c: IAutoMovieJointConstraint | null = constraints[i]!;
        function pick(
          r: { min: number; max: number } | null | undefined,
        ): number | null {
          return r === null || r === undefined
            ? null
            : r.min + (r.max - r.min) * draw();
        }
        return {
          bone,
          flexion: pick(c?.flexion),
          abduction: pick(c?.abduction),
          twist: c?.swingTwist ? pick(c.swingTwist.twist) : pick(c?.twist),
        };
      },
    );
  }

  /** Fit a digit's tip to a point from the rest. */
  function prepareFit(
    body: IDigitBody,
    side: "left" | "right",
    digit: (typeof DIGITS)[number],
    rate?: number,
  ): ReturnType<typeof AutoMovieEngineKinematics.prepareFitDigitToTarget> {
    const region: IAutoMovieHumanoidSurfaces.IFrame =
      body.surfaces.regions[
        `${digit.toLowerCase()}Tip${side === "left" ? "Left" : "Right"}` as AutoMovieHumanoidRegion
      ];
    return AutoMovieEngineKinematics.prepareFitDigitToTarget({
      skeleton: body.skeleton,
      topology: body.topology,
      bones: digitBones(side, digit),
      effector: { bone: region.bone, point: region.point, normal: region.normal },
      ...(digit === "Thumb" ? {} : { coupling: 2 / 3 }),
      ...(rate === undefined ? {} : { rate }),
      jointAxes: AutoMovieEngineHumanoidJointAxes,
      restFrames: AutoMovieEngineHumanoidRestFrame,
    });
  }

  /** The stored rig and surfaces with the readers each case needs. */
  interface IDigitBody extends IHumanFixture {
    topology: IAutoMovieSkeletonTopology;
    poseResolution: IAutoMovieSkeletonPoseResolution.IRig;
  }

  async function digitBody(name: humanFixture.Name): Promise<IDigitBody> {
    const stored: IHumanFixture = await humanFixture(name);
    const topology: IAutoMovieSkeletonTopology =
      AutoMovieEngineKinematics.indexSkeletonTopology(stored.skeleton);
    return {
      ...stored,
      topology,
      poseResolution: AutoMovieEngineSkeletonPose.prepareSkeletonPoseResolution(
        stored.skeleton,
        AutoMovieEngineHumanoidJointAxes,
        AutoMovieEngineHumanoidRestFrame,
        topology,
      ),
    };
  }

  /**
   * The digit's inverse kinematics puts a tip on a point inside the range of
   * motion (#3444).
   *
   * Scenarios:
   *
   * 1. Points of each right digit's workspace, each the tip under random in-range
   *    angles from a fixed seed, are reached within 0.5 mm.
   * 2. A point 0.2 m beyond the fingertip ends at the reachable point nearest it:
   *    the residual is the distance left and no sampled workspace point is nearer
   *    by more than 0.5 mm.
   * 3. A target moved 1 mm at a time along a 20 mm line from the tip toward the
   *    finger's knuckle, inside the workspace, each fit seeded from the one
   *    before (continuation), moves every joint by at most 5 degrees per step and
   *    is reached all the way. Drawn instead straight down past the straightened
   *    finger's full reach, soft IK (`rate`) eases the radial distance in the
   *    cosine-rule-derived band; its tip reaches that eased distance within 0.5
   *    mm, the joints move at most 5 degrees per step and the original target's
   *    residual, once out of reach, only grows. Below that band the answer is
   *    bit-identical to the unsoftened fit.
   * 4. Either thumb reaches the index pad within 1 mm on both stored bodies.
   *    The index takes the tip pinch's
   *    posture of An, Chao, Cooney and Linscheid's normative hand model (J
   *    Biomech 1979, 12:775-788, as relayed by Ergonomic Evaluation of
   *    Biomechanical Hand Function, PMC4372184): flexion 48 at the knuckle, 50 at
   *    the middle joint and 25 at the end joint.
   * 5. No fitted joint leaves its range.
   * 6. A zero or negative radial rate is refused.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls the engine's digit fit on generated bodies and measures the displayed tip by forward kinematics.
   * @evidence contracts/development/testing.md#independent-expectations Targets are forward kinematics of in-range angles, so reachable by construction; the bounds are the issue's (0.5 mm, 5 degrees, 1 mm) and the rig's own ranges. The soft band's width follows the cosine rule for the body's link lengths and the exponential soft-IK law, independently of the solver's output.
   * @evidence contracts/development/common.md#meaningful-documentation Reachable digit tips, an out-of-range radial target, a swept target and both thumbs' opposition exercise the fit. Authored ranges and invalid radial rates exercise admission.
   */
  test("the digit's inverse kinematics puts a tip on a point inside the range of motion (#3444)", async (): Promise<void> => {
    const complaints: string[] = [];
    function check(label: string, ok: boolean): void {
      if (!ok) complaints.push(label);
    }
    const body: IDigitBody = await digitBody("m-average");
    const draw: () => number = lcg(3444);
    const neutral: IAutoMoviePose = posed(body, []);
    const indexBones: readonly AutoMovieHumanoidBone[] = digitBones(
      "right",
      "Index",
    );
    const overrides: (IAutoMovieJointConstraint | null | undefined)[] = [];
    for (const bone of body.skeleton.bones)
      overrides[AutoMovieEngineBoneIndex[bone.bone]] = bone.constraint;
    function constraintsOf(
      bones: readonly AutoMovieHumanoidBone[],
    ): (IAutoMovieJointConstraint | null)[] {
      return bones.map(
        (bone: AutoMovieHumanoidBone): IAutoMovieJointConstraint | null =>
          AutoMovieEngineKinematics.getConstraint(
            bone,
            overrides[AutoMovieEngineBoneIndex[bone]] ?? null,
          ),
      );
    }
    const indexConstraints: readonly (IAutoMovieJointConstraint | null)[] =
      constraintsOf(indexBones);
    const indexTip: ReturnType<typeof prepareSurfacePoint> = prepareSurfacePoint(
      body,
      "indexTipRight",
    );
    const fitIndex: ReturnType<typeof prepareFit> = prepareFit(
      body,
      "right",
      "Index",
    );
    const softIndex: ReturnType<typeof prepareFit> = prepareFit(
      body,
      "right",
      "Index",
      STEP * 1000,
    );

    // 1. Workspace points.
    let worst: number = 0;
    const outside: string[] = [];
    for (const digit of DIGITS) {
      const bones: readonly AutoMovieHumanoidBone[] =
        digit === "Index" ? indexBones : digitBones("right", digit);
      const constraints: readonly (IAutoMovieJointConstraint | null)[] =
        digit === "Index" ? indexConstraints : constraintsOf(bones);
      const fit: ReturnType<typeof prepareFit> =
        digit === "Index" ? fitIndex : prepareFit(body, "right", digit);
      const point: ReturnType<typeof prepareSurfacePoint> =
        digit === "Index"
          ? indexTip
          : prepareSurfacePoint(
              body,
              `${digit.toLowerCase()}TipRight` as AutoMovieHumanoidRegion,
            );
      const validate: readonly (
        | ReturnType<typeof AutoMovieEngineKinematics.prepareValidateJointRom>
        | undefined
      )[] = constraints.map(
        (constraint: IAutoMovieJointConstraint | null, i: number) =>
          constraint === null
            ? undefined
            : AutoMovieEngineKinematics.prepareValidateJointRom(
                bones[i]!,
                constraint,
              ),
      );
      for (let k: number = 0; k < 6; k++) {
        const goal: IAutoMoviePose = posed(
          body,
          random(bones, constraints, draw),
        );
        const target: IAutoMovieVector3 = point(goal);
        const result: IAutoMovieFitDigitToTarget.IResult = fit(neutral, target);
        worst = Math.max(worst, result.residual);
        // The rig's own ranges, read by the engine's range validator (the
        // verdicts' measure), not by the clamp the fit projects with: a
        // thumb base gated by swing and twist is judged by its cone.
        for (const [i, j] of result.joints.entries()) {
          const collector: IAutoMovieViolationCollector =
            new AutoMovieEngineViolationCollector();
          validate[i]?.(j, j.bone, collector);
          for (const item of collector.items)
            outside.push(JSON.stringify(item).slice(0, 160));
        }
      }
    }
    check(
      `every workspace point is reached within 0.5 mm (worst ${(worst * 1000).toFixed(3)} mm)`,
      worst <= REACH,
    );
    check(
      `no fitted joint leaves its range (${outside.slice(0, 4).join("; ")})`,
      outside.length === 0,
    );

    // 2. Out of reach.
    const rest: IAutoMovieVector3 = indexTip(neutral);
    const far: IAutoMovieVector3 = AutoMovieEngineVector3.add(rest, {
      x: -0.2,
      y: 0,
      z: 0,
    });
    const beyond: IAutoMovieFitDigitToTarget.IResult = fitIndex(neutral, far);
    let nearest: number = Infinity;
    for (let k: number = 0; k < 200; k++) {
      const pose: IAutoMoviePose = posed(
        body,
        random(indexBones, indexConstraints, draw),
      );
      nearest = Math.min(
        nearest,
        AutoMovieEngineVector3.length(
          AutoMovieEngineVector3.subtract(indexTip(pose), far),
        ),
      );
    }
    check(
      `an unreachable point leaves ${beyond.residual.toFixed(4)} m, the reached point's own distance, and no sampled point is nearer by more than 0.5 mm`,
      Math.abs(
        beyond.residual -
          AutoMovieEngineVector3.length(
            AutoMovieEngineVector3.subtract(beyond.point, far),
          ),
      ) <= REACH && beyond.residual <= nearest + REACH,
    );

    // 3. Continuity along a path.
    const start: IAutoMoviePose = posed(body, [
      { bone: "rightIndexProximal", flexion: 30, abduction: 0, twist: null },
      {
        bone: "rightIndexIntermediate",
        flexion: 30,
        abduction: null,
        twist: null,
      },
      { bone: "rightIndexDistal", flexion: 20, abduction: null, twist: null },
    ]);
    const origin: IAutoMovieVector3 = indexTip(start);
    // The path runs from the tip toward the finger's knuckle, so it stays
    // inside the workspace: a path that drew the tip away would straighten
    // the finger toward its full reach, the kinematic singularity where the
    // joints' rate per millimetre grows without bound and no continuity is
    // owed (#3444 asks it of targets the digit reaches).
    const initial: IAutoMovieResolvedBones =
      body.poseResolution.resolveMap(start);
    const knuckle: IAutoMovieVector3 =
      initial[AutoMovieEngineBoneIndex.rightIndexProximal]!.worldPosition;
    const inward: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
      AutoMovieEngineVector3.subtract(knuckle, origin),
    );
    let jump: number = 0;
    let pathMiss: number = 0;
    let where: string = "";
    let previous: IAutoMovieJointPose[] | undefined;
    for (let mm: number = 0; mm <= 20; mm++) {
      const result: IAutoMovieFitDigitToTarget.IResult = fitIndex(
        previous === undefined ? start : posed(body, previous),
        AutoMovieEngineVector3.add(
          origin,
          AutoMovieEngineVector3.scale(inward, mm / 1000),
        ),
        // Continuation: each fit seeded from the one before, as a caller
        // following a moving target does.
      );
      pathMiss = Math.max(pathMiss, result.residual);
      if (previous !== undefined)
        result.joints.forEach((j: IAutoMovieJointPose, i: number): void => {
          const moved: number = Math.max(
            Math.abs((j.flexion ?? 0) - (previous![i]!.flexion ?? 0)),
            Math.abs((j.abduction ?? 0) - (previous![i]!.abduction ?? 0)),
          );
          if (moved > jump) {
            jump = moved;
            where = `${mm} mm, ${j.bone} from ${JSON.stringify(previous![i])} to ${JSON.stringify(j)}, residual ${(result.residual * 1000).toFixed(3)} mm`;
          }
        });
      previous = result.joints;
    }
    check(
      `a target moved 1 mm at a time moves no joint more than 5 degrees (largest ${jump.toFixed(2)}, at ${where})`,
      jump <= STEP,
    );
    check(
      `every target of the path is reached within 0.5 mm (worst ${(pathMiss * 1000).toFixed(3)} mm)`,
      pathMiss <= REACH,
    );

    // 3b. The cosine rule for the chain divided at either internal hinge:
    // L-d = ab/(2L) theta² near full extension, with theta in radians.
    // The least curvature gives the widest band required by #3444's rate.
    const middle: IAutoMovieVector3 =
      initial[AutoMovieEngineBoneIndex.rightIndexIntermediate]!.worldPosition;
    const distal: IAutoMovieVector3 =
      initial[AutoMovieEngineBoneIndex.rightIndexDistal]!.worldPosition;
    const proximalLength: number = AutoMovieEngineVector3.length(
      AutoMovieEngineVector3.subtract(middle, knuckle),
    );
    const middleLength: number = AutoMovieEngineVector3.length(
      AutoMovieEngineVector3.subtract(distal, middle),
    );
    const tipLength: number = AutoMovieEngineVector3.length(
      body.surfaces.regions.indexTipRight.point,
    );
    const chainLength: number = proximalLength + middleLength + tipLength;
    const curvature: number =
      (Math.min(
        proximalLength * (middleLength + tipLength),
        (proximalLength + middleLength) * tipLength,
      ) /
        (2 * chainLength)) *
      (Math.PI / 180) ** 2;
    const softWidth: number = 1 / (4 * curvature * (STEP * 1000) ** 2);
    const interiorTarget: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      origin,
      AutoMovieEngineVector3.scale(inward, 0.02),
    );
    check(
      "soft reach leaves a target below its band bit-identical",
      JSON.stringify(fitIndex(start, interiorTarget)) ===
        JSON.stringify(softIndex(start, interiorTarget)),
    );

    // Through full reach, the tip follows the independently eased radius.
    // Its residual continues to report the original target's distance.
    let swing: number = 0;
    let at: string = "";
    let before: IAutoMovieFitDigitToTarget.IResult | undefined;
    let shrinks: boolean = false;
    let radialMiss: number = 0;
    for (let mm: number = 0; mm <= 20; mm++) {
      const target: IAutoMovieVector3 = AutoMovieEngineVector3.add(origin, {
        x: 0,
        y: -mm / 1000,
        z: 0,
      });
      const distance: number = AutoMovieEngineVector3.length(
        AutoMovieEngineVector3.subtract(target, knuckle),
      );
      const expected: number =
        distance <= chainLength - softWidth
          ? distance
          : chainLength -
            softWidth *
              Math.exp(-(distance - chainLength + softWidth) / softWidth);
      const result: IAutoMovieFitDigitToTarget.IResult = softIndex(
        before === undefined ? start : posed(body, before.joints),
        target,
      );
      radialMiss = Math.max(
        radialMiss,
        Math.abs(
          AutoMovieEngineVector3.length(
            AutoMovieEngineVector3.subtract(result.point, knuckle),
          ) - expected,
        ),
      );
      if (before !== undefined) {
        result.joints.forEach((j: IAutoMovieJointPose, i: number): void => {
          const moved: number = Math.max(
            Math.abs((j.flexion ?? 0) - (before!.joints[i]!.flexion ?? 0)),
            Math.abs((j.abduction ?? 0) - (before!.joints[i]!.abduction ?? 0)),
          );
          if (moved > swing) {
            swing = moved;
            at = `${mm} mm, ${j.bone}`;
          }
        });
        if (before.residual > REACH && result.residual < before.residual)
          shrinks = true;
      }
      before = result;
    }
    check(
      `a target drawn past full reach moves no joint more than 5 degrees per millimetre (largest ${swing.toFixed(2)}, at ${at})`,
      swing <= STEP,
    );
    check(
      "a target out of reach leaves a residual that grows as it moves away",
      !shrinks,
    );
    check(
      `soft reach follows its eased radial distance within 0.5 mm (worst ${(radialMiss * 1000).toFixed(3)} mm)`,
      radialMiss <= REACH,
    );

    // 4. Opposition on both stored bodies.
    for (const name of humanFixture.NAMES) {
      const person: IDigitBody =
        name === body.name ? body : await digitBody(name);
      for (const side of ["right", "left"] as const) {
        const pinch: IAutoMoviePose = posed(person, [
          {
            bone: `${side}IndexProximal`,
            flexion: 48,
            abduction: 0,
            twist: null,
          },
          {
            bone: `${side}IndexIntermediate`,
            flexion: 50,
            abduction: null,
            twist: null,
          },
          {
            bone: `${side}IndexDistal`,
            flexion: 25,
            abduction: null,
            twist: null,
          },
        ]);
        const pad: IAutoMovieVector3 = prepareSurfacePoint(
          person,
          side === "right" ? "indexPadRight" : "indexPadLeft",
        )(pinch);
        const result: IAutoMovieFitDigitToTarget.IResult = prepareFit(
          person,
          side,
          "Thumb",
        )(pinch, pad);
        check(
          `${name} ${side}: the thumb tip reaches the pinching index pad within 1 mm (${(result.residual * 1000).toFixed(3)} mm)`,
          result.residual <= PINCH,
        );
      }
    }

    // 6. A radial rate is a positive rate, not a division by zero.
    for (const rate of [0, -1]) {
      let refused: boolean = false;
      try {
        prepareFit(body, "right", "Index", rate);
      } catch (error: unknown) {
        // Only the fit's own refusal counts; any other error is a crash.
        refused = error instanceof Error && error.message === "A digit fit's rate must be positive";
      }
      check(`rate ${rate} is refused`, refused);
    }
    assert.deepEqual(complaints, [], "the digit fit");
  });
});

describe("AutoMovieEngineKinematicsChains digit curl to contact", (): void => {
  /**
   * Digit kinematics on the humanoid hand: `prepareFitDigitToTarget` puts a point of the
   * distal phalanx on a world point with the digit's own joints, and
   * `AutoMovieEngineKinematicsChains.prepareCurlChainUntilContact` closes a chain
   * proximal first until a phalanx touches a collider or its range stops it.
   *
   * Fixture: the average adult's left index finger (proximal, intermediate,
   * distal), read with the humanoid axes and rest frames; the effector is the
   * distal joint; the target T is where the finger flexed (30, 20, 10) puts it.
   *
   * Scenarios:
   *
   * 1. From rest, the fit reaches T within 1e-5 m and reports that residual.
   * 2. No joints and a zero rate are refused.
   * 3. With no collider the curl flexes every joint, the gap positive.
   * 4. A 0.2 m sphere centred on the finger's base keeps the chain where it is, and
   *    the gap is the proximal phalanx's own: its segment starts at the centre,
   *    so it lies 0.2 m inside, less that phalanx's radius (10 mm, wider than the
   *    8 and 6 mm of the phalanges after it); a zero step is refused.
   * 5. A chain without one positive radius per bone is refused.
   * 6. A thicker chain stops earlier on a small sphere in its path: each phalanx
   *    closes on its own radius.
   * 7. A 0.5 mm pin where the fingertip passes at 60 degrees of proximal flexion,
   *    far beyond the steps the curl skips unread from rest, still stops the
   *    proximal joint short of 60 degrees with the chain touching it.
   * 8. A 5 mm proximal overlap cannot admit either a deeper overlap or one that
   *    extends beyond the neutral footprint along two parallel cores.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Covers reaching, free curl, contact-limited curl and malformed joint or rate controls.
   * @evidence contracts/development/testing.md#behavioral-verification Resolves a real stock digit fixture, then calls the fitting and curl operations directly. It compares the target residual and probes a collider at the finger base.
   * @evidence contracts/development/testing.md#independent-expectations Forward posing a stated bent digit supplies a reachable world target independently of the inverse solve. Without a collider the joints can curl, while the enclosing sphere yields no positive clearance at the initial pose.
   */
  test("digit kinematics on the humanoid hand: prepareFitDigitToTarget puts a point of the distal phalanx on a world point with the digit's own joints, and AutoMovieEngineKinematicsChains.prepareCurlChainUntilContact closes a chain proximal first until a phalanx touches a collider or its range stops it", async (): Promise<void> => {
    const body: IHumanFixture = await humanFixture("m-average");
    const skeleton = body.skeleton;
    const jointAxes = AutoMovieEngineKinematics.skeletonJointAxes(
      skeleton,
      AutoMovieEngineHumanoidJointAxes,
    );
    const bones: AutoMovieHumanoidBone[] = [
      "leftIndexProximal",
      "leftIndexIntermediate",
      "leftIndexDistal",
    ];
    const rest: IAutoMoviePose = {
      skeleton: skeleton.id,
      root: null,
      joints: [],
    };
    const topology: IAutoMovieSkeletonTopology =
      AutoMovieEngineKinematics.indexSkeletonTopology(skeleton);
    const world: (pose: IAutoMoviePose) => IAutoMovieResolvedBones =
      AutoMovieEngineSkeletonPose.prepareSkeletonPoseResolution(
        skeleton,
        jointAxes,
        AutoMovieEngineHumanoidRestFrame,
        topology,
      ).prepareBones(bones).map;
    const [proximalIndex, middleIndex, distalIndex] = bones.map(
      (name: AutoMovieHumanoidBone): number => AutoMovieEngineBoneIndex[name],
    );
    const flexed: IAutoMoviePose = {
      ...rest,
      joints: bones.map((bone: AutoMovieHumanoidBone, i: number) => ({
        bone,
        flexion: [30, 20, 10][i]!,
        abduction: null,
        twist: null,
      })),
    };
    const target: IAutoMovieVector3 = world(flexed)[distalIndex!]!.worldPosition;
    const input: AutoMovieEngineKinematics.IDigitFit = {
      skeleton,
      bones,
      effector: {
        bone: "leftIndexDistal",
        point: { x: 0, y: 0, z: 0 },
        normal: { x: 0, y: 1, z: 0 },
      },
      jointAxes,
      topology,
      restFrames: AutoMovieEngineHumanoidRestFrame,
    };

    // 1.
    const fitted = AutoMovieEngineKinematics.prepareFitDigitToTarget(input)(
      rest,
      target,
    );
    assert.ok(fitted.residual <= 1e-5 &&
        Math.abs(
          AutoMovieEngineVector3.distance(fitted.point, target) - fitted.residual,
        ) <= 1e-12, "reached");

    // 2.
    assert.ok(throwsError(
        (): unknown =>
          AutoMovieEngineKinematics.prepareFitDigitToTarget({
            ...input,
            bones: [],
          }),
        "needs the digit's joints",
      ), "no joints");
    assert.ok(throwsError(
        (): unknown =>
          AutoMovieEngineKinematics.prepareFitDigitToTarget({
            ...input,
            rate: 0,
          }),
        "rate must be positive",
      ), "rate");

    // 3.
    const chain: IAutoMovieCurlChainUntilContact.IChain = {
      bones,
      tip: { x: 0, y: 0, z: 0 },
      radii: [0.01, 0.008, 0.006],
    };
    const curlInput: Omit<
      IAutoMovieCurlChainUntilContact.IInput,
      "pose" | "colliders"
    > = {
      skeleton,
      chains: [chain],
      jointAxes,
      topology,
      restFrames: AutoMovieEngineHumanoidRestFrame,
    };
    const curl: ReturnType<
      typeof AutoMovieEngineKinematicsChains.prepareCurlChainUntilContact
    > = AutoMovieEngineKinematicsChains.prepareCurlChainUntilContact(curlInput);
    const free = curl(rest, []);
    assert.ok(free.chains[0]!.flexion.every((f: number): boolean => f > 0) &&
        free.chains[0]!.gap > 0, "free curl");

    // 4.
    const neutral: IAutoMovieResolvedBones = world(rest);
    const base: IAutoMovieVector3 = neutral[proximalIndex!]!.worldPosition;
    const blocked = curl(rest, [
      {
        shape: {
          id: "ball",
          material: "default",
          transform: {
            position: { x: 0, y: 0, z: 0 },
            rotation: AutoMovieEngineQuaternion.identity(),
          },
          kind: "sphere",
          radius: 0.2,
        },
        frame: {
          position: base,
          rotation: AutoMovieEngineQuaternion.identity(),
        },
      },
    ]);
    assert.ok(blocked.chains[0]!.flexion.every((f: number): boolean => f === 0) &&
        Math.abs(blocked.chains[0]!.gap - (-0.2 - 0.01)) <= 1e-12, "blocked");
    assert.ok(throwsError(
        (): unknown =>
          AutoMovieEngineKinematicsChains.prepareCurlChainUntilContact({
            ...curlInput,
            step: 0,
          }),
        "curl step must be positive",
      ), "step");

    // 5.
    for (const radii of [
      [0.01, 0.008],
      [0.01, 0, 0.006],
    ])
      assert.ok(throwsError(
          (): unknown =>
            AutoMovieEngineKinematicsChains.prepareCurlChainUntilContact({
              ...curlInput,
              chains: [{ ...chain, radii }],
            })(rest, []),
          "one positive radius for each of its bones",
        ), `radii ${JSON.stringify(radii)}`);

    // 6. Each phalanx closes on its own radius: a small sphere where the distal
    // joint passes at 45 degrees of proximal flexion stops a thicker chain
    // earlier.
    const crossing: IAutoMovieVector3 = world({
      ...rest,
      joints: [
        {
          bone: "leftIndexProximal",
          flexion: 45,
          abduction: null,
          twist: null,
        },
      ],
    })[distalIndex!]!.worldPosition;
    function curled(radii: readonly number[]): readonly number[] {
      return AutoMovieEngineKinematicsChains.prepareCurlChainUntilContact({
        ...curlInput,
        chains: [{ ...chain, radii }],
      })(rest, [
        {
          shape: {
            id: "pin",
            material: "default",
            transform: {
              position: { x: 0, y: 0, z: 0 },
              rotation: AutoMovieEngineQuaternion.identity(),
            },
            kind: "sphere",
            radius: 0.005,
          },
          frame: {
            position: crossing,
            rotation: AutoMovieEngineQuaternion.identity(),
          },
        },
      ]).chains[0]!.flexion;
    }
    const thin: readonly number[] = curled([0.008, 0.008, 0.008]);
    const thick: readonly number[] = curled([0.012, 0.012, 0.012]);
    assert.ok(thick[0]! < thin[0]!, "a thicker chain stops earlier");

    // 7. A step is skipped unread only where the gap already read clears it, so
    // a thin pin far along the fingertip's path still stops the finger.
    const far: IAutoMovieVector3 = world({
      ...rest,
      joints: [
        {
          bone: "leftIndexProximal",
          flexion: 60,
          abduction: null,
          twist: null,
        },
      ],
    })[distalIndex!]!.worldPosition;
    const pinned = AutoMovieEngineKinematicsChains.prepareCurlChainUntilContact({
      ...curlInput,
      chains: [{ ...chain, radii: [0.004, 0.004, 0.004] }],
    })(rest, [
      {
        shape: {
          id: "pin",
          material: "default",
          transform: {
            position: { x: 0, y: 0, z: 0 },
            rotation: AutoMovieEngineQuaternion.identity(),
          },
          kind: "sphere",
          radius: 0.0005,
        },
        frame: {
          position: far,
          rotation: AutoMovieEngineQuaternion.identity(),
        },
      },
    ]).chains[0]!;
    assert.ok(pinned.flexion[0]! > 50 &&
        pinned.flexion[0]! < 60 &&
        pinned.gap > 0 &&
        pinned.gap <= 1e-6, "a thin pin far along the path stops the finger");

    // 8. An overlapping pair of parallel cores has the same depth everywhere.
    const proximal: IAutoMovieResolvedBone = neutral[proximalIndex!]!;
    const axis: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      neutral[middleIndex!]!.worldPosition,
      base,
    );
    const normal: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
      AutoMovieEngineVector3.cross(axis, { x: 0, y: 1, z: 0 }),
    );
    const orientation = AutoMovieEngineMath.rotationBetween(
      { x: 0, y: 1, z: 0 },
      axis,
    );
    const single: IAutoMovieCurlChainUntilContact.IChain = {
      bones: [bones[0]!],
      tip: AutoMovieEngineQuaternion.rotateVector(
        AutoMovieEngineQuaternion.inverse(proximal.worldRotation),
        axis,
      ),
      radii: [0.01],
    };
    const curlSingle: ReturnType<
      typeof AutoMovieEngineKinematicsChains.prepareCurlChainUntilContact
    > = AutoMovieEngineKinematicsChains.prepareCurlChainUntilContact({
      ...curlInput,
      chains: [single],
    });
    function adjacent(separation: number, direction: 1 | -1): number {
      return curlSingle(rest, [
        {
          shape: {
            id: "adjacent",
            material: "default",
            transform: {
              position: AutoMovieEngineVector3.scale(axis, direction / 2),
              rotation: orientation,
            },
            kind: "capsule",
            radius: 0.01,
            halfLength: AutoMovieEngineVector3.length(axis) / 2,
          },
          frame: {
            position: AutoMovieEngineVector3.addScaled(base, normal, separation),
            rotation: AutoMovieEngineQuaternion.identity(),
          },
          restOverlap: {
            bone: bones[0]!,
            depth: 0.005,
            chainShare: 0.5,
            colliderShare: 0.5,
          },
        },
      ]).chains[0]!.gap;
    }
    assert.ok(adjacent(0.015, -1) > 0 &&
        Math.abs(adjacent(0.012, -1) + 0.003) <= 1e-8 &&
        Math.abs(adjacent(0.015, 1) + 0.005) <= 1e-8, "common roots may overlap only up to their depth and footprint");
  });
});

describe("AutoMovieEngineKinematics digit plane fitting", (): void => {
  /**
   * A digit fit asked a face contact (`plane`) meets the face's plane and its
   * facing, where the same target as an exact point with a normal misses the
   * facing.
   *
   * Scenarios:
   *
   * 1. On a stored body's neutral right hand, ask the index pad onto a plane 4 mm
   *    beyond the pad along a facing tilted 25 degrees from the pad's own about
   *    the finger's flexion axis, the target point 25 mm along the plane.
   * 2. With `plane`, the pad lies on the plane within 0.1 mm and faces against
   *    it within half a degree, and `residual` is that plane distance.
   * 3. Without `plane`, the same target and normal ask an exact point first,
   *    and the pad's facing misses the normal by more than with `plane`.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the face contact, its two conditions and the point-first contrast.
   * @evidence contracts/development/testing.md#behavioral-verification Runs the engine's digit fit on a stored body's rig and reads the fitted pad's frame.
   * @evidence contracts/development/testing.md#independent-expectations A plane and a facing are three conditions a finger's three effective freedoms meet; the plane distance is the pad's offset from the target along the normal, and the facing error the angle between the pad's normal and the asked one.
   */
  test("A digit fit asked a face contact (plane) meets the face's plane and its facing, where the same target as an exact point with a normal misses the facing", async (): Promise<void> => {
    const body: IHumanFixture = await humanFixture("m-average");
    const topology: IAutoMovieSkeletonTopology =
      AutoMovieEngineKinematics.indexSkeletonTopology(body.skeleton);
    const pose: IAutoMoviePose = {
      skeleton: body.skeleton.id,
      root: null,
      joints: [],
    };
    const region: IAutoMovieHumanoidSurfaces.IFrame =
      body.surfaces.regions.indexPadRight;
    const bone: IAutoMovieResolvedBone =
      AutoMovieEngineKinematics.prepareResolvePose(
        body.skeleton,
        AutoMovieEngineHumanoidJointAxes,
        AutoMovieEngineHumanoidRestFrame,
        topology,
        [region.bone],
      )(pose)[0]!;
    const pad: ReturnType<
      ReturnType<
        typeof AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePlace
      >
    > =
      AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePlace(
        region,
      )(bone);
    const own: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(pad.normal);
    // Tilt the facing 25 degrees about the finger's flexion axis: the right
    // hand's fingers point -X at rest and its pad faces -Y, so the axis is +Z
    // made square to the pad's normal. A pad turns about that axis by flexion;
    // it cannot roll about the finger's own length.
    const across: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
      AutoMovieEngineVector3.addScaled({ x: 0, y: 0, z: 1 }, own, -own.z),
    );
    const facing: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      AutoMovieEngineQuaternion.prepareAxisAngle(across)(25),
      own,
    );
    const inPlane: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
      AutoMovieEngineVector3.cross(facing, across),
    );
    const target: IAutoMovieVector3 = AutoMovieEngineVector3.addScaled(
      AutoMovieEngineVector3.addScaled(pad.point, facing, 0.004),
      inPlane,
      0.025,
    );
    const fit: ReturnType<
      typeof AutoMovieEngineKinematics.prepareFitDigitToTarget
    > = AutoMovieEngineKinematics.prepareFitDigitToTarget({
      skeleton: body.skeleton,
      topology,
      bones: AutoMovieEngineKinematics.humanoidDigitBones("rightIndex"),
      effector: { bone: region.bone, point: region.point, normal: region.normal },
      coupling: 2 / 3,
      jointAxes: AutoMovieEngineHumanoidJointAxes,
      restFrames: AutoMovieEngineHumanoidRestFrame,
    });
    function miss(result: IAutoMovieFitDigitToTarget.IResult): number {
      return (
        (Math.acos(
          Math.min(
            1,
            AutoMovieEngineVector3.dot(
              AutoMovieEngineVector3.normalize(result.normal),
              facing,
            ),
          ),
        ) *
          180) /
        Math.PI
      );
    }
    const face: IAutoMovieFitDigitToTarget.IResult = fit(
      pose,
      target,
      facing,
      true,
    );
    const distance: number = AutoMovieEngineVector3.dot(
      AutoMovieEngineVector3.subtract(face.point, target),
      facing,
    );
    assert.ok(Math.abs(distance) <= 1e-4 && miss(face) <= 0.5, `the pad lies on the plane (${(distance * 1000).toFixed(4)} mm) and faces it (${miss(face).toFixed(3)} degrees)`);
    assert.ok(Math.abs(face.residual - Math.abs(distance)) <= 1e-12, "the residual is the plane distance");
    const point: IAutoMovieFitDigitToTarget.IResult = fit(pose, target, facing);
    assert.ok(miss(point) > miss(face), `a point-first fit misses the facing more (${miss(point).toFixed(3)} degrees)`);
  });
});

describe("AutoMovieEngineKinematics curl colliders", (): void => {
  /**
   * A curled chain's gap is the least over every collider, whichever colliders
   * its reading skips by their bounds, including colliders it lies inside.
   *
   * Fixture: the average adult's left index finger at rest, phalanx radii 10, 8
   * and 6 mm. The proximal phalanx's segment starts at the finger's base, so a
   * sphere centred there holds it: its signed distance to the sphere is minus the
   * sphere's radius, and its gap that less the phalanx's 10 mm radius. A chain
   * inside a collider does not move, and its reported gap is the least over the
   * colliders.
   *
   * Scenarios:
   *
   * 1. A 50 mm sphere at the base, listed first, and a 200 mm sphere at the base,
   *    listed second: the chain stays at rest and its gap is the deeper sphere's,
   *    -0.2 - 0.01 m, not the first one's.
   * 2. The same with a 10 mm sphere 10 m away added between them: the far sphere
   *    changes neither the angles nor the gap.
   * 3. The 50 mm sphere alone: the gap is -0.05 - 0.01 m.
   */
  test("A curled chain's gap is the least over every collider, whichever colliders its reading skips by their bounds, including colliders it lies inside", async (): Promise<void> => {
    const { skeleton } = await humanFixture("m-average");
    const topology: IAutoMovieSkeletonTopology =
      AutoMovieEngineKinematics.indexSkeletonTopology(skeleton);
    const jointAxes = AutoMovieEngineKinematics.skeletonJointAxes(
      skeleton,
      AutoMovieEngineHumanoidJointAxes,
    );
    const bones: AutoMovieHumanoidBone[] = [
      "leftIndexProximal",
      "leftIndexIntermediate",
      "leftIndexDistal",
    ];
    const rest: IAutoMoviePose = {
      skeleton: skeleton.id,
      root: null,
      joints: [],
    };
    const resolution = AutoMovieEngineSkeletonPose.prepareSkeletonPoseResolution(
      skeleton,
      jointAxes,
      AutoMovieEngineHumanoidRestFrame,
      topology,
    );
    const base: IAutoMovieVector3 = resolution
      .prepareBones(["leftIndexProximal"])
      .resolve(rest)[0]!.worldPosition;
    const curl = AutoMovieEngineKinematicsChains.prepareCurlChainUntilContact({
      skeleton,
      chains: [{ bones, tip: { x: 0, y: 0, z: 0 }, radii: [0.01, 0.008, 0.006] }],
      jointAxes,
      restFrames: AutoMovieEngineHumanoidRestFrame,
      topology,
      resolution,
    });

    /** A sphere collider of a radius centred at a world point. */
    function sphere(
      id: string,
      radius: number,
      at: IAutoMovieVector3,
    ): IAutoMovieCurlChainUntilContact.ICollider {
      return {
        shape: {
          id,
          material: "default",
          transform: {
            position: { x: 0, y: 0, z: 0 },
            rotation: AutoMovieEngineQuaternion.identity(),
          },
          kind: "sphere",
          radius,
        },
        frame: { position: at, rotation: AutoMovieEngineQuaternion.identity() },
      };
    }

    const shallow: IAutoMovieCurlChainUntilContact.ICollider = sphere(
      "shallow",
      0.05,
      base,
    );
    const deep: IAutoMovieCurlChainUntilContact.ICollider = sphere(
      "deep",
      0.2,
      base,
    );
    const far: IAutoMovieCurlChainUntilContact.ICollider = sphere("far", 0.01, {
      x: base.x + 10,
      y: base.y,
      z: base.z,
    });

    // 1.
    const both: IAutoMovieCurlChainUntilContact.IChainResult = curl(rest, [
      shallow,
      deep,
    ]).chains[0]!;
    assert.ok(both.flexion.every((f: number): boolean => f === 0), "the chain inside both spheres stays at rest");
    assert.ok(nclose(both.gap, -0.2 - 0.01, 1e-12), "its gap is the deeper sphere's");

    // 2.
    const skipped: IAutoMovieCurlChainUntilContact.IChainResult = curl(rest, [
      shallow,
      far,
      deep,
    ]).chains[0]!;
    assert.ok(skipped.flexion.length === both.flexion.length &&
        skipped.flexion.every(
          (f: number, i: number): boolean => f === both.flexion[i],
        ), "a far sphere changes no angle");
    assert.ok(skipped.gap === both.gap, "a far sphere changes no gap");

    // 3.
    assert.ok(nclose(curl(rest, [shallow]).chains[0]!.gap, -0.05 - 0.01, 1e-12), "the shallow sphere alone gives its own gap");
  });
});

describe("AutoMovieEngineKinematics.resolveAutoMovieHumanoidRingModules", (): void => {
  /**
   * A hand phalanx's drawn rings lie within the capsule it collides as, so the
   * drawn finger never reaches past its collider.
   *
   * On the stored m-average person's rest display bones, a hand phalanx's
   * collider is the capsule of its girth radius `r` from its joint toward its
   * next joint, or toward its tip with the cap ending at the tip
   * (`AutoMovieHumanCanonicalProfile`'s capsule phalanges): the segment from the
   * joint to the tip set back by `min(r, span)`, inflated by `r`.
   *
   * 1. Every ring point of every hand phalanx module of both hands lies within that
   *    capsule, to 1e-9 m.
   * 2. A hand leaf longer than its radius ends on a ring of radius `r / 2` set back
   *    from the tip by `r (1 - sqrt(3) / 2)`, so its points lie on the cap, at
   *    `r` from the cap's centre to 1e-9 m.
   * 3. A toe leaf, whose collider is the hull of its own rings, keeps its end ring
   *    centred on its tip.
   */
  test("A hand phalanx's drawn rings lie within the capsule it collides as, so the drawn finger never reaches past its collider", (): void => {
    const person: IMotionHumanPerson = MOTION_HUMAN_PEOPLE["m-average"];
    const body: IAutoMovieHumanCanonicalBody.IBody =
      AutoMovieHumanCanonicalBody.prepare(person.params, {
        mass: person.mass,
        id: "m-average",
      });
    const bones: readonly IAutoMovieHumanBindBone[] =
      AutoMovieHumanCanonicalBody.display(body).bones;
    const byName: Map<string, IAutoMovieHumanBindBone> = new Map(
      bones.map(
        (b: IAutoMovieHumanBindBone): [string, IAutoMovieHumanBindBone] => [
          b.bone,
          b,
        ],
      ),
    );
    const modules: IAutoMovieResolveHumanoidRingModules.IModule[] =
      AutoMovieEngineKinematics.resolveAutoMovieHumanoidRingModules(bones);
    const digit: RegExp =
      /^(?:left|right)(?:Thumb|Index|Middle|Ring|Little)(?:Metacarpal|Proximal|Intermediate|Distal)$/;

    function v(t: readonly [number, number, number]): IAutoMovieVector3 {
      return { x: t[0], y: t[1], z: t[2] };
    }
    function sub(a: IAutoMovieVector3, b: IAutoMovieVector3): IAutoMovieVector3 {
      return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
    }
    function dot(a: IAutoMovieVector3, b: IAutoMovieVector3): number {
      return a.x * b.x + a.y * b.y + a.z * b.z;
    }
    function segmentDistance(
      p: IAutoMovieVector3,
      a: IAutoMovieVector3,
      b: IAutoMovieVector3,
    ): number {
      const ab: IAutoMovieVector3 = sub(b, a);
      const t: number =
        dot(ab, ab) === 0
          ? 0
          : Math.max(0, Math.min(1, dot(sub(p, a), ab) / dot(ab, ab)));
      const q: IAutoMovieVector3 = sub(p, {
        x: a.x + ab.x * t,
        y: a.y + ab.y * t,
        z: a.z + ab.z * t,
      });
      return Math.sqrt(dot(q, q));
    }

    let checked: number = 0;
    for (const module of modules) {
      const bone: IAutoMovieHumanBindBone = byName.get(module.bone)!;
      const child: IAutoMovieHumanBindBone | undefined = bones.find(
        (b: IAutoMovieHumanBindBone): boolean => b.parent === bone.bone,
      );
      if (digit.test(bone.bone)) {
        // The capsule the profile builds for the phalanx.
        const from: IAutoMovieVector3 = v(bone.position);
        const leaf: boolean = child === undefined && bone.tip !== null;
        const end: IAutoMovieVector3 =
          child !== undefined ? v(child.position) : v(bone.tip ?? bone.position);
        const axis: IAutoMovieVector3 = sub(end, from);
        const span: number = Math.sqrt(dot(axis, axis));
        const inward: number = leaf ? Math.min(bone.radius, span) : 0;
        const to: IAutoMovieVector3 = {
          x: end.x - (axis.x / span) * inward,
          y: end.y - (axis.y / span) * inward,
          z: end.z - (axis.z / span) * inward,
        };
        // 1.
        const outside: number = Math.max(
          ...module.rings.flatMap(
            (ring: IAutoMovieResolveHumanoidRingModules.IRing): number[] =>
              ring.points.map(
                (p: IAutoMovieVector3): number =>
                  segmentDistance(p, from, to) - bone.radius,
              ),
          ),
        );
        assert.ok(outside <= 1e-9, `${bone.bone}'s rings lie within its capsule (${(outside * 1000).toFixed(6)} mm outside)`);
        // 2.
        if (leaf && span > bone.radius) {
          const last: IAutoMovieResolveHumanoidRingModules.IRing =
            module.rings[module.rings.length - 1]!;
          const back: number = Math.sqrt(
            dot(sub(end, last.centre), sub(end, last.centre)),
          );
          assert.ok(Math.abs(back - bone.radius * (1 - Math.sqrt(3) / 2)) <= 1e-9, `${bone.bone}'s end ring is set back r (1 - sqrt(3) / 2) from its tip`);
          assert.ok(last.points.every(
              (p: IAutoMovieVector3): boolean =>
                Math.abs(segmentDistance(p, from, to) - bone.radius) <= 1e-9,
            ), `${bone.bone}'s end ring lies on the capsule's cap`);
        }
        ++checked;
      } else if (/^(?:left|right)(?:Hallux|Toe[2-5])Distal$/.test(bone.bone)) {
        // 3.
        if (bone.tip === null || child !== undefined) continue;
        const last: IAutoMovieResolveHumanoidRingModules.IRing =
          module.rings[module.rings.length - 1]!;
        const tip: IAutoMovieVector3 = v(bone.tip);
        assert.ok(Math.sqrt(dot(sub(tip, last.centre), sub(tip, last.centre))) <= 1e-12, `${bone.bone}'s end ring stays on its tip`);
      }
    }
    assert.deepEqual(checked, 30, "hand phalanx modules checked");
  });
});

describe("AutoMovieEngineKinematics finger ranges", (): void => {
  /**
   * The finger and thumb ranges of motion (#3442).
   *
   * The expected numbers are written here from their sources, not read from the
   * table: the upper values of the active norms of the McGraw-Hill goniometry
   * table (Prentice, "Rehabilitation Techniques for Sports Medicine and Athletic
   * Training", ch. 8: MCP flexion 85-90, extension 30-45, abduction 20-30; PIP
   * flexion 100-115; DIP flexion 80-90, extension 20; thumb MCP flexion 50-55;
   * thumb IP flexion 85-90, extension 0-5) and the thumb carpometacarpal arcs of
   * Cooney, Lucca, Chao and Linscheid 1981 (J Bone Joint Surg Am 63:1371-1381:
   * flexion-extension 53, abduction- adduction 42 degrees), with the
   * carpometacarpal's retroposition behind the palm's plane at the low end of the
   * normal 25-38 degrees of Barakat, Field and Taylor 2013 (Hand 8(2):179-182),
   * and its pronation the 57-degree pronation-supination arc of a
   * three-dimensional CT study in active motion (J Hand Surg Asian Pac Vol 2016,
   * doi:10.1142/S2424835516500120).
   *
   * Scenarios:
   *
   * 1. Every finger and thumb joint of both hands has the range its source gives.
   * 2. A thumb carpometacarpal posture with palmar abduction and in-plane flexion
   *    inside the new range survives `AutoMovieEngineKinematics.clampPose`
   *    unchanged.
   * 3. Every working shape (`relaxed`, `flat`, `point`, `fist`), as the hand owner
   *    writes it (`AutoMovieMotionHumanHand.shape`), survives the clamp
   *    unchanged.
   *
   * The emblems' spread under the clamp is the gesture's, tested in
   * `test_motions_everyday_gesture_emblem_rom`.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Reads the engine's table and clamps hand shapes through `clampPose` on a generated body.
   * @evidence contracts/development/testing.md#independent-expectations The ranges are written from the cited sources; the shapes' angles must survive a clamp that only removes motion outside the anatomy.
   * @evidence contracts/development/common.md#meaningful-documentation Both hands match authored joint ranges. A thumb posture and four working shapes from the public hand owner exercise the clamp's retained anatomy.
   */
  test("the finger and thumb ranges of motion (#3442)", (): void => {
    function range(min: number, max: number): { min: number; max: number } {
      return {
        min,
        max,
      };
    }
    const expected: Record<
      string,
      Pick<IAutoMovieJointConstraint, "flexion" | "abduction" | "twist">
    > = {
      Proximal: {
        flexion: range(-45, 90),
        abduction: range(-30, 30),
        twist: null,
      },
      Intermediate: { flexion: range(0, 115), abduction: null, twist: null },
      Distal: { flexion: range(-20, 90), abduction: null, twist: null },
      ThumbMetacarpal: {
        flexion: range(-25, 42),
        abduction: range(-26.5, 26.5),
        twist: range(-28.5, 28.5),
      },
      ThumbProximal: { flexion: range(0, 55), abduction: null, twist: null },
      ThumbDistal: { flexion: range(-5, 90), abduction: null, twist: null },
    };
    const wrong: string[] = [];
    for (const side of ["left", "right"])
      for (const digit of ["Thumb", "Index", "Middle", "Ring", "Little"])
        for (const segment of digit === "Thumb"
          ? ["Metacarpal", "Proximal", "Distal"]
          : ["Proximal", "Intermediate", "Distal"]) {
          const bone: AutoMovieHumanoidBone =
            `${side}${digit}${segment}` as AutoMovieHumanoidBone;
          const want = expected[digit === "Thumb" ? `Thumb${segment}` : segment]!;
          const have: IAutoMovieJointConstraint | undefined =
            AutoMovieEngineDefaultHumanoidRom[bone];
          function same(
            a: { min: number; max: number } | null | undefined,
            b: { min: number; max: number } | null,
          ): boolean {
        return b === null
              ? a === null || a === undefined
              : a !== null &&
                  a !== undefined &&
                  a.min === b.min &&
                  a.max === b.max;
      }
          const twist = have?.swingTwist ? have.swingTwist.twist : have?.twist;
          if (
            !same(have?.flexion, want.flexion) ||
            !same(have?.abduction, want.abduction) ||
            !same(twist, want.twist)
          )
            wrong.push(bone);
        }
    assert.deepEqual(wrong, [], "every finger and thumb joint has its source's range");

    const body: IAutoMovieMotionHumanBody = motionHumanBody("m-average");
    const clamp = AutoMovieEngineKinematics.prepareClampPose(body.skeleton);
    function clamped(
      joints: Partial<
        Record<AutoMovieHumanoidBone, readonly [number, number, number]>
      >,
    ): Map<AutoMovieHumanoidBone, IAutoMovieJointPose> {
      const pose: IAutoMoviePose = {
        skeleton: body.skeleton.id,
        root: null,
        joints: Object.entries(joints).map(
          ([bone, a]): IAutoMovieJointPose => ({
            bone: bone as AutoMovieHumanoidBone,
            flexion: a![0],
            abduction: a![1],
            twist: a![2],
          }),
        ),
      };
      return new Map(
        clamp(pose).joints.map(
          (
            j: IAutoMovieJointPose,
          ): [AutoMovieHumanoidBone, IAutoMovieJointPose] => [j.bone, j],
        ),
      );
    }
    const saddle = clamped({ rightThumbMetacarpal: [30, 15, 0] }).get(
      "rightThumbMetacarpal",
    )!;
    assert.ok(Math.abs((saddle.flexion ?? 0) - 30) <= 1e-6 &&
        Math.abs((saddle.abduction ?? 0) - 15) <= 1e-6 &&
        Math.abs(saddle.twist ?? 0) <= 1e-6, "a thumb carpometacarpal posture inside the range survives the clamp");

    const moved: string[] = [];
    for (const form of ["relaxed", "flat", "point", "fist"] as const) {
      const shape = motionHandShape(body, "right", form);
      const after = clamped(shape);
      for (const [bone, a] of Object.entries(shape)) {
        const j: IAutoMovieJointPose = after.get(bone as AutoMovieHumanoidBone)!;
        if (
          Math.abs((j.flexion ?? 0) - a![0]) > 1e-6 ||
          Math.abs((j.abduction ?? 0) - a![1]) > 1e-6
        )
          moved.push(`${form}:${bone}`);
      }
    }
    assert.deepEqual(moved, [], "every working shape survives the clamp");
  });
});

describe("AutoMovieEngineKinematics finger surfaces", (): void => {
  /**
   * The digits as the regions spell them, with the rig bone of the phalanx before
   * the distal one.
   */
  const DIGITS: readonly { name: string; bone: string; before: string }[] = [
    { name: "thumb", bone: "Thumb", before: "Proximal" },
    { name: "index", bone: "Index", before: "Intermediate" },
    { name: "middle", bone: "Middle", before: "Intermediate" },
    { name: "ring", bone: "Ring", before: "Intermediate" },
    { name: "little", bone: "Little", before: "Intermediate" },
  ];

  /** A region's world frame under a hand shape. */
  function placed(
    body: IAutoMovieMotionHumanBody,
    pose: IAutoMoviePose,
    region: AutoMovieHumanoidRegion,
  ): { point: IAutoMovieVector3; normal: IAutoMovieVector3 } {
    const frame: IAutoMovieHumanoidSurfaces.IFrame =
      body.surfaces.regions[region];
    const bone: IAutoMovieResolvedBone =
      body.poseResolution.resolveMap(pose)[AutoMovieEngineBoneIndex[frame.bone]]!;
    return AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePlace(
      frame,
    )(bone);
  }

  /** A pose holding one hand shape. */
  function shaped(
    body: IAutoMovieMotionHumanBody,
    form: IAutoMovieMotionHumanHand.Shape,
  ): IAutoMoviePose {
    return {
      skeleton: body.skeleton.id,
      root: null,
      joints: Object.entries(motionHandShape(body, "right", form)).map(
        ([bone, a]): IAutoMovieJointPose => ({
          bone: bone as AutoMovieHumanoidBone,
          flexion: a![0],
          abduction: a![1],
          twist: a![2],
        }),
      ),
    };
  }

  /**
   * The tip and the pad of every digit are surfaces of the body (#3443).
   *
   * Scenarios, on every body of `EXTREMES`:
   *
   * 1. Each tip lies beyond the end of its distal phalanx's joint along the phalanx,
   *    farther out than its pad, and each pad faces the palm's side (its normal's
   *    dot with the palm's normal positive), in the flat hand.
   * 2. In the flat hand the tips of the forefinger to the little finger lie in order
   *    across the hand (toward the little finger's side, -Z of the right hand at
   *    rest); in the fist every finger's pad faces into its curl: its normal
   *    points toward the centre of the circle its three joints lie on (a finger
   *    flexes in one plane, its phalanges chords of that circle, their palmar
   *    sides toward its centre).
   * 3. Both sides are mirror images: each left tip is its right twin with the
   *    lateral coordinate negated.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Resolves generated bodies' surfaces and places them by forward kinematics under hand shapes.
   * @evidence contracts/development/testing.md#independent-expectations Anatomy: a tip ends its digit, a pad faces the palm, fingers lie in order across the hand, a curled pad faces into its finger's curl, the body is mirror-symmetric.
   * @evidence contracts/development/common.md#meaningful-documentation The distal joint and tip have positive separation along each finger. A flat hand checks tip order, and reflected left-right geometry checks paired placement.
   */
  test("the tip and the pad of every digit are surfaces of the body (#3443)", (): void => {
    assert.deepEqual(AutoMovieEngineKinematics.humanoidDigitBones("leftThumb"), ["leftThumbMetacarpal", "leftThumbProximal", "leftThumbDistal"], "the left thumb includes its metacarpal and no intermediate phalanx");
    assert.deepEqual(AutoMovieEngineKinematics.humanoidDigitBones("rightIndex"), ["rightIndexProximal", "rightIndexIntermediate", "rightIndexDistal"], "the right index follows its three phalanges in joint order");
    const complaints: string[] = [];
    for (const name of motionHumanBody.EXTREMES) {
      const body: IAutoMovieMotionHumanBody = motionHumanBody(name);
      const flat: IAutoMoviePose = shaped(body, "flat");
      const fist: IAutoMoviePose = shaped(body, "fist");
      const palm: { point: IAutoMovieVector3; normal: IAutoMovieVector3 } =
        placed(body, flat, "palmRight");
      const bones = body.poseResolution.resolveMap(flat);

      // 1. Tips at the ends, pads on the palm's side.
      for (const d of DIGITS) {
        const distal: IAutoMovieVector3 = bones[AutoMovieEngineBoneIndex[`right${d.bone}Distal` as AutoMovieHumanoidBone]]!.worldPosition;
        const before: IAutoMovieVector3 = bones[AutoMovieEngineBoneIndex[`right${d.bone}${d.before}` as AutoMovieHumanoidBone]]!.worldPosition;
        const along: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
          AutoMovieEngineVector3.subtract(distal, before),
        );
        const tip = placed(
          body,
          flat,
          `${d.name}TipRight` as AutoMovieHumanoidRegion,
        );
        const pad = placed(
          body,
          flat,
          `${d.name}PadRight` as AutoMovieHumanoidRegion,
        );
        const tipOut: number = AutoMovieEngineVector3.dot(
          AutoMovieEngineVector3.subtract(tip.point, distal),
          along,
        );
        const padOut: number = AutoMovieEngineVector3.dot(
          AutoMovieEngineVector3.subtract(pad.point, distal),
          along,
        );
        if (!(tipOut > padOut && tipOut > 0))
          complaints.push(
            `${name} ${d.name}: the tip lies ${(tipOut * 1000).toFixed(1)} mm out along the phalanx, the pad ${(padOut * 1000).toFixed(1)} mm`,
          );
        if (!(AutoMovieEngineVector3.dot(pad.normal, palm.normal) > 0))
          complaints.push(
            `${name} ${d.name}: the pad does not face the palm's side`,
          );
      }

      // 2. Order across the flat hand, and pads into the fist.
      const across: number[] = DIGITS.slice(1).map(
        (d): number =>
          placed(body, flat, `${d.name}TipRight` as AutoMovieHumanoidRegion).point
            .z,
      );
      if (
        !across.every(
          (z: number, i: number): boolean => i === 0 || z < across[i - 1]!,
        )
      )
        complaints.push(
          `${name}: the flat tips do not lie in order across the hand (${across.map((z) => z.toFixed(3)).join(", ")})`,
        );
      const joints: IAutoMovieResolvedBones =
        body.poseResolution.resolveMap(fist);
      for (const d of DIGITS.slice(1)) {
        const pad = placed(
          body,
          fist,
          `${d.name}PadRight` as AutoMovieHumanoidRegion,
        );
        // The curl's centre: a finger flexes in one plane, so its three joints
        // (knuckle, middle and end) lie on one circle, its phalanges chords of
        // it, and a chord's palmar side faces the circle's centre when the
        // finger flexes palmward. That centre is the joints' circumcentre:
        // a + (|ac|^2 (ab x ac) x ab + |ab|^2 ac x (ab x ac)) / (2 |ab x ac|^2).
        const [a, b, c] = (["Proximal", "Intermediate", "Distal"] as const).map(
          (s: string): IAutoMovieVector3 =>
            joints[AutoMovieEngineBoneIndex[`right${d.bone}${s}` as AutoMovieHumanoidBone]]!
              .worldPosition,
        ) as [IAutoMovieVector3, IAutoMovieVector3, IAutoMovieVector3];
        const ab: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(b, a);
        const ac: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(c, a);
        const n: IAutoMovieVector3 = AutoMovieEngineVector3.cross(ab, ac);
        const centre: IAutoMovieVector3 = AutoMovieEngineVector3.add(
          a,
          AutoMovieEngineVector3.scale(
            AutoMovieEngineVector3.add(
              AutoMovieEngineVector3.scale(
                AutoMovieEngineVector3.cross(n, ab),
                AutoMovieEngineVector3.dot(ac, ac),
              ),
              AutoMovieEngineVector3.scale(
                AutoMovieEngineVector3.cross(ac, n),
                AutoMovieEngineVector3.dot(ab, ab),
              ),
            ),
            1 / (2 * AutoMovieEngineVector3.dot(n, n)),
          ),
        );
        if (
          !(
            AutoMovieEngineVector3.dot(
              pad.normal,
              AutoMovieEngineVector3.subtract(centre, pad.point),
            ) > 0
          )
        )
          complaints.push(
            `${name} ${d.name}: the curled pad does not face into the fist`,
          );
      }

      // 3. Mirror symmetry of the rest frames.
      for (const d of DIGITS)
        for (const kind of ["Tip", "Pad"]) {
          const l =
            body.surfaces.regions[
              `${d.name}${kind}Left` as AutoMovieHumanoidRegion
            ];
          const r =
            body.surfaces.regions[
              `${d.name}${kind}Right` as AutoMovieHumanoidRegion
            ];
          if (
            !(
              l.point.x === -r.point.x &&
              l.point.y === r.point.y &&
              l.point.z === r.point.z
            )
          )
            complaints.push(
              `${name} ${d.name}${kind}: the left frame is not the right's mirror`,
            );
        }
    }
    assert.deepEqual(complaints, [], "every digit's tip and pad");
  });
});

describe("AutoMovieEngineMotionKinematics.prepareFitChainToTarget", (): void => {
  /** How near a fitted hand's rotation lies to its demand, degrees. */
  const TURN: number = 1e-3;

  /** How near a mirrored fit's clinical angles lie to the original's, degrees. */
  const MIRROR: number = 1e-5;

  /** The right arm's bones and their left twins. */
  const TWINS: Readonly<
    Partial<Record<AutoMovieHumanoidBone, AutoMovieHumanoidBone>>
  > = {
    rightUpperArm: "leftUpperArm",
    rightLowerArm: "leftLowerArm",
    rightHand: "leftHand",
  };

  /**
   * `prepareFitChainToTarget` fits a two-bone chain to a target point and, given one, an
   * effector rotation: the wrist takes the demand, the forearm's twist supplying
   * only the part of it about the forearm's axis (`solveDistalTwist`), and the
   * fit is left-right symmetric, a mirrored target and demand giving the mirrored
   * clinical angles.
   *
   * The stored average adult rig supplies the skeleton and topology.
   * The target is ahead of the shoulder. The pose authors -20 degrees of
   * wrist flexion and -10 degrees of wrist abduction.
   *
   * The demands turn the fitted hand 12 degrees about the forearm's axis,
   * across it and between.
   *
   * Scenarios:
   *
   * 1. The hand reaches each demand within a thousandth of a degree.
   * 2. The forearm's twist changes by no more than the demand's 12 degrees, and by
   *    exactly that about its own axis.
   * 3. The left arm fitted to the mirrored target and the reflected demand takes the
   *    right arm's clinical angles.
   * 4. With the right wrist's twist zero moved 15 degrees by its rest frame, the
   *    hand still reaches a demand turned 12 degrees about the forearm.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Covers wrist rotation demands, the distal twist share, mirror symmetry and a changed wrist rest frame.
   * @evidence contracts/development/testing.md#behavioral-verification Calls the prepared chain fit readers on a resolved stock arm with world targets and three demand axes, then resolves returned poses for orientation comparisons.
   * @evidence contracts/development/testing.md#independent-expectations The demand is turned 12 degrees about known axes. Only the parallel component consumes full forearm twist. Mirroring the geometry and demand fixes the corresponding clinical angles, and a rest-frame offset must preserve the imposed world demand.
   */
  test("prepareFitChainToTarget fits a two-bone chain to a target point and, given one, an effector rotation: the wrist takes the demand, the forearm's twist supplying only the part of it about the forearm's axis (solveDistalTwist), and the fit is left-right symmetric, a mirrored target and demand giving the mirrored clinical angles", async (): Promise<void> => {
    const { skeleton } = await humanFixture("m-average");
    const topology: IAutoMovieSkeletonTopology =
      AutoMovieEngineKinematics.indexSkeletonTopology(skeleton);
    const rest: IAutoMoviePose = {
      skeleton: skeleton.id,
      root: null,
      joints: [],
    };
    const fixed = {
      skeleton,
      topology,
      jointAxes: AutoMovieEngineHumanoidJointAxes,
      restFrames: AutoMovieEngineHumanoidRestFrame,
    };
    const rightChain = {
      upper: "rightUpperArm",
      lower: "rightLowerArm",
      effector: "rightHand",
    } as const;
    const leftChain = {
      upper: "leftUpperArm",
      lower: "leftLowerArm",
      effector: "leftHand",
    } as const;
    const rig = AutoMovieEngineSkeletonPose.prepareSkeletonPoseResolution(
      fixed.skeleton,
      fixed.jointAxes,
      fixed.restFrames,
      fixed.topology,
    );
    const frames = rig.prepareBones([
      "rightUpperArm",
      "rightLowerArm",
      "rightHand",
    ]).resolve;
    const authored: IAutoMoviePose = {
      ...rest,
      joints: [{ bone: "rightHand", flexion: -20, abduction: -10, twist: 0 }],
    };
    function mirror(pose: IAutoMoviePose): IAutoMoviePose {
      return {
        ...pose,
        joints: pose.joints.map(
          (j: IAutoMovieJointPose): IAutoMovieJointPose => ({
            ...j,
            bone: TWINS[j.bone] ?? j.bone,
          }),
        ),
      };
    }
    function reflect(q: IAutoMovieQuaternion): IAutoMovieQuaternion {
      return {
        x: q.x,
        y: -q.y,
        z: -q.z,
        w: q.w,
      };
    }
    function twist(pose: IAutoMoviePose): number {
      return (
        pose.joints.find(
          (j: IAutoMovieJointPose): boolean => j.bone === "rightLowerArm",
        )?.twist ?? 0
      );
    }

    const shoulder: IAutoMovieVector3 = frames(rest)[0]!.worldPosition;
    const reach: IAutoMovieVector3 = AutoMovieEngineVector3.add(shoulder, {
      x: -0.1,
      y: -0.15,
      z: 0.35,
    });
    const entry: IAutoMoviePose =
      AutoMovieEngineMotionKinematics.prepareFitChainToTarget({
        ...fixed,
        pose: authored,
        chain: rightChain,
      })(reach);
    const rightSource =
      AutoMovieEngineMotionKinematics.prepareSeededChainFitSource(
        {
          ...fixed,
          pose: entry,
          chain: rightChain,
        },
        undefined,
        rig,
      );
    const leftSource =
      AutoMovieEngineMotionKinematics.prepareSeededChainFitSource(
        {
          ...fixed,
          pose: mirror(entry),
          chain: leftChain,
        },
        undefined,
        rig,
      );
    const mirroredReach: IAutoMovieVector3 = { ...reach, x: -reach.x };
    const before: IAutoMovieResolvedBone[] = frames(entry);
    const hand: IAutoMovieQuaternion = before[2]!.worldRotation;
    const axis: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
      AutoMovieEngineQuaternion.rotateVector(
        before[1]!.worldRotation,
        AutoMovieEngineHumanoidJointAxes.rightLowerArm!.twist,
      ),
    );
    const across: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
      AutoMovieEngineVector3.cross(axis, { x: 0, y: 1, z: 0 }),
    );
    const forearmTurn: IAutoMovieQuaternion =
      AutoMovieEngineQuaternion.prepareAxisAngle(axis)(-12);
    const acrossTurn: IAutoMovieQuaternion =
      AutoMovieEngineQuaternion.prepareAxisAngle(across)(12);
    const diagonalTurn: IAutoMovieQuaternion =
      AutoMovieEngineQuaternion.prepareAxisAngle(
        AutoMovieEngineVector3.normalize(
          AutoMovieEngineVector3.add(axis, across),
        ),
      )(12);
    const entryTwist: number = twist(entry);
    const demands: readonly IAutoMovieQuaternion[] = [
      forearmTurn,
      acrossTurn,
      diagonalTurn,
    ];

    assert.ok(demands.every((turn: IAutoMovieQuaternion): boolean => {
        const demand: IAutoMovieQuaternion = AutoMovieEngineQuaternion.normalize(
          AutoMovieEngineQuaternion.multiply(turn, hand),
        );
        const solved: IAutoMoviePose =
          AutoMovieEngineMotionKinematics.prepareSolveSeededChainFit(
            AutoMovieEngineMotionKinematics.bindSeededChainFit(rightSource, {
              effectorRotation: demand,
            }),
          )(reach).pose;
        const moved: number = Math.abs(twist(solved) - entryTwist);
        const left: IAutoMoviePose =
          AutoMovieEngineMotionKinematics.prepareSolveSeededChainFit(
            AutoMovieEngineMotionKinematics.bindSeededChainFit(leftSource, {
              effectorRotation: reflect(demand),
            }),
          )(mirroredReach).pose;
        const expected: IAutoMoviePose = mirror(solved);
        function angle(
          pose: IAutoMoviePose,
          bone: AutoMovieHumanoidBone,
          key: "flexion" | "abduction" | "twist",
        ): number {
          return (
            pose.joints.find(
              (j: IAutoMovieJointPose): boolean => j.bone === bone,
            )?.[key] ?? 0
          );
        }
        return (
          (AutoMovieEngineQuaternion.angle(
            frames(solved)[2]!.worldRotation,
            demand,
          ) *
            180) /
            Math.PI <=
            TURN &&
          moved <= 12 + TURN &&
          (turn !== forearmTurn || nclose(moved, 12, TURN)) &&
          (
            [
              "leftUpperArm",
              "leftLowerArm",
              "leftHand",
            ] satisfies AutoMovieHumanoidBone[]
          ).every((bone: AutoMovieHumanoidBone): boolean =>
            (
              ["flexion", "abduction", "twist"] satisfies (
                | "flexion"
                | "abduction"
                | "twist"
              )[]
            ).every((key: "flexion" | "abduction" | "twist"): boolean =>
              nclose(angle(left, bone, key), angle(expected, bone, key), MIRROR),
            ),
          )
        );
      }), "the wrist takes each demand, the twist its share, the fit mirrored");

    // 4. A wrist whose rest frame moves its twist's clinical zero off the rig's
    // still takes the demand: the zero's sine enters the twist equation.
    const offset = {
      ...AutoMovieEngineHumanoidRestFrame,
      rightHand: {
        ...AutoMovieEngineHumanoidRestFrame.rightHand,
        twist: { sign: 1, neutral: 15 } satisfies IAutoMovieAxisFrame,
      },
    };
    const located = AutoMovieEngineSkeletonPose.prepareSkeletonPoseResolution(
      fixed.skeleton,
      fixed.jointAxes,
      offset,
      fixed.topology,
    ).prepareBones(["rightHand"]).resolve;
    const offsetSource = { ...fixed, chain: rightChain, restFrames: offset };
    const seated: IAutoMoviePose =
      AutoMovieEngineMotionKinematics.prepareFitChainToTarget({
        ...offsetSource,
        pose: authored,
      })(reach);
    const held: IAutoMovieQuaternion = located(seated)[0]!.worldRotation;
    const asked: IAutoMovieQuaternion = AutoMovieEngineQuaternion.normalize(
      AutoMovieEngineQuaternion.multiply(forearmTurn, held),
    );
    const turned: IAutoMoviePose =
      AutoMovieEngineMotionKinematics.prepareFitChainToTarget({
        ...offsetSource,
        pose: seated,
        effectorRotation: asked,
      })(reach);
    assert.ok((AutoMovieEngineQuaternion.angle(located(turned)[0]!.worldRotation, asked) *
        180) /
        Math.PI <=
        TURN, "an offset wrist zero still takes the demand");
  });
});

describe("AutoMovieEngineKinematics.prepareGazeChainJoints", (): void => {
  /**
   * `AutoMovieEngineKinematics.prepareGazeChainJoints(rig)(flexionDeg, twistDeg)`
   * splits one aim over the neck and head: the head takes what its range holds on
   * each axis, the neck the rest up to its own range, and anything left stays on
   * the head unclamped.
   *
   * Fixture: the average adult rig, its head and neck ranges H and N (declared,
   * else the humanoid defaults).
   *
   * Scenarios:
   *
   * 1. Without a rig the aim is one head joint (10, null, 5).
   * 2. Flexion H.max / 2 is held by the head alone.
   * 3. Flexion H.max + 1 puts H.max on the head and 1 on the neck, neck first.
   * 4. Flexion H.max + N.max + 7 fills the neck and leaves H.max + 7 on the head.
   * 5. Twist within the head range stays on the head while flexion spills to the neck.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Covers no-rig gaze, head-only aim, ordered neck spill, excess residual and prepared equivalence.
   * @evidence contracts/development/testing.md#behavioral-verification Calls gazeChainJoints and its prepared reader with a stock rig, its named neck/head ranges and selected flexion demands.
   * @evidence contracts/development/testing.md#independent-expectations Half the head bound stays on the head. One degree beyond it requires one neck degree. Filling both bounds leaves a residual seven degrees which stays on the head.
   */
  test("AutoMovieEngineKinematics.prepareGazeChainJoints(rig)(flexionDeg, twistDeg) splits one aim over the neck and head: the head takes what its range holds on each axis, the neck the rest up to its own range, and anything left stays on the head unclamped", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const rig: IAutoMovieSkeleton = body.skeleton;
    function range(name: "head" | "neck"): IAutoMovieJointConstraint {
      const override: IAutoMovieJointConstraint | null = rig.bones.find(
        (bone: IAutoMovieBone): boolean => bone.bone === name,
      )!.constraint;
      return override === null
        ? AutoMovieEngineDefaultHumanoidRom[name]!
        : override;
    }
    const H: number = range("head").flexion!.max;
    const N: number = range("neck").flexion!.max;
    function flexion(joints: IAutoMovieJointPose[]): [string, number | null][] {
      return joints.map((j) => [j.bone, j.flexion]);
    }

    const gaze = AutoMovieEngineKinematics.prepareGazeChainJoints(rig);

    // 1.
    assert.deepEqual(AutoMovieEngineKinematics.prepareGazeChainJoints(null)(10, 5), [{ bone: "head", flexion: 10, abduction: null, twist: 5 }], "no rig");

    // 2.
    assert.deepEqual(flexion(gaze(H / 2, 0)), [
      ["head", H / 2],
    ], "head alone");

    // 3.
    const split: [string, number | null][] = flexion(gaze(H + 1, 0));
    assert.ok(split.length === 2 &&
        split[0]![0] === "neck" &&
        Math.abs(split[0]![1]! - 1) <= 1e-12 &&
        split[1]![0] === "head" &&
        split[1]![1] === H, "split");

    // 4.
    const beyond: [string, number | null][] = flexion(gaze(H + N + 7, 0));
    assert.ok(beyond[0]![1] === N && Math.abs(beyond[1]![1]! - (H + 7)) <= 1e-12, "residual");

    // 5.
    assert.deepEqual(gaze(H + 1, 3).map((joint) => [joint.bone, joint.twist]), [
        ["neck", null],
        ["head", 3],
      ], "twist stays on the head");
  });
});

describe("AutoMovieEngineKinematics.prepareReachPose", (): void => {
  /** Compare the ordered bone identities and all local and world frame fields. */
  function framesClose(
    actual: IAutoMovieResolvedBone[],
    expected: IAutoMovieResolvedBone[],
  ): boolean {
    // The readers compose the same rigid transforms in parent-first order.
    const rounding: number = 1e-12;
    return (
      actual.length === expected.length &&
      actual.every((frame: IAutoMovieResolvedBone, i: number): boolean => {
        const other: IAutoMovieResolvedBone = expected[i]!;
        return (
          frame.bone === other.bone &&
          vclose(frame.worldPosition, other.worldPosition, rounding) &&
          qclose(frame.worldRotation, other.worldRotation, rounding) &&
          qclose(frame.localRotation, other.localRotation, rounding)
        );
      })
    );
  }

  /**
   * A prepared reach solver poses the arm so the hand lands on the target, the
   * elbow turning only about its flexion axis. It extends the arm toward an
   * unreachable target.
   *
   * Fixture: the average adult body (`humanFixtureBody`), resolved with the
   * humanoid axes and rest frames; the left shoulder S at rest, the arm length L
   * the forearm's and hand's rest offsets summed.
   *
   * Scenarios:
   *
   * 1. The fixture's arms have no chain fault.
   * 2. Target S + (0, -0.3, 0.3): the hand lands within 1e-6 and the elbow's
   *    abduction and twist are 0 within 1e-6.
   * 3. Target S + (0, 0, 5): the hand stops at S + (0, 0, L) within 1e-6.
   * 4. Without the left hand bone, null.
   * 5. The prepared rig and the standalone forward-kinematics reader agree on
   *    the reach and rest frames.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Covers reachable position, extended reach, hinge-only elbow motion, missing hand and prepared FK equivalence.
   * @evidence contracts/development/testing.md#behavioral-verification Prepares reach solvers for a stock rig and a rig missing the effector, then reads returned poses through prepared forward kinematics.
   * @evidence contracts/development/testing.md#independent-expectations Summing the measured fixture segment lengths fixes the shell for the distant target. The nearby target supplies its own endpoint, and a hinge leaves no abduction or twist in the asserted direction.
   */
  test("A prepared reach solver poses the arm so the hand lands on the target, the elbow turning only about its flexion axis", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const skeleton: IAutoMovieSkeleton = body.skeleton;
    const resolve = AutoMovieEngineKinematics.prepareResolvePose(
      skeleton,
      AutoMovieEngineHumanoidJointAxes,
      AutoMovieEngineHumanoidRestFrame,
    );
    const rig = AutoMovieEngineSkeletonPose.prepareSkeletonPoseResolution(
      skeleton,
      AutoMovieEngineHumanoidJointAxes,
      AutoMovieEngineHumanoidRestFrame,
    );
    const reach = AutoMovieEngineKinematics.prepareReachPose(skeleton, "left");
    const restPose: IAutoMoviePose = {
      skeleton: skeleton.id,
      root: null,
      joints: [],
    };
    const rest: IAutoMovieResolvedBone[] = resolve(restPose);
    const S: IAutoMovieVector3 = rest.find(
      (b: IAutoMovieResolvedBone): boolean => b.bone === "leftUpperArm",
    )!.worldPosition;
    const hand: number = rest.findIndex(
      (b: IAutoMovieResolvedBone): boolean => b.bone === "leftHand",
    );
    function offset(name: AutoMovieHumanoidBone): number {
      return AutoMovieEngineVector3.length(
        skeleton.bones.find((b: IAutoMovieBone): boolean => b.bone === name)!.rest
          .translation,
      );
    }
    const L: number = offset("leftLowerArm") + offset("leftHand");

    // 1.
    assert.deepEqual([
        AutoMovieEngineKinematics.armChainFault(skeleton, "left"),
        AutoMovieEngineKinematics.armChainFault(skeleton, "right"),
      ], [null, null], "no fault");

    // 2.
    const target: IAutoMovieVector3 = AutoMovieEngineVector3.add(S, {
      x: 0,
      y: -0.3,
      z: 0.3,
    });
    const pose: IAutoMoviePose = reach(target)!;
    const reached: IAutoMovieResolvedBone[] = resolve(pose);
    assert.ok(AutoMovieEngineVector3.distance(reached[hand]!.worldPosition, target) <=
        1e-6, "lands");
    const elbow: IAutoMovieJointPose = pose.joints.find(
      (j: IAutoMovieJointPose): boolean => j.bone === "leftLowerArm",
    )!;
    assert.ok(Math.abs(elbow.abduction!) <= 1e-6 && Math.abs(elbow.twist!) <= 1e-6, "hinge");

    // 3.
    const far: IAutoMoviePose = reach(
      AutoMovieEngineVector3.add(S, { x: 0, y: 0, z: 5 }),
    )!;
    assert.ok(AutoMovieEngineVector3.distance(
        resolve(far)[hand]!.worldPosition,
        AutoMovieEngineVector3.add(S, { x: 0, y: 0, z: L }),
      ) <= 1e-6, "shell");

    // 4.
    assert.deepEqual(AutoMovieEngineKinematics.prepareReachPose(
        {
          ...skeleton,
          bones: skeleton.bones.filter(
            (b: IAutoMovieBone): boolean => b.bone !== "leftHand",
          ),
        },
        "left",
      )(target), null, "missing hand");

    // 5.
    assert.ok(framesClose(rig.resolve(pose), reached), "prepared pose");
    assert.ok(framesClose(AutoMovieEngineSkeletonPose.preparedSkeletonRest(rig), rest), "prepared rest");
  });
});

describe("AutoMovieEngineKinematics mass model", (): void => {
  /**
   * Prepare and read a segmental mass snapshot of the average adult rig.
   *
   * Scenarios:
   *
   * 1. The model prepared from the rig agrees with the model from the skeleton.
   * 2. Segment i at (i, 0, 0) gives a centre of x = sum m_i i / M.
   * 3. The snapshot lists the segment bones in order. For two articulated poses,
   *    its centres, tensor and momentum over 0.1 s agree with the raw-model paths.
   * 4. Raw and snapshotted mass give the same stationary airborne history.
   *    Editing the source segment point leaves the snapshot's centre unchanged.
   * 5. Applying [[1,2,3],[4,5,6],[7,8,9]] to (1, 0, -1) gives (-2, -2, -2).
   *
   * @evidence contracts/development/common.md#meaningful-documentation Covers mass setup from a rig, weighted segment readings, prepared and direct operations, and tensor application.
   * @evidence contracts/development/testing.md#behavioral-verification Builds the stock model and two resolved poses, then exercises the direct and prepared mass, centre, part, inertia and momentum readers. It edits a source segment after preparing its snapshot.
   * @evidence contracts/development/testing.md#independent-expectations The profile supplies segment masses for an independently accumulated index-weighted mean. Multiplying the written tensor by (1, 0, -1) gives (-2, -2, -2). Prepared and direct agreement is a separate consistency check.
   */
  test("prepare and read a segmental mass snapshot of the average adult rig", async (): Promise<void> => {
    const body: IHumanFixture = await humanFixture("m-average");
    const rig = AutoMovieEngineSkeletonPose.prepareSkeletonPoseResolution(
      body.skeleton,
    );
    const model: IAutoMovieResolveCenterOfMass.IModel =
      AutoMovieEngineKinematics.resolveAutoMovieCenterOfMass(
        body.skeleton,
        body.profile,
      );
    const A: IAutoMovieResolvedBones = rig.resolveMap({
      skeleton: body.skeleton.id,
      root: null,
      joints: [
        { bone: "leftUpperArm", flexion: 40, abduction: null, twist: null },
      ],
    });
    const B: IAutoMovieResolvedBones = rig.resolveMap({
      skeleton: body.skeleton.id,
      root: null,
      joints: [
        { bone: "leftUpperArm", flexion: 40, abduction: null, twist: null },
        { bone: "rightUpperLeg", flexion: 30, abduction: null, twist: null },
      ],
    });

    // 1.
    const fromRig: IAutoMovieResolveCenterOfMass.IModel =
      AutoMovieEngineKinematics.resolveAutoMovieCenterOfMassFromRig(
        rig,
        body.profile,
      );
    assert.ok(fromRig.mass === model.mass &&
        fromRig.segments.length === model.segments.length &&
        fromRig.segments.every((s, i: number): boolean => {
          const t = model.segments[i]!;
          return (
            s.bone === t.bone &&
            Math.hypot(
              s.point.x - t.point.x,
              s.point.y - t.point.y,
              s.point.z - t.point.z,
            ) <= 1e-12
          );
        }), "from rig");

    // 2.
    const weighted: number =
      model.segments.reduce(
        (sum: number, s, i: number): number => sum + s.mass * i,
        0,
      ) / model.mass;
    const mean: IAutoMovieVector3 =
      AutoMovieEngineKinematics.prepareResolveAutoMovieCenterOfMassMean(model)(
        (_s, i: number) => ({ x: i, y: 0, z: 0 }),
      );
    assert.ok(Math.abs(mean.x - weighted) <= 1e-12 && mean.y === 0 && mean.z === 0, "mean");

    // 3.
    const prepared: AutoMovieEngineKinematics.IPreparedMassModel =
      AutoMovieEngineKinematics.prepareAutoMovieMassModel(model);
    assert.deepEqual(prepared.bones, [
      ...new Set(model.segments.map((segment) => segment.bone)),
    ], "bones in first-segment order");
    const place =
      AutoMovieEngineKinematics.prepareResolveAutoMovieCenterOfMassPlace(model);
    const centre: IAutoMovieVector3 = place(A);
    const before: AutoMovieEngineKinematics.IPosedBody = prepared.pose(A);
    const after: AutoMovieEngineKinematics.IPosedBody = prepared.pose(B);
    assert.ok(vclose(prepared.place(A), centre, 1e-12), "place");
    assert.ok(vclose(before.centre, centre, 1e-12), "posed centre");

    const inertia = AutoMovieEnginePhysicalInertiaTensor.prepareCompute(
      prepared.model.segments,
    );
    const tensor: number[][] = inertia(before.parts, before.centre);
    const rawTensor: number[][] =
      AutoMovieEngineKinematics.prepareResolveAutoMovieMomentumInertia(model)(A);
    assert.ok(tensor.every((row, i) =>
        row.every((value, j) => Math.abs(value - rawTensor[i]![j]!) <= 1e-12),
      ), "inertia");
    const between =
      AutoMovieEngineKinematics.prepareResolveAutoMovieMomentumBetween(
        prepared.model,
      );
    const duration: number = 0.1;
    const momentum: IAutoMovieBodyMomentum = between(before, after, duration);
    const rawMomentum: IAutoMovieBodyMomentum =
      AutoMovieEngineKinematics.prepareResolveAutoMovieMomentum(model)(
        A,
        B,
        duration,
      );
    assert.ok(vclose(momentum.centre, rawMomentum.centre, 1e-12) &&
        vclose(momentum.velocity, rawMomentum.velocity, 1e-12) &&
        vclose(momentum.linear, rawMomentum.linear, 1e-12) &&
        vclose(momentum.angular, rawMomentum.angular, 1e-12), "momentum");

    // 4.
    function fixedShape(): IAutoMovieResolvedBones {
      return A;
    }
    const raw = AutoMovieEngineMotionAirborneRotation.prepareHistory(
      model,
      fixedShape,
    );
    const owned = AutoMovieEngineMotionAirborneRotation.prepareHistory(
      prepared,
      fixedShape,
    );
    const expected: ReturnType<typeof raw> = raw(0.5);
    const current: ReturnType<typeof owned> = owned(0.5);
    assert.ok(vclose(current.inertia.moments, expected.inertia.moments, 1e-10) &&
        qclose(current.inertia.rotation, expected.inertia.rotation, 1e-10) &&
        vclose(current.relative, { x: 0, y: 0, z: 0 }, 1e-10), "authored and prepared mass agree for the fixed shape");
    const originalPointX: number = model.segments[0]!.point.x;
    model.segments[0]!.point.x += 1;
    assert.ok(vclose(prepared.place(A), centre, 1e-12) &&
        prepared.model.segments[0]!.point.x === originalPointX, "an edited source point leaves the prepared centre intact");

    // 5.
    assert.ok(vclose(
        AutoMovieEngineKinematics.prepareApplyAutoMovieMomentumTensor([
          [1, 2, 3],
          [4, 5, 6],
          [7, 8, 9],
        ])({ x: 1, y: 0, z: -1 }),
        { x: -2, y: -2, z: -2 },
        1e-12,
      ), "apply");
  });
});

describe("AutoMovieEngineKinematics.resolveAutoMovieCenterOfMass", (): void => {
  /** Rounding of a mass sum over the profile's segments, kilograms. */
  const MASS: number = 1e-9;

  /** Rounding of a mass-weighted mean of rotated points, metres. */
  const CENTRE: number = 1e-9;

  /**
   * `AutoMovieEngineKinematics.resolveAutoMovieCenterOfMass` builds a body's segmental mass model, whose
   * `place` is the mass-weighted mean of the segments' centres posed on their
   * bones (Winter, Biomechanics and Motor Control of Human Movement, ch. 4).
   *
   * The rig and profile are the stored people (`humanFixture`), no figure
   * prepared. At rest each segment's centre is its neutral frame's position plus
   * its neutral rotation applied to its local centre of mass, read straight from
   * the profile; so the rest pose's whole-body centre and the total mass follow
   * from the profile alone, independent of the model's bone-local storage.
   *
   * Scenarios:
   *
   * 1. For the average man and the small woman, the model's mass is the sum of the
   *    profile's segment masses.
   * 2. The rest pose's centre is the profile's mass-weighted mean of the segments'
   *    neutral centres.
   * 3. A profile with a segment on a bone the rig lacks is refused.
   * 4. A profile without positive mass is refused.
   * 5. Placing the model on bones that miss a segment's bone is refused.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Covers profile-derived body mass and neutral centre, with missing-bone and nonpositive-mass refusal cases.
   * @evidence contracts/development/testing.md#behavioral-verification Calls the centre-of-mass model and placement owners on the stored average man and small woman profiles and explicitly invalid variants.
   * @evidence contracts/development/testing.md#independent-expectations Summing segment masses and their neutral world centres weighted by mass gives a reference from the stored profile. Missing segments and zero total mass cannot produce that mean.
   */
  test("AutoMovieEngineKinematics.resolveAutoMovieCenterOfMass builds a body's segmental mass model, whose place is the mass-weighted mean of the segments' centres posed on their bones (Winter, Biomechanics and Motor Control of Human Movement, ch", async (): Promise<void> => {
    for (const name of humanFixture.NAMES) {
      const person: IHumanFixture = await humanFixture(name);
      const model: IAutoMovieResolveCenterOfMass.IModel =
        AutoMovieEngineKinematics.resolveAutoMovieCenterOfMass(
          person.skeleton,
          person.profile,
        );

      // 1. The total mass.
      const mass: number = person.profile.segments.reduce(
        (sum: number, segment: IAutoMoviePhysicalSegment): number =>
          sum + segment.mass,
        0,
      );
      assert.ok(nclose(model.mass, mass, MASS), `${name}: the model's mass is the profile's`);

      // 2. The rest centre from the profile alone.
      const rig = AutoMovieEngineSkeletonPose.prepareSkeletonPoseResolution(
        person.skeleton,
      );
      const place =
        AutoMovieEngineKinematics.prepareResolveAutoMovieCenterOfMassPlace(model);
      const rest: IAutoMovieResolvedBones = rig.resolveMap({
        skeleton: person.skeleton.id,
        root: null,
        joints: [],
      });
      const expected: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
      for (const segment of person.profile.segments) {
        const local: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
          segment.neutral.rotation,
          segment.centerOfMass,
        );
        expected.x +=
          (segment.mass * (segment.neutral.position.x + local.x)) / mass;
        expected.y +=
          (segment.mass * (segment.neutral.position.y + local.y)) / mass;
        expected.z +=
          (segment.mass * (segment.neutral.position.z + local.z)) / mass;
      }
      assert.ok(vclose(place(rest), expected, CENTRE), `${name}: the rest centre is the profile's weighted mean`);

      // 3. A segment on a bone the rig lacks.
      const stray: IAutoMoviePhysicalProfile = {
        ...person.profile,
        segments: [
          ...person.profile.segments,
          { ...person.profile.segments[0]!, bone: "tail" },
        ],
      };
      assert.ok(throwsError(() =>
          AutoMovieEngineKinematics.resolveAutoMovieCenterOfMass(
            person.skeleton,
            stray,
          ),
        ), `${name}: a segment off the rig is refused`);

      // 4. No mass.
      const weightless: IAutoMoviePhysicalProfile = {
        ...person.profile,
        segments: person.profile.segments.map(
          (segment: IAutoMoviePhysicalSegment): IAutoMoviePhysicalSegment => ({
            ...segment,
            mass: 0,
          }),
        ),
      };
      assert.ok(throwsError(() =>
          AutoMovieEngineKinematics.resolveAutoMovieCenterOfMass(
            person.skeleton,
            weightless,
          ),
        ), `${name}: a weightless profile is refused`);

      // 5. A pose missing a segment's bone.
      const omitted: number = AutoMovieEngineBoneIndex[model.segments[0]!.bone];
      const missing: IAutoMovieResolvedBones[number][] = [];
      missing.length = rest.length;
      rest.forEach((bone, index) => {
        if (index !== omitted) missing[index] = bone;
      });
      assert.ok(throwsError(() => place(missing)), `${name}: placing on bones that miss a segment is refused`);
    }
  });
});

describe("AutoMovieEngineKinematics.measureAutoMovieHumanoidBody", (): void => {
  /* The rigid lift, metres. */
  const LIFT: number = 0.25;

  /* Rounding of a value read across a quarter-metre lift, metres. */
  const ROUNDING: number = 1e-12;

  /* The measures that are heights above the floor. */
  const HEIGHTS: ReadonlySet<keyof IAutoMovieBodyMeasure> = new Set([
    "stature",
    "hipHeight",
    "waistHeight",
    "chestHeight",
    "neckHeight",
    "headHeight",
    "eyeHeight",
    "shoulderHeight",
    "ankleHeight",
  ] as const);

  /**
   * `AutoMovieEngineKinematics.measureAutoMovieHumanoidBody` reads every height
   * above the floor at Y = 0 and every length and extent from the rig itself,
   * and a rig's hand breadth from the hand's own colliders across its knuckle
   * line.
   *
   * The rig and profile come from the canonical people (`humanFixture`).
   *
   * Scenarios:
   *
   * 1. For the average man and the small woman, the rig and its profile raised
   *    0.25 m measure every height 0.25 m higher, and every length, spacing,
   *    breadth, radius and the mass as at rest.
   * 2. The measured ankle height is the mean neutral altitude of the two foot
   *    segments and lies above the floor and below the hips.
   * 3. The collider hand breadth errs wide of the identity's skin measure by at
   *    most the round palm cylinder's excess over the flattened knuckle row, and
   *    never narrow.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Lists the floor's role in heights, the lift's split between heights and the rest, and the hand breadth's one-sided bound.
   * @evidence contracts/development/testing.md#behavioral-verification Calls the public measure on the stored average man and small woman and on the same rig and profile raised by a quarter metre.
   * @evidence contracts/development/testing.md#independent-expectations A rigid lift moves joints and colliders together, so a height above a fixed floor grows by the lift and nothing else changes, to rounding. The ankle height is compared with the fixture's measure, recorded once by `recordTestFixtures`. The hand bound compares with the identity's recorded skin breadth (`anthropometry.handBreadth`): a palm cylinder a hand circumference over pi across is wider than the knuckle row, by under a tenth.
   */
  test("AutoMovieEngineKinematics.measureAutoMovieHumanoidBody reads every height above the floor at Y = 0 and every length and extent from the rig itself, and a rig's hand breadth from the hand's own colliders across its knuckle line", async (): Promise<void> => {
    for (const name of humanFixture.NAMES) {
      const person: IHumanFixture = await humanFixture(name);
      const rest: IAutoMovieBodyMeasure =
        AutoMovieEngineKinematics.measureAutoMovieHumanoidBody(
          person.skeleton,
          person.profile,
        );

      // 1. A rigid lift raises the heights and leaves everything else.
      const raised: IAutoMovieBodyMeasure =
        AutoMovieEngineKinematics.measureAutoMovieHumanoidBody(
          {
            ...person.skeleton,
            bones: person.skeleton.bones.map(
              (bone: IAutoMovieBone): IAutoMovieBone =>
                bone.parent === null
                  ? {
                      ...bone,
                      rest: {
                        ...bone.rest,
                        translation: {
                          ...bone.rest.translation,
                          y: bone.rest.translation.y + LIFT,
                        },
                      },
                    }
                  : bone,
            ),
          },
          {
            ...person.profile,
            segments: person.profile.segments.map(
              (segment: IAutoMoviePhysicalSegment): IAutoMoviePhysicalSegment => ({
                ...segment,
                neutral: {
                  ...segment.neutral,
                  position: {
                    ...segment.neutral.position,
                    y: segment.neutral.position.y + LIFT,
                  },
                },
              }),
            ),
          },
        );
      for (const key of HEIGHTS)
        assert.equal(typeof rest[key], "number", `${name}: ${key} is measured`);
      for (const key of Object.keys(rest) as (keyof IAutoMovieBodyMeasure)[]) {
        const a: unknown = rest[key];
        const b: unknown = raised[key];
        if (typeof a !== "number" || typeof b !== "number") continue;
        const shift: number = HEIGHTS.has(key) ? LIFT : 0;
        assert.ok(nclose(b, a + shift, ROUNDING), `${name}: ${key} raised reads its rest value plus ${shift} m`);
      }

      // 2. The ankle height above the floor.
      const leftFoot: IAutoMoviePhysicalSegment = person.profile.segments.find(
        ({ bone }: IAutoMoviePhysicalSegment): boolean => bone === "leftFoot",
      )!;
      const rightFoot: IAutoMoviePhysicalSegment = person.profile.segments.find(
        ({ bone }: IAutoMoviePhysicalSegment): boolean => bone === "rightFoot",
      )!;
      const ankleHeight: number =
        (leftFoot.neutral.position.y + rightFoot.neutral.position.y) / 2;
      assert.ok(nclose(rest.ankleHeight, ankleHeight, ROUNDING), `${name}: the measure reads the neutral foot height`);
      assert.ok(rest.ankleHeight > 0 && rest.ankleHeight < rest.hipHeight, `${name}: the ankle stands above the floor and below the hips`);

      // 3. The collider hand breadth is wide of the skin measure, within a tenth.
      const skin: number = person.anthropometry.handBreadth;
      assert.ok(rest.handBreadth >= skin && rest.handBreadth <= 1.1 * skin, `${name}: collider hand breadth errs wide of the skin's by under a tenth`);
    }
  });
});

/** Read the admitted value of the engine flight fixture. */
function requireTrajectoryFixture<T>(
  result: IAutoMovieResult<T, IAutoMovieTrajectoryIntegrationError, unknown>,
): T {
  if (!result.success) assert.fail(result.errors.map(({ reason }) => reason).join("\n"));
  return result.value;
}

describe("AutoMovieEngineMotionAirborneTakeoff.prepareSolve", (): void => {
  const rotateX: (degrees: number) => IAutoMovieQuaternion =
    AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 });

  /** Isotropic feasibility, published residual and exact-point work bound. */
  function isotropic(complaints: string[]): void {
    const identity: IAutoMovieQuaternion = AutoMovieEngineQuaternion.identity();
    const origin: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
    for (const maximum of [Infinity, 2 * Math.PI, 0]) {
      let starts: number = 0;
      const history: IAutoMovieIntegrateAirborneRotation.IHistory = (
        t: number,
      ): IAutoMovieIntegrateAirborneRotation.IInstant => {
        if (t === 0) starts++;
        return {
          inertia: { moments: { x: 2, y: 2, z: 2 }, rotation: identity },
          relative: origin,
        };
      };
      const result: AutoMovieEngineMotionAirborneTakeoff.ISolution =
        requireTrajectoryFixture(AutoMovieEngineMotionAirborneTakeoff.prepareSolve({
          history,
          start: 0,
          end: 1,
          q0: identity,
          somersault: 1,
          twist: 0,
          maximum,
          h: 1 / 60,
        }));
      const work: number = starts;
      if (
        result.met !== (maximum === Infinity) ||
        result.missed !== (maximum === Infinity ? null : "residual")
      )
        complaints.push(`ceiling ${maximum}: met ${result.met}`);
      if (!(AutoMovieEngineVector3.length(result.momentum) <= maximum))
        complaints.push(`ceiling ${maximum}: momentum escaped its ball`);
      if (
        maximum === Infinity &&
        !(
          Math.abs(result.momentum.x - 4 * Math.PI) <=
          2 * AutoMovieEngineMotionAirborneTakeoff.TOLERANCE
        )
      )
        complaints.push(`one somersault needs 4 pi, got ${result.momentum.x}`);
      if (!(Math.hypot(result.momentum.y, result.momentum.z) <= 1e-9))
        complaints.push(
          `isotropic somersault has transverse momentum ${JSON.stringify(result.momentum)}`,
        );
      for (let k: number = 0; k <= 10; k++) {
        const t: number = k / 10;
        const expected: IAutoMovieQuaternion = rotateX(
          (result.momentum.x * t * 90) / Math.PI,
        );
        if (
          !(
            AutoMovieEngineQuaternion.angle(
              result.flight.orientation(t),
              expected,
            ) <= 1e-6
          )
        )
          complaints.push(
            `ceiling ${maximum}: actual attitude off its isotropic closed form at ${t}`,
          );
      }
      const fullMiss: number = result.momentum.x / (4 * Math.PI) - 1;
      if (
        !(
          Math.abs(result.residual.somersault - fullMiss) <=
          AutoMovieEngineMotionAirborneTakeoff.TOLERANCE / (2 * Math.PI)
        )
      )
        complaints.push(
          `ceiling ${maximum}: residual ${result.residual.somersault}, actual full-request miss ${fullMiss}`,
        );
      if (maximum === 0) {
        const stages: number = Math.ceil(
          Math.log2(
            (2 * Math.PI) / AutoMovieEngineMotionAirborneTakeoff.TOLERANCE,
          ),
        );
        if (!(work > 0 && work <= stages + 1))
          complaints.push(
            `one distinct zero point per stage: ${work} start reads, bound ${stages + 1}`,
          );
      }
      if (starts !== work)
        complaints.push("playback reevaluated the released shooting history");
    }
  }

  /**
   * Check the nonlinear correction when the requested lateral axis differs from
   * the independently feasible turn axis. With moments (1,2,3) and principal
   * frame Rz(20°), a=Rz(20°)X gives L=2πa for one second. The long axis's YZ
   * ellipse encloses the origin because 20° is below 45°.
   */
  function tilted(complaints: string[]): void {
    const identity: IAutoMovieQuaternion = AutoMovieEngineQuaternion.identity();
    const origin: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
    const moments: IAutoMovieVector3 = { x: 1, y: 2, z: 3 };
    const principal: IAutoMovieQuaternion =
      AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 0, z: 1 })(20);
    const axis: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      principal,
      {
        x: 1,
        y: 0,
        z: 0,
      },
    );
    const history: IAutoMovieIntegrateAirborneRotation.IHistory =
      (): IAutoMovieIntegrateAirborneRotation.IInstant => ({
        inertia: { moments, rotation: principal },
        relative: origin,
      });
    const model: IAutoMovieResolveCenterOfMass.IModel = {
      mass: 1,
      segments: [
        {
          bone: "hips",
          mass: 1,
          point: origin,
          inertia: moments,
          axes: identity,
        },
      ],
    };
    const bones: IAutoMovieResolvedBones =
      airbornePlaced(["hips"])([origin], principal);
    const native: IAutoMovieIntegrateAirborneRotation.IHistory =
      AutoMovieEngineMotionAirborneRotation.prepareHistory(model, () => bones);
    // The flight pass's adaptive integration budget, with zero absolute tolerance.
    const precision: NonNullable<
      IAutoMovieIntegrateAirborneRotation.IProps["tolerance"]
    > = { relative: 0.005, absolute: 0 };
    for (const q0 of [
      identity,
      AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 2, z: 3 })(97),
    ])
      for (const adaptive of [false, true]) {
        const selected: IAutoMovieIntegrateAirborneRotation.IHistory =
          adaptive && q0 === identity ? native : history;
        const known: IAutoMovieIntegrateAirborneRotation.IFlight =
          requireTrajectoryFixture(AutoMovieEngineMotionAirborneRotation.prepareIntegrate({
            history: selected,
            start: 0,
            end: 1,
            q0,
            momentum: AutoMovieEngineQuaternion.rotateVector(
              q0,
              AutoMovieEngineVector3.scale(axis, 2 * Math.PI),
            ),
            ...(adaptive ? { tolerance: precision } : {}),
          }));
        const solved: IAutoMovieSolveAirborneTakeoff.ISolution =
          requireTrajectoryFixture(AutoMovieEngineMotionAirborneTakeoff.prepareSolve({
            history: selected,
            start: 0,
            end: 1,
            q0,
            somersault: 1,
            twist: 0,
            ...(adaptive ? { integration: precision } : {}),
          }));
        const world: string =
          q0 === identity ? "identity world" : "rotated world";
        for (const [label, flight] of [
          ["known", known],
          ["solved", solved.flight],
        ] as const) {
          const winding: number = airborneWinding(flight, q0);
          const landing: number = AutoMovieEngineQuaternion.angle(
            q0,
            flight.orientation(1),
          );
          const tolerance: number =
            AutoMovieEngineMotionAirborneTakeoff.TOLERANCE;
          if (
            !(
              Math.abs(winding - 2 * Math.PI) <= tolerance &&
              landing <= tolerance
            )
          )
            complaints.push(
              `tilted ${label}, ${world}, adaptive=${adaptive}: winding=${winding}, landing=${landing}`,
            );
        }
        if (!solved.met)
          complaints.push(
            `tilted ${world}, adaptive=${adaptive}: known-feasible request refused with ${JSON.stringify(solved.residual)}`,
          );
      }
  }

  /** Refusals, and the bounded end of a request that no stage can meet. */
  function admissions(complaints: string[]): void {
    const identity: IAutoMovieQuaternion = AutoMovieEngineQuaternion.identity();
    const origin: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
    let starts: number = 0;
    const history: IAutoMovieIntegrateAirborneRotation.IHistory = (
      t: number,
    ): IAutoMovieIntegrateAirborneRotation.IInstant => {
      if (t === 0) ++starts;
      return {
        inertia: { moments: { x: 2, y: 2, z: 2 }, rotation: identity },
        relative: origin,
      };
    };
    function shoot(
      change: Partial<IAutoMovieSolveAirborneTakeoff.IProps>,
    ): IAutoMovieSolveAirborneTakeoff.ISolution {
      return requireTrajectoryFixture(AutoMovieEngineMotionAirborneTakeoff.prepareSolve({
        history,
        start: 0,
        end: 1,
        q0: identity,
        somersault: 1,
        twist: 0,
        h: 1 / 60,
        ...change,
      }));
    }
    if (!throwsError((): unknown => shoot({ tolerance: 0 })))
      complaints.push("a zero tolerance was shot");
    if (!throwsError((): unknown => shoot({ h: 0 })))
      complaints.push("a zero fixed step was shot");
    starts = 0;
    const unmet: IAutoMovieSolveAirborneTakeoff.ISolution = shoot({
      tolerance: Number.MIN_VALUE,
      maximum: 0,
    });
    if (!(unmet.met === false && starts > 0 && starts <= 1075 + 1))
      complaints.push(
        `an underflowing share ended met=${unmet.met} after ${starts} starts`,
      );
  }

  /** The ring pair of scenario 5: I = 4 and a constant relative momentum X. */
  function ringPair(complaints: string[]): void {
    const identity: IAutoMovieQuaternion = AutoMovieEngineQuaternion.identity();
    const history: IAutoMovieIntegrateAirborneRotation.IHistory =
      (): IAutoMovieIntegrateAirborneRotation.IInstant => ({
        inertia: { moments: { x: 4, y: 4, z: 4 }, rotation: identity },
        relative: { x: 1, y: 0, z: 0 },
      });
    const integration: { relative: number; absolute: number } = {
      relative: 1e-10,
      absolute: 0,
    };
    const solution: IAutoMovieSolveAirborneTakeoff.ISolution =
      requireTrajectoryFixture(AutoMovieEngineMotionAirborneTakeoff.prepareSolve({
        history,
        start: 0,
        end: 1,
        q0: identity,
        somersault: 1,
        twist: 0,
        integration,
      }));
    if (
      !solution.met ||
      !(
        Math.abs(solution.momentum.x - (8 * Math.PI + 1)) <=
        4 * AutoMovieEngineMotionAirborneTakeoff.TOLERANCE
      ) ||
      !(Math.hypot(solution.momentum.y, solution.momentum.z) <= 1e-9)
    )
      complaints.push(
        `a turned ring pair needs (8 pi + 1) X, got ${JSON.stringify(solution.momentum)}`,
      );
    let winding: number = 0;
    let previous: number = 0;
    for (let step: number = 0; step <= 10; ++step) {
      const t: number = step / 10;
      const actual: IAutoMovieQuaternion = solution.flight.orientation(t);
      if (
        !(
          AutoMovieEngineQuaternion.angle(
            actual,
            rotateX(((solution.momentum.x - 1) * t * 45) / Math.PI),
          ) <= 1e-6
        )
      )
        complaints.push(`the ring attitude misses its closed form at ${t}`);
      const up: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
        actual,
        {
          x: 0,
          y: 1,
          z: 0,
        },
      );
      const angle: number = Math.atan2(up.z, up.y);
      if (step > 0)
        winding += Math.atan2(
          Math.sin(angle - previous),
          Math.cos(angle - previous),
        );
      previous = angle;
    }
    if (
      !(
        Math.abs(winding - 2 * Math.PI) <=
        AutoMovieEngineMotionAirborneTakeoff.TOLERANCE
      )
    )
      complaints.push(`the ring flight winds ${winding / (2 * Math.PI)} turns`);
    const miss: number = (solution.momentum.x - 1) / (8 * Math.PI) - 1;
    if (!(Math.abs(solution.residual.somersault - miss) <= 1e-6 / (2 * Math.PI)))
      complaints.push(
        `the residual ${solution.residual.somersault} is not the miss ${miss}`,
      );
  }

  /** Scenario 6: the planar closed form of a tuck between laid-out ends. */
  function tuckBetweenEnds(complaints: string[]): void {
    function smooth(u: number): number {
      const c: number = Math.max(0, Math.min(1, u));
      return 10 * c ** 3 - 15 * c ** 4 + 6 * c ** 5;
    }
    function reach(t: number): number {
      return 0.6 - 0.35 * (smooth((t - 0.05) / 0.1) - smooth((t - 0.51) / 0.1));
    }
    function inertia(t: number): number {
      return 1.2 + 2 * (0.02 + AIRBORNE_CORE_END_MASS * reach(t) ** 2);
    }
    let inverse: number = 0;
    for (let index: number = 0; index < 20000; ++index)
      inverse += 0.66 / 20000 / inertia((0.66 * (index + 0.5)) / 20000);
    const planar: number = (2 * Math.PI) / inverse;
    const place: ReturnType<typeof airbornePlaced> =
      airbornePlaced(["hips", "head", "leftFoot"]);
    const origin: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
    const tucked: IAutoMovieSolveAirborneTakeoff.ISolution =
      requireTrajectoryFixture(AutoMovieEngineMotionAirborneTakeoff.prepareSolve({
        history: AutoMovieEngineMotionAirborneRotation.prepareHistory(
          AIRBORNE_CORE,
          (t: number): IAutoMovieResolvedBones => {
            const radius: number = reach(t);
            return place([
              origin,
              { x: 0, y: radius, z: 0 },
              { x: 0, y: -radius, z: 0 },
            ]);
          },
        ),
        start: 0,
        end: 0.66,
        q0: AutoMovieEngineQuaternion.identity(),
        somersault: 1,
        twist: 0,
      }));
    // The somersault angle is L times the integral, linear in L, so a residual
    // within the solver's tolerance bounds L's relative error by that many turns.
    const within: number =
      AutoMovieEngineMotionAirborneTakeoff.TOLERANCE / (2 * Math.PI);
    if (
      !tucked.met ||
      !(Math.abs(tucked.momentum.x - planar) <= within * planar) ||
      !(Math.hypot(tucked.momentum.y, tucked.momentum.z) <= within * planar)
    )
      complaints.push(
        `a tuck between laid-out ends: ${JSON.stringify(tucked.momentum)}, planar ${planar}`,
      );
  }

  /** Scenario 7: one somersault with twists for the stored average man. */
  async function layout(complaints: string[]): Promise<void> {
    const person: IHumanFixture = await humanFixture("m-average");
    const model: IAutoMovieResolveCenterOfMass.IModel =
      AutoMovieEngineKinematics.resolveAutoMovieCenterOfMass(
        person.skeleton,
        person.profile,
      );
    const shape: IAutoMovieResolvedBones =
      airborneHumanLayout(person)(0, 0);
    const history: IAutoMovieIntegrateAirborneRotation.IHistory =
      AutoMovieEngineMotionAirborneRotation.prepareHistory(model, () => shape);
    function request(
      flight: number,
      twist: number,
      maximum?: number,
    ): IAutoMovieSolveAirborneTakeoff.ISolution {
      return requireTrajectoryFixture(AutoMovieEngineMotionAirborneTakeoff.prepareSolve({
        history,
        start: 0,
        end: flight,
        q0: AutoMovieEngineQuaternion.identity(),
        somersault: 1,
        twist,
        ...(maximum === undefined ? {} : { maximum }),
      }));
    }
    let plain: number = 0;
    for (const twist of [0, 1, 2]) {
      const solved: IAutoMovieSolveAirborneTakeoff.ISolution = request(1, twist);
      if (twist === 0) plain = AutoMovieEngineVector3.length(solved.momentum);
      const worst: number = Math.max(
        Math.abs(solved.residual.somersault),
        Math.abs(solved.residual.tilt),
        Math.abs(solved.residual.twist),
      );
      if (!(solved.met && worst <= 0.02))
        complaints.push(
          `one somersault with ${twist} twist(s): ${JSON.stringify(solved.residual)}`,
        );
    }
    if (request(1 / 3, 0, 1.5 * plain).met)
      complaints.push(
        "a third of the flight was met under 1.5 times the momentum",
      );
  }

  /**
   * Airborne shooting lands a full turn, respects momentum ceilings and avoids
   * repeating an equivalent solve.
   *
   * Scenarios:
   *
   * 1. A one-turn isotropic body has an independently known orientation and residual
   *    with unrestricted, half-turn and zero momentum ceilings.
   * 2. The impossible zero-momentum request uses no more than one distinct
   *    evaluation per continuation stage and playback performs no fresh reads.
   * 3. A zero tolerance and a zero fixed step are refused, and the least positive
   *    tolerance under a zero momentum ceiling ends unmet after at most 1075 + 1
   *    history starts (the halvings that take a whole stage to zero, plus the
   *    seed's read), where a ceiling of nothing is never met.
   * 4. A tilted anisotropic principal axis gives a known feasible turn. Fixed and
   *    adaptive shooting land across two world frames, including a native
   *    single-part history and raw history readers.
   * 5. A rotating ring pair has a known relative spin and independently derived
   *    full-turn momentum, orientation and residual.
   * 6. A mid-flight tuck changes planar inertia. Midpoint integration of its
   *    reciprocal gives the momentum needed for one somersault.
   * 7. The archived average layout lands a somersault with 0, 1, or 2 twists within
   *    0.02 revolution per axis. A third of the flight under 1.5 times the
   *    no-twist momentum cannot land the request.
   *
   * An isotropic body with I=2 kg m², no relative shape momentum and one second
   * in flight has q(t)=Rx(Lx t/2), so one somersault requires Lx=4 pi. Half that
   * ceiling permits at most half a turn. A zero ceiling admits only identity,
   * with a full-request miss of minus one revolution.
   *
   * The zero-ceiling query also owns a history-read counter. Halving the
   * requested revolution reaches the public angular tolerance after at most
   * ceil(log2(2 pi/tolerance)) failed stages. Each stage has only one distinct
   * physical momentum, plus one initial linearization history read; rejected
   * step-halving trials need no fresh integration of that same zero point. This
   * is a deterministic work bound, separate from physical tolerances. For the
   * 0.66 s tuck flight, the radius falls from 0.6 to 0.25 m over [0.05, 0.15] s
   * and returns over [0.51, 0.61] s. The test compares the X momentum with 2π
   * divided by the midpoint estimate of the integral of 1/I(t) and bounds the
   * transverse momentum using the same angular tolerance.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names feasible and constrained somersaults, bounded work, tilted inertias, relative spin, a timed tuck, and twist playback on the archived fixture.
   * @evidence contracts/development/testing.md#behavioral-verification Calls the public take-off solver with synthetic inertia histories, composed bone histories, and an archived humanoid layout. It checks achieved motion and residuals, physical momentum ceilings, impossible requests, read count, and invalid integration parameters.
   * @evidence contracts/development/testing.md#independent-expectations An isotropic inertia of 2 over one second needs 4π X momentum for a full turn. With inertia 4 and inherent X spin of 1 the ring-pair answer is 8π + 1. The tuck's planar inverse-inertia integral independently predicts required momentum, and the zero-ceiling read bound follows halving one full revolution to tolerance.
   */
  test("airborne shooting lands a full turn, respects momentum ceilings and avoids repeating an equivalent solve", async (): Promise<void> => {
    const complaints: string[] = [];
    isotropic(complaints);
    tilted(complaints);
    admissions(complaints);
    ringPair(complaints);
    tuckBetweenEnds(complaints);
    await layout(complaints);
    assert.deepEqual(complaints, [], "shooting preserves the physical request");
  });
});

/**
 * The body carries the person's sex, the stratum laws measured by sex read.
 *
 * 1. The f-average and m-average fixtures, made with the sex their
 *    parameters resolve to, carry `female` and `male`.
 * 2. A body narrowed from the m-average one keeps `male`.
 * 3. A rig made with no sex carries none.
 *
 * @evidence contracts/development/testing.md#behavioral-verification Builds bodies through `AutoMovieMotionHumanBody.create` and `narrow` and reads the record.
 * @evidence contracts/development/testing.md#independent-expectations The sexes are the fixtures' own, read by name.
 */
describe("AutoMovieMotionHumanBody sex", () => {
  test("carries the person's sex through creation and narrowing", async () => {
    const female: IAutoMovieMotionHumanBody = await humanFixtureBody("f-average");
    const male: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    assert.equal(female.sex, "female");
    assert.equal(male.sex, "male");
    const narrowed: IAutoMovieMotionHumanBody = AutoMovieMotionHumanBody.narrow(male, {
      leftLowerArm: {
        flexion: { minimum: 60, maximum: 90 },
        abduction: { minimum: 0, maximum: 0 },
        twist: { minimum: -90, maximum: 90 },
      },
    });
    assert.notEqual(narrowed, male);
    assert.equal(narrowed.sex, "male");
    const { skeleton, profile } = humanFixture.rig("m-average");
    assert.equal(AutoMovieMotionHumanBody.create(skeleton, profile).sex, undefined);
  });
});
