import assert from "node:assert/strict";
import { nclose, throwsError, vclose } from "@automovie/config";
import { AutoMovieExpressionPreset, AutoMovieHumanoidBone, IAutoMovieAngleRange, type IAutoMovieArticulatedRig, type IAutoMovieArticulatedRigReader, IAutoMovieBlendshapeChannel, type IAutoMovieBodyMomentum, IAutoMovieBone, type IAutoMovieCombinePhysicalMassProperties, type IAutoMovieConstraintViolation, IAutoMovieExpression, type IAutoMovieFitDigitToTarget, type IAutoMovieIntegrateAirborneRotation, IAutoMovieJointAxes, IAutoMovieJointConstraint, IAutoMovieJointPose, type IAutoMovieJointSpherical, type IAutoMovieLookAtBone, type IAutoMovieMotionSample, IAutoMoviePose, type IAutoMovieQuaternion, type IAutoMovieResolveCenterOfMass, type IAutoMovieResolvedBone, type IAutoMovieResolvedBones, IAutoMovieSkeleton, type IAutoMovieSkeletonPoseResolution, type IAutoMovieTransform, IAutoMovieVector3 } from "@automovie/interface";
import { describe, test } from "vitest";
import { namedFacts } from "../internal/test/archetypes/namedFacts";
import { AIRBORNE_CORE } from "../internal/test/engine/AIRBORNE_CORE";
import { airbornePlaced } from "../internal/test/engine/airbornePlaced";
import { joint } from "../internal/test/engine/joint";
import { makePose } from "../internal/test/engine/makePose";
import { makeRng } from "../internal/test/engine/makeRng";
import { PhysicalTolerance } from "../internal/test/engine/PhysicalTolerance";
import { uniform } from "../internal/test/kinematics/uniform";
import { AutoMovieEngineViolationCollector } from "../internal/validation-diagnostics/AutoMovieEngineViolationCollector";
import { AutoMovieEngineQuaternion } from "../math/AutoMovieEngineQuaternion";
import { AutoMovieEngineVector3 } from "../math/AutoMovieEngineVector3";
import { AutoMovieEngineMotionAirborneRotation } from "../motion/AutoMovieEngineMotionAirborneRotation";
import { AutoMovieEnginePhysicalInertiaTensor } from "../physics/AutoMovieEnginePhysicalInertiaTensor";
import { AutoMovieEngineDefaultHumanoidRom } from "../rom/AutoMovieEngineDefaultHumanoidRom";
import { AutoMovieEngineHumanoidRestFrame } from "../rom/AutoMovieEngineHumanoidRestFrame";
import { AutoMovieEngineRomTolerance } from "../rom/AutoMovieEngineRomTolerance";
import { AutoMovieEngineText } from "../text/AutoMovieEngineText";
import { AutoMovieEngineValidation } from "../validation/AutoMovieEngineValidation";
import { AutoMovieEngineKinematics } from "./AutoMovieEngineKinematics";
import { AutoMovieEngineSkeletonPose } from "./AutoMovieEngineSkeletonPose";

function admitFlight(
  props: Parameters<typeof AutoMovieEngineMotionAirborneRotation.prepareIntegrate>[0],
) {
  const result = AutoMovieEngineMotionAirborneRotation.prepareIntegrate(props);
  assert.ok(result.success);
  return result.value;
}

describe("AutoMovieEngineKinematics.prepareFitDigitToTarget prepared baseline", (): void => {
  /** Construct one plain kernel bone; only finger flexion is mobile. */
  function bone(
    name: AutoMovieHumanoidBone,
    parent: AutoMovieHumanoidBone | null,
    x: number,
    axes: IAutoMovieJointAxes,
    finger: boolean,
  ): IAutoMovieBone {
    return {
      bone: name,
      parent,
      axes,
      rest: {
        translation: { x, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
        scale: { x: 1, y: 1, z: 1 },
      },
      constraint: finger
        ? { flexion: { min: 0, max: 90 }, abduction: null, twist: null }
        : null,
    };
  }

  /** Sum the planar unit links and rotate by the independently authored hand/root frame. */
  function target(
    hand: number,
    angles: readonly number[],
  ): { point: IAutoMovieVector3; normal: IAutoMovieVector3 } {
    let angle: number = ((30 + hand) * Math.PI) / 180;
    let x: number = Math.cos(angle);
    let y: number = Math.sin(angle);
    for (const value of angles) {
      angle += (value * Math.PI) / 180;
      x += Math.cos(angle);
      y += Math.sin(angle);
    }
    return {
      point: { x: 2 + x, y: 3 + y, z: 4 },
      normal: { x: -Math.sin(angle), y: Math.cos(angle), z: 0 },
    };
  }

  /**
   * The actual digit task-priority solver may prepare its fixed non-digit pose
   * while every Jacobian probe still applies the current complete finger edits.
   * This is an isolated planar kernel rig, not a Human-motion population claim.
   *
   * Scenarios:
   * 1. Three unit links reach two interior poses and then the first again.
   *    Explicit sums of planar cosines/sines fix the target point and normal,
   *    including a nonidentity root and a fixed hand articulation. The actual
   *    full raw FK of each declared articulation independently witnesses that
   *    both original point and normal are jointly feasible inside the ROM. Raw and
   *    prepared paths retain both absent rate and actual rate5000 behavior;
   *    the folded targets are over0.1m short of the three-link full reach.
   * 2. Changing the non-digit hand articulation between fits (a new hand
   *    record: admitted records are values) requires a new baseline. Current target contact, normal, every actual joint bound and
   *    original-target residual must still hold through prepared and raw paths.
   * 3. Earlier caller-result mutation cannot alter replay.
   * 4. A requested effector outside the rig refuses at the live read.
   *
   * @evidence contracts/development/common.md#meaningful-documentation States the isolated unit-link metre rig, degree/normal equations, fixed versus current solve inputs, absent/positive rate source-admission difference, existing0.5mm digit contact precision and four actual-consumer scenarios.
   * @evidence contracts/development/testing.md#behavioral-verification Reuses each prepared fit across goal and hand changes, substitutes returned joints into raw FK and checks displayed point, normal, residual and ROM. Mutates a returned result before replay and reads an unreachable effector to check refusal.
   * @evidence contracts/development/testing.md#independent-expectations The tip is the fixed proximal offset plus three unit vectors at cumulative finger angles, rotated by root30 plus current hand. The normal applies their cumulative final angle to plus Y. Trigonometric targets never call FK. A separate full raw FK of the explicitly authored interior angles is only a feasibility witness for that same independently calculated point/normal; it does not replace the expected target with an achieved solver answer. The returned world quaternion independently gives displayed normal(-sin(z),cos(z),0); the reported normal must match this actual articulation before its physical error is trusted. Position retains the existing5e-4m digit bound; the displayed normal's chord bound is three declared AutoMovieEngineRomTolerance angular steps in radians, the triangle bound for these three planar hinge contributions.
   */
  test("the actual digit task-priority solver may prepare its fixed non-digit pose while every Jacobian probe still applies the current complete finger edits", (): void => {
    const axes: IAutoMovieJointAxes = {
      flexion: { x: 0, y: 0, z: 1 },
      abduction: { x: 1, y: 0, z: 0 },
      twist: { x: 0, y: 1, z: 0 },
    };
    const names: readonly AutoMovieHumanoidBone[] = [
      "leftIndexProximal",
      "leftIndexIntermediate",
      "leftIndexDistal",
    ];
    const skeleton: IAutoMovieSkeleton = {
      id: "planar-digit-kernel",
      bones: [
        bone("leftHand", null, 0, axes, false),
        bone(names[0]!, "leftHand", 1, axes, true),
        bone(names[1]!, names[0]!, 1, axes, true),
        bone(names[2]!, names[1]!, 1, axes, true),
      ],
    };
    const rig: IAutoMovieSkeletonPoseResolution.IRig =
      AutoMovieEngineSkeletonPose.prepareSkeletonPoseResolution(skeleton, {}, {});
    const pose: IAutoMoviePose = {
      skeleton: skeleton.id,
      root: {
        translation: { x: 2, y: 3, z: 4 },
        rotation: {
          x: 0,
          y: 0,
          z: Math.sin(Math.PI / 12),
          w: Math.cos(Math.PI / 12),
        },
        scale: { x: 1, y: 1, z: 1 },
      },
      joints: [
        joint("leftHand", { flexion: 15 }),
        joint(names[0]!, { flexion: 10 }),
        joint(names[1]!, { flexion: 20 }),
        joint(names[2]!, { flexion: 15 }),
      ],
    };
    const resolve: (pose: IAutoMoviePose) => IAutoMovieResolvedBone[] =
      AutoMovieEngineKinematics.prepareResolvePose(
        skeleton,
        undefined,
        undefined,
        undefined,
        [names[2]!],
      );
    const fixed: AutoMovieEngineKinematics.IDigitFit = {
      skeleton,
      bones: names,
      effector: {
        bone: names[2]!,
        point: { x: 1, y: 0, z: 0 },
        normal: { x: 0, y: 1, z: 0 },
      },
    };
    const fits = ([true, false] as const).flatMap((prepared: boolean) =>
      ([undefined, 5000] as const).map((rate: number | undefined) => ({
        prepared,
        rate,
        fit: AutoMovieEngineKinematics.prepareFitDigitToTarget({
          ...fixed,
          ...(prepared ? { rig } : {}),
          ...(rate === undefined ? {} : { rate }),
        }),
      })),
    );
    let previous: IAutoMovieFitDigitToTarget.IResult | undefined;
    const normalFindings: string[] = [];
    for (const [hand, angles] of [
      [15, [20, 30, 10]],
      [15, [35, 25, 15]],
      [15, [20, 30, 10]],
      [-10, [20, 30, 10]],
    ] as const) {
      // An admitted record is a value: a changed hand is a new record.
      const posed: IAutoMoviePose = {
        ...pose,
        joints: [joint("leftHand", { flexion: hand }), ...pose.joints.slice(1)],
      };
      const wanted: { point: IAutoMovieVector3; normal: IAutoMovieVector3 } =
        target(hand, angles);
      const feasible: IAutoMoviePose = {
        ...posed,
        joints: [
          posed.joints[0]!,
          ...names.map(
            (name: AutoMovieHumanoidBone, index: number): IAutoMovieJointPose =>
              joint(name, { flexion: angles[index]! }),
          ),
        ],
      };
      const witness: IAutoMovieResolvedBone = resolve(feasible)[0]!;
      const witnessAngle: number =
        2 * Math.atan2(witness.worldRotation.z, witness.worldRotation.w);
      assert.ok(angles.every((value: number): boolean => value > 0 && value < 90) &&
          vclose(
            {
              x: witness.worldPosition.x + Math.cos(witnessAngle),
              y: witness.worldPosition.y + Math.sin(witnessAngle),
              z: witness.worldPosition.z,
            },
            wanted.point,
            1e-12,
          ) &&
          vclose(
            { x: -Math.sin(witnessAngle), y: Math.cos(witnessAngle), z: 0 },
            wanted.normal,
            1e-12,
          ), `literal target hand${hand}, angles${angles.join(",")} has a real ROM-interior joint/point/normal witness`);
      for (const { prepared, rate, fit } of fits) {
        const result: IAutoMovieFitDigitToTarget.IResult = fit(
          posed,
          wanted.point,
          wanted.normal,
        );
        const fitted: IAutoMoviePose = {
          ...posed,
          joints: [posed.joints[0]!, ...result.joints],
        };
        const frame: IAutoMovieResolvedBone = resolve(fitted)[0]!;
        const z: number =
          Math.atan2(frame.worldRotation.z, frame.worldRotation.w) * 2;
        const displayed: IAutoMovieVector3 = {
          x: frame.worldPosition.x + Math.cos(z),
          y: frame.worldPosition.y + Math.sin(z),
          z: frame.worldPosition.z,
        };
        const distance: number = Math.hypot(
          displayed.x - wanted.point.x,
          displayed.y - wanted.point.y,
          displayed.z - wanted.point.z,
        );
        const displayedNormal: IAutoMovieVector3 = {
          x: -Math.sin(z),
          y: Math.cos(z),
          z: 0,
        };
        const normalMiss: number = Math.hypot(
          displayedNormal.x - wanted.normal.x,
          displayedNormal.y - wanted.normal.y,
          displayedNormal.z - wanted.normal.z,
        );
        assert.ok(distance <= 5e-4 &&
            vclose(result.point, displayed, 1e-9) &&
            vclose(result.normal, displayedNormal, 1e-9) &&
            nclose(result.residual, distance, 1e-9), `actual digit Jacobian prepared=${prepared}, rate=${rate}: retains displayed point/normal and original residual`);
        if (!(normalMiss <= (3 * AutoMovieEngineRomTolerance * Math.PI) / 180))
          normalFindings.push(
            `secondary normal hand=${hand}, target=(${angles.join(",")}), prepared=${prepared}, rate=${rate}, pointMiss=${distance}, normalChord=${normalMiss}, joints=(${result.joints.map((value: IAutoMovieJointPose): number | null => value.flexion).join(",")}): exceeds declared joint resolution`,
          );
        assert.ok(result.joints.length === 3 &&
            result.joints.every(
              (value: IAutoMovieJointPose): boolean =>
                value.flexion !== null &&
                value.flexion >= 0 &&
                value.flexion <= 90 &&
                (value.abduction === null || value.abduction === 0) &&
                (value.twist === null || value.twist === 0),
            ), "actual clamped digit joints retain each declared interval");
        if (previous !== undefined)
          assert.ok(previous.point.x === 123 &&
              previous.joints[0]!.flexion === 456 &&
              result.point !== previous.point &&
              result.joints !== previous.joints, "new fit cannot borrow or repair an earlier caller result");
        result.point.x = 123;
        result.joints[0]!.flexion = 456;
        previous = result;
      }
    }
    assert.deepEqual(normalFindings, [], "every raw/prepared/rate normal retains the original declared joint resolution");
    const missing: ReturnType<
      typeof AutoMovieEngineKinematics.prepareFitDigitToTarget
    > = AutoMovieEngineKinematics.prepareFitDigitToTarget({
      ...fixed,
      rig,
      effector: { ...fixed.effector, bone: "rightIndexDistal" },
    });
    assert.ok(throwsError(
        () => missing(pose, target(15, [20, 30, 10]).point),
        "cannot resolve rightIndexDistal",
      ), "an effector absent from the rig refuses at the fit");
  });
});

describe("AutoMovieEngineKinematics.prepareArticulatedRig", (): void => {
  /** Closed non-humanoid controls for the independent planar fixture. */
  type Bone = "base" | "link" | "tip";

  /** Local degree input without any humanoid identity. */
  type Rotation = Pick<IAutoMovieJointPose, "flexion" | "abduction" | "twist">;

  /**
   * An unsorted tree and its declared degree box, independent of the engine's
   * prepared graph.
   */
  function rig(): IAutoMovieArticulatedRig<Bone> {
    return {
      id: "planar-links",
      bones: (["tip", "base", "link"] as const).map(
        (bone: Bone): IAutoMovieArticulatedRig<Bone>["bones"][number] => ({
          bone,
          parent: bone === "base" ? null : bone === "link" ? "base" : "link",
          rest: {
            translation: { x: bone === "base" ? 0 : 1, y: 0, z: 0 },
            rotation: { x: 0, y: 0, z: 0, w: 1 },
            scale: { x: 1, y: 1, z: 1 },
          },
          joint: {
            type: "spherical",
            axes: {
              flexion: { x: 1, y: 0, z: 0 },
              abduction: { x: 0, y: 0, z: 1 },
              twist: { x: 0, y: 1, z: 0 },
            },
            limit:
              bone === "link"
                ? {
                    type: "clinical",
                    constraint: {
                      flexion: { min: -45, max: 45 },
                      abduction: { min: 0, max: 90 },
                      twist: null,
                    },
                  }
                : { type: "free" },
          },
        }),
      ),
    };
  }

  /** The spherical joint of a fixture link, to damage its axes. */
  function spherical(
    bone: IAutoMovieArticulatedRig.IBone<Bone>,
  ): IAutoMovieJointSpherical {
    if (bone.joint.type !== "spherical") throw new Error("fixture link");
    return bone.joint;
  }

  /** The clinical boxes of a fixture link, to damage an interval. */
  function clinical(
    bone: IAutoMovieArticulatedRig.IBone<Bone>,
  ): IAutoMovieJointConstraint {
    const joint: IAutoMovieJointSpherical = spherical(bone);
    if (joint.limit.type !== "clinical") throw new Error("fixture limit");
    return joint.limit.constraint;
  }

  /**
   * Named rigid FK admits its graph and computes current parent-space rotations.
   *
   * Scenarios:
   *
   * 1. An unsorted three-link tree has neutral points (0,0),(1,0),(2,0). A base Z
   *    quarter turn gives (0,0),(0,1),(0,2); a link Z quarter turn gives
   *    (0,0),(1,0),(1,1), independently of node declaration order.
   * 2. A translated root moves every frame. The demand for the middle link
   *    includes its parent and omits its child. Prepared data survive changes
   *    to the input rig and to previous results.
   * 3. Explicit degree boxes include endpoints and reject an overshoot or an
   *    immobile-axis turn. Malformed trees, scales, rotations, axes and intervals
   *    refuse without a substitute pose.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Covers unordered named forward kinematics, prepared ownership, live joint values and axis, graph or range admission.
   * @evidence contracts/development/testing.md#behavioral-verification Prepares a code-authored three-link rig and resolves it under explicit root and joint changes. The same owner receives malformed definitions and out-of-range queries.
   * @evidence contracts/development/testing.md#independent-expectations The neutral links lie along +X. A base quarter turn maps both offsets to +Y, while a link turn changes only its descendant. Exact range endpoints and graph structure distinguish valid poses from admission refusals.
   */
  test("named rigid FK admits its graph and computes current parent-space rotations", (): void => {
    const findings: string[] = [];
    const source: IAutoMovieArticulatedRig<Bone> = rig();
    const prepared: IAutoMovieArticulatedRigReader<Bone> =
      AutoMovieEngineKinematics.prepareArticulatedRig(source);
    assert.deepEqual(
      prepared.bones,
      [
      "base",
      "link",
      "tip",
  ],
      "parent-first slots",
    );
    const full: IAutoMovieArticulatedRigReader.IDemand = prepared.demand();
    const middle: IAutoMovieArticulatedRigReader.IDemand = prepared.demand([
      "link",
    ]);
    const baseTurn: Rotation = { flexion: 0, abduction: 90, twist: 0 };
    const linkTurn: Rotation = { flexion: null, abduction: 90, twist: null };
    points("neutral", full.read(), [
      [0, 0],
      [1, 0],
      [2, 0],
    ]);
    points("ancestor", full.read([baseTurn]), [
      [0, 0],
      [0, 1],
      [0, 2],
    ]);
    points("child", full.read([undefined, linkTurn]), [
      [0, 0],
      [1, 0],
      [1, 1],
    ]);
    points("middle demand", middle.read([baseTurn]), [[0, 0], [0, 1], undefined]);
    points(
      "root",
      full.read([undefined, linkTurn], {
        translation: { x: 3, y: 4, z: 0 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
        scale: { x: 1, y: 1, z: 1 },
      }),
      [
        [3, 4],
        [4, 4],
        [4, 5],
      ],
    );
    const root: IAutoMovieTransform = {
      translation: { x: -3.5, y: 4.125, z: -1.25 },
      rotation: { x: 0, y: Math.SQRT1_2, z: 0, w: Math.SQRT1_2 },
      scale: { x: 1, y: 1, z: 1 },
    };
    const carried = full.read([baseTurn], root)[0]!;
    const parent = { position: carried.translation, rotation: carried.rotation };
    const path = prepared.prepareSphericalPath?.("base", ["link", "tip"]);
    assert(path);
    const turns = [linkTurn, { flexion: -13, abduction: 7, twist: -9 }];
    const tip = full.read([baseTurn, ...turns], root)[2]!;
    assert.deepEqual(path(parent, turns), { position: tip.translation, rotation: tip.rotation });
    assert.equal(prepared.prepareSphericalPath?.("base", ["tip"]), undefined);
    assert.equal(prepared.prepareSphericalPath?.("base", []), undefined);
    const mixed = rig();
    mixed.bones.find(({ bone }) => bone === "tip")!.joint = { type: "fixed" };
    assert.equal(AutoMovieEngineKinematics.prepareArticulatedRig(mixed)
      .prepareSphericalPath?.("base", ["link", "tip"]), undefined);
    source.bones[2]!.rest.translation.x = 1000;
    spherical(source.bones[2]!).axes.flexion.x = 0;
    const output: readonly (IAutoMovieTransform | undefined)[] = full.read();
    points("input ownership", output, [
      [0, 0],
      [1, 0],
      [2, 0],
    ]);
    output[2]!.translation.x = 999;
    points("output ownership", full.read(), [
      [0, 0],
      [1, 0],
      [2, 0],
    ]);
    refuses("box limit overshoot", (): unknown =>
      full.read([undefined, { flexion: 0, abduction: 90.001, twist: 0 }]),
    );
    refuses("immobile axis", (): unknown =>
      full.read([undefined, { flexion: 0, abduction: 0, twist: 1 }]),
    );
    refuses("carried path immobile axis", (): unknown =>
      path(parent, [{ flexion: 0, abduction: 0, twist: 1 }]),
    );

    for (const damage of [
      (value: IAutoMovieArticulatedRig<Bone>): void => {
        value.bones[0]!.bone = "base";
      },

      (value: IAutoMovieArticulatedRig<Bone>): void => {
        value.bones[2]!.parent = "tip";
      },
      (value: IAutoMovieArticulatedRig<Bone>): void => {
        value.bones[2]!.parent = null;
      },
      (value: IAutoMovieArticulatedRig<Bone>): void => {
        value.bones[0]!.rest.scale.x = 2;
      },
      (value: IAutoMovieArticulatedRig<Bone>): void => {
        value.bones[0]!.rest.rotation.w = 0;
      },

      (value: IAutoMovieArticulatedRig<Bone>): void => {
        clinical(value.bones[2]!).abduction!.min = 100;
      },
    ]) {
      const invalid: IAutoMovieArticulatedRig<Bone> = rig();
      damage(invalid);
      refuses("malformed rig", (): unknown =>
        AutoMovieEngineKinematics.prepareArticulatedRig(invalid),
      );
    }
    const skewed: IAutoMovieArticulatedRig<Bone> = rig();
    spherical(skewed.bones[0]!).axes.abduction.x = 1;
    refuses(
      "nonorthogonal basis",
      (): unknown => AutoMovieEngineKinematics.prepareArticulatedRig(skewed),
      "planar-links/tip.axes.abduction flexion and abduction axes must be orthogonal",
    );
    const names = { base: "__proto__", link: "constructor", tip: "toString" };
    const renamed: IAutoMovieArticulatedRig = {
      id: "named-links",
      bones: rig().bones.map(({ bone, parent, rest, joint }) => ({
        bone: names[bone],
        parent: parent === null ? null : names[parent],
        rest,
        joint,
      })),
    };
    const indexed = AutoMovieEngineKinematics.prepareArticulatedRig(renamed);
    const reordered = AutoMovieEngineKinematics.prepareArticulatedRig({
      ...renamed,
      bones: renamed.bones.slice().reverse(),
    });
    assert.deepEqual(indexed.bones, ["__proto__", "constructor", "toString"]);
    assert.deepEqual(reordered.bones, indexed.bones);
    assert.deepEqual(
      indexed.demand(["toString"]).read([baseTurn]),
      reordered.demand(["toString"]).read([baseTurn]),
    );
    assert.deepEqual(findings, [], "named articulated FK and admission");

    /**
     * Independent literal planar positions test the complete transformed
     * hierarchy.
     */
    function points(
      label: string,
      frames: readonly (IAutoMovieTransform | undefined)[],
      expected: readonly (readonly [number, number] | undefined)[],
    ): void {
      for (const [index, bone] of prepared.bones.entries()) {
        const frame: IAutoMovieTransform | undefined = frames[index];
        const point: readonly [number, number] | undefined = expected[index];
        if (point === undefined) {
          if (frame !== undefined) findings.push(`${label}/${bone} was composed`);
          continue;
        }
        if (
          frame === undefined ||
          !nclose(frame.translation.x, point[0], 1e-12) ||
          !nclose(frame.translation.y, point[1], 1e-12) ||
          !nclose(frame.translation.z, 0, 1e-12)
        )
          findings.push(`${label}/${bone} has a wrong world point`);
      }
    }

    /**
     * Each independent invalid case must throw rather than returning a fabricated
     * frame.
     */
    function refuses(
      label: string,
      run: () => unknown,
      diagnostic?: string,
    ): void {
      try {
        run();
        findings.push(`${label} was accepted`);
      } catch (error) {
        if (
          !(error instanceof RangeError) ||
          (diagnostic !== undefined && !error.message.includes(diagnostic))
        )
          findings.push(`${label}: ${String(error)}`);
      }
    }
  });
});

describe("AutoMovieEngineKinematics.prepareResolveLookAt", (): void => {
  const LOOK_AT: IAutoMovieLookAtBone = {
    type: "bone",
    horizontalInner: 20,
    horizontalOuter: 30,
    verticalDown: 25,
    verticalUp: 15,
  };

  const DEGREE: number = Math.PI / 180;

  /** A head with two eyes at identity rest, declaring no axes. */
  const RIG: IAutoMovieSkeleton = {
    id: "skeleton-1",
    bones: (
      [
        ["hips", null, { x: 0, y: 1, z: 0 }],
        ["head", "hips", { x: 0, y: 0.6, z: 0 }],
        ["leftEye", "head", { x: 0.03, y: 0.1, z: 0.05 }],
        ["rightEye", "head", { x: -0.03, y: 0.1, z: 0.05 }],
      ] as const
    ).map(
      ([bone, parent, translation]: readonly [
        AutoMovieHumanoidBone,
        AutoMovieHumanoidBone | null,
        IAutoMovieVector3,
      ]): IAutoMovieBone => ({
        bone,
        parent,
        rest: {
          translation,
          rotation: { x: 0, y: 0, z: 0, w: 1 },
          scale: { x: 1, y: 1, z: 1 },
        },
        constraint: null,
      }),
    ),
  };

  function expression(
    preset: AutoMovieExpressionPreset,
    intensity: number,
    blendshapes: IAutoMovieBlendshapeChannel[] | null = null,
  ): IAutoMovieExpression {
    return { preset, intensity, blendshapes };
  }

  /** Each eye's `[flexion, twist]` in the resolved sample, `0` for null. */
  function turns(
    sample: IAutoMovieMotionSample,
  ): Record<"leftEye" | "rightEye", [number, number]> {
    function of(bone: AutoMovieHumanoidBone): [number, number] {
      const found: IAutoMovieJointPose | undefined = sample.pose.joints.find(
        (j: IAutoMovieJointPose): boolean => j.bone === bone,
      );
      return [found?.flexion ?? 0, found?.twist ?? 0];
    }
    return { leftEye: of("leftEye"), rightEye: of("rightEye") };
  }

  /** The eye's world gaze direction, its rest +Z turned by the resolved pose. */
  function look(resolved: IAutoMovieResolvedBone): IAutoMovieVector3 {
    return AutoMovieEngineQuaternion.rotateVector(resolved.worldRotation, {
      x: 0,
      y: 0,
      z: 1,
    });
  }

  /** Degrees the gaze turns toward +X from +Z. */
  function yaw(eye: IAutoMovieResolvedBone): number {
    const v: IAutoMovieVector3 = look(eye);
    return Math.atan2(v.x, v.z) / DEGREE;
  }

  /** Degrees the gaze rises toward +Y from +Z. */
  function pitch(eye: IAutoMovieResolvedBone): number {
    const v: IAutoMovieVector3 = look(eye);
    return Math.atan2(v.y, v.z) / DEGREE;
  }

  /**
   * Pins how a bone gaze turns the eye joints: which channels move which eye,
   * along which clinical axis and sign, by how much, and what is left on the
   * expression.
   *
   * The rig is synthetic: a head with two eye bones at identity rest, declaring
   * no axes, so the default basis applies (flexion about X, twist about Y) and
   * each eye looks along +Z. The ranges are test inputs.
   *
   * Scenarios:
   *
   * 1. `lookLeft` at full intensity turns the left eye 30 degrees outward and the
   *    right eye 20 degrees inward, both toward +X, the model's left.
   * 2. `lookRight` at half intensity turns the left eye 10 degrees inward and the
   *    right eye 15 degrees outward, both toward −X.
   * 3. `lookDown` turns both eyes 25 degrees down (−Y), `lookUp` 15 up.
   * 4. A listed `eyeLookOutLeft` 0.5 replaces the preset's left-eye weight while the
   *    right eye keeps it; the gaze preset becomes `neutral`, the eye channels
   *    leave the list and `jawOpen` stays.
   * 5. A gaze adds to the angles the pose authors on an eye and keeps its abduction.
   * 6. The sample is returned unchanged for no lookAt, an expression lookAt, a null
   *    expression and an expression without gaze; a zero-weight gaze adds no eye
   *    joint.
   * 7. The default range of motion admits a horizontal gaze on the eyes' twist and
   *    refuses an eye roll on their abduction.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Covers per-eye horizontal and vertical gaze, intensity, overrides, expression ownership, bypass and default ROM.
   * @evidence contracts/development/testing.md#behavioral-verification Calls prepareResolveLookAt's reader on a synthetic eye rig and tests the resulting clinical joints and resolved directions. It also checks expression preservation and the validator's gaze/roll decisions.
   * @evidence contracts/development/testing.md#independent-expectations The fixture's asymmetric bounds and authored intensities fix the independent eye angles. Cardinal axes establish movement signs. A channel override replaces its own weight only, while a bypass returns the original sample.
   */
  test("pins how a bone gaze turns the eye joints: which channels move which eye, along which clinical axis and sign, by how much, and what is left on the expression", (): void => {
    const resolveGaze = AutoMovieEngineKinematics.prepareResolveLookAt(LOOK_AT);
    const resolveEyes = AutoMovieEngineSkeletonPose.prepareSkeletonPoseResolution(
      RIG,
    ).prepareBones(["leftEye", "rightEye"]).resolve;
    function gaze(
      preset: AutoMovieExpressionPreset,
      intensity: number,
      blendshapes: IAutoMovieBlendshapeChannel[] | null = null,
    ): IAutoMovieMotionSample {
      return resolveGaze({
        pose: makePose([]),
        expression: expression(preset, intensity, blendshapes),
      });
    }

    // 1. look left: left eye outward 30, right eye inward 20, both to +X
    const left: IAutoMovieMotionSample = gaze("lookLeft", 1);
    const leftEyes: IAutoMovieResolvedBone[] = resolveEyes(left.pose);
    assert.deepEqual(turns(left), {
      leftEye: [0, 30],
      rightEye: [0, 20],
    }, "look left turns");
    assert.ok(nclose(yaw(leftEyes[0]!), 30, 1e-9) && nclose(yaw(leftEyes[1]!), 20, 1e-9), "look left points both eyes to +X by their turns");

    // 2. look right at half intensity: left eye inward 10, right eye outward 15
    const right: IAutoMovieMotionSample = gaze("lookRight", 0.5);
    const rightEyes: IAutoMovieResolvedBone[] = resolveEyes(right.pose);
    assert.deepEqual(turns(right), {
      leftEye: [0, -10],
      rightEye: [0, -15],
    }, "look right turns");
    assert.ok(nclose(yaw(rightEyes[0]!), -10, 1e-9) &&
        nclose(yaw(rightEyes[1]!), -15, 1e-9), "look right points both eyes to −X");

    // 3. down and up
    const down: IAutoMovieMotionSample = gaze("lookDown", 1);
    const downEyes: IAutoMovieResolvedBone[] = resolveEyes(down.pose);
    const up: IAutoMovieMotionSample = gaze("lookUp", 1);
    const upEyes: IAutoMovieResolvedBone[] = resolveEyes(up.pose);
    assert.deepEqual([turns(down), turns(up)], [
        { leftEye: [25, 0], rightEye: [25, 0] },
        { leftEye: [-15, 0], rightEye: [-15, 0] },
      ], "look down and up turns");
    assert.ok(nclose(pitch(downEyes[0]!), -25, 1e-9) &&
        nclose(pitch(downEyes[1]!), -25, 1e-9) &&
        nclose(pitch(upEyes[0]!), 15, 1e-9) &&
        nclose(pitch(upEyes[1]!), 15, 1e-9), "look down points below, look up above");

    // 4. a listed channel overrides the preset; gaze leaves the expression
    const overridden: IAutoMovieMotionSample = gaze("lookLeft", 1, [
      { channel: "eyeLookOutLeft", weight: 0.5 },
      { channel: "jawOpen", weight: 0.3 },
    ]);
    assert.deepEqual(turns(overridden), {
      leftEye: [0, 15],
      rightEye: [0, 20],
    }, "override turns");
    assert.deepEqual(overridden.expression, {
      preset: "neutral",
      intensity: 1,
      blendshapes: [{ channel: "jawOpen", weight: 0.3 }],
    }, "gaze leaves the expression");

    // 5. adds to authored eye angles
    const authored: IAutoMovieMotionSample = resolveGaze({
      pose: makePose([joint("leftEye", { flexion: 5, abduction: 2 })]),
      expression: expression("lookDown", 1),
    });
    assert.deepEqual(authored.pose.joints.find(
        (j: IAutoMovieJointPose): boolean => j.bone === "leftEye",
      ), { bone: "leftEye", flexion: 30, abduction: 2, twist: null }, "authored eye angles carry the gaze");

    // 6. identity returns and the zero-weight boundary
    const plain: IAutoMovieMotionSample = {
      pose: makePose([]),
      expression: expression("lookLeft", 1),
    };
    const happy: IAutoMovieMotionSample = {
      pose: makePose([]),
      expression: expression("happy", 1),
    };
    const silent: IAutoMovieMotionSample = {
      pose: makePose([]),
      expression: null,
    };
    assert.deepEqual([
        AutoMovieEngineKinematics.prepareResolveLookAt(undefined)(plain) ===
          plain,
        AutoMovieEngineKinematics.prepareResolveLookAt({ type: "expression" })(
          plain,
        ) === plain,
        resolveGaze(silent) === silent,
        resolveGaze(happy) === happy,
      ], [true, true, true, true], "no bone gaze returns the sample itself");
    assert.deepEqual(gaze("lookLeft", 0).pose.joints, [], "a zero-weight gaze adds no eye joint");

    // 7. the default eye rows hold a horizontal gaze and refuse a roll
    const admitted = AutoMovieEngineValidation.validatePoseResult(left.pose, RIG);
    const rolled = AutoMovieEngineValidation.validatePoseResult(
      makePose([joint("leftEye", { abduction: 5 })]),
      RIG,
    );
    assert.deepEqual([
        admitted.success
          ? (admitted.warnings?.length ?? 0)
          : admitted.errors.length,
        rolled.success
          ? (rolled.warnings?.length ?? 0) > 0
          : rolled.errors.length > 0,
      ], [0, true], "default ROM admits the gaze and refuses an eye roll");
  });
});

describe("AutoMovieEngineKinematics momentum intervals", (): void => {
  /**
   * Share one independent spin model across the two public synchronous operation
   * owners.
   */
  function reentrantReaders(): void {
    const identity: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };
    const origin: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
    const moments: IAutoMovieVector3 = { x: 2, y: 3, z: 4 };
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
    let enter: (() => void) | undefined;
    let momentReads: number = 0;
    const first: IAutoMovieCombinePhysicalMassProperties.IPart = {
      get mass(): number {
        const callback: (() => void) | undefined = enter;
        enter = undefined;
        callback?.();
        return 1;
      },
      centerOfMass: origin,
      inertiaRotation: identity,
      inertia: {
        get x(): number {
          momentReads++;
          return 2;
        },
        y: 3,
        z: 4,
      },
    };
    const before: AutoMovieEngineKinematics.IPosedBody = {
      centre: origin,
      parts: [first],
    };
    const after: AutoMovieEngineKinematics.IPosedBody = {
      centre: origin,
      parts: [
        part(1, origin, moments, {
          x: Math.sin(0.5),
          y: 0,
          z: 0,
          w: Math.cos(0.5),
        }),
      ],
    };
    const nestedBefore: AutoMovieEngineKinematics.IPosedBody = {
      centre: origin,
      parts: [part(1, origin, moments, identity)],
    };
    const nestedAfter: AutoMovieEngineKinematics.IPosedBody = {
      centre: origin,
      parts: [
        part(1, origin, moments, {
          x: 0,
          y: 0,
          z: Math.sin(0.25),
          w: Math.cos(0.25),
        }),
      ],
    };
    const interval =
      AutoMovieEngineKinematics.prepareResolveAutoMovieMomentumBetween(model);
    const findings: string[] = [];
    const readers: readonly {
      name: string;
      outer: () => IAutoMovieVector3;
      nested: () => IAutoMovieVector3;
    }[] = [
      {
        name: "tensor spin",
        outer: (): IAutoMovieVector3 =>
          AutoMovieEnginePhysicalInertiaTensor.prepareSpin(before.parts[0]!)(
            { x: Math.sin(0.25), y: 0, z: 0, w: Math.cos(0.25) },
            { x: 1, y: 0, z: 0 },
          ),
        nested: (): IAutoMovieVector3 =>
          AutoMovieEnginePhysicalInertiaTensor.prepareSpin(
            nestedBefore.parts[0]!,
          )(
            { x: 0, y: 0, z: Math.sin(0.125), w: Math.cos(0.125) },
            { x: 0, y: 0, z: 2 },
          ),
      },
      {
        name: "momentum interval",
        outer: (): IAutoMovieVector3 => interval(before, after, 1).angular,
        nested: (): IAutoMovieVector3 =>
          interval(nestedBefore, nestedAfter, 0.25).angular,
      },
    ];
    for (const reader of readers) {
      let baseline: number = 0;
      try {
        momentReads = 0;
        const ordinary: IAutoMovieVector3 = reader.outer();
        baseline = momentReads;
        if (
          !(
            baseline > 0 &&
            vclose(ordinary, { x: 2, y: 0, z: 0 }, PhysicalTolerance.ROUNDING)
          )
        )
          findings.push(
            `${reader.name}: ordinary positive-work control is wrong`,
          );
        let visits: number = 0;
        let nested: IAutoMovieVector3 | undefined;
        enter = (): void => {
          visits++;
          nested = reader.nested();
        };
        const outer: IAutoMovieVector3 = reader.outer();
        if (
          !(
            visits === 1 &&
            nested !== undefined &&
            vclose(nested, { x: 0, y: 0, z: 8 }, PhysicalTolerance.ROUNDING) &&
            vclose(outer, { x: 2, y: 0, z: 0 }, PhysicalTolerance.ROUNDING)
          )
        )
          findings.push(
            `${reader.name}: nested and outer physical spins interfered`,
          );
      } catch (error) {
        findings.push(
          `${reader.name}: nested public query failed: ${String(error)}`,
        );
      } finally {
        enter = undefined;
      }
      const failure: Error = new Error(
        `owned ${reader.name} input getter failure`,
      );
      let thrown: unknown;
      enter = (): void => {
        throw failure;
      };
      try {
        reader.outer();
      } catch (error) {
        thrown = error;
      } finally {
        enter = undefined;
      }
      if (thrown !== failure)
        findings.push(`${reader.name}: lost the owned getter failure identity`);
      try {
        momentReads = 0;
        const recovered: IAutoMovieVector3 = reader.outer();
        if (
          !(
            vclose(recovered, { x: 2, y: 0, z: 0 }, PhysicalTolerance.ROUNDING) &&
            momentReads > 0 &&
            momentReads <= baseline
          )
        )
          findings.push(
            `${reader.name}: post-throw result/work did not recover, live reads ${momentReads}, ordinary ${baseline}`,
          );
      } catch (error) {
        findings.push(
          `${reader.name}: post-throw public query failed: ${String(error)}`,
        );
      }
    }
    assert.deepEqual(findings, [], "both prepared consumers retain reentrant and post-throw semantics");
  }

  /** Copy owned rigid-part SI data into one posed endpoint. */
  function part(
    mass: number,
    centre: IAutoMovieVector3,
    inertia: IAutoMovieVector3,
    rotation: IAutoMovieQuaternion,
  ): IAutoMovieCombinePhysicalMassProperties.IPart {
    return {
      mass,
      centerOfMass: { ...centre },
      inertia: { ...inertia },
      inertiaRotation: { ...rotation },
    };
  }

  /**
   * Prepared interval momentum reads each pair of endpoint poses. Their
   * separation in time, mass, centres and inertia determine the measured momentum.
   *
   * Scenarios:
   *
   * 1. One part turns Z90 while translating (2,-1,0.5). Its spin is Iz*pi/2 divided
   *    by the interval; changing only 0.5 to 1 second halves it and the linear
   *    momentum without a changed endpoint quaternion.
   * 2. Editing the same principal moment, endpoint quaternion, total mass and centre
   *    in place changes the respective physical answer. Returned vectors remain
   *    independent after caller mutation and later reads.
   * 3. Two equal point masses move oppositely along Y from X=-1 and X=1. Their
   *    orbital momentum is -2 about Z, doubles when their displacement doubles
   *    and doubles again when each actual part mass doubles.
   * 4. One origin-centred part has principal moments(2,3,4). The outer X1rad
   *    interval over1s gives angular momentum2X; one getter-triggered nested
   *    Z0.5rad interval over0.25s gives8Z. The same fixture exercises the
   *    tensor spin and the prepared interval reader. Each
   *    outer result survives its nested query; an owned getter exception
   *    propagates unchanged and the next query retains the numeric answer without
   *    more live-moment reads than its ordinary positive baseline.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Explains current dynamic mass, inertia, clock and positions with reusable rotation algebra, including reentrance and failure.
   * @evidence contracts/development/testing.md#behavioral-verification Changes interval endpoints and mass records in place, performs getter-triggered nested reads across three consumers and observes post-throw results.
   * @evidence contracts/development/testing.md#independent-expectations Cardinal spin follows Iθ/Δt. The outer and inner fixtures yield 2X and 8Z, and opposite point travel yields -2Z before doubling displacement and mass.
   */
  test("prepared interval momentum reads each pair of endpoint poses", (): void => {
    const identity: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };
    const model: IAutoMovieResolveCenterOfMass.IModel = {
      mass: 3,
      segments: [
        {
          bone: "hips",
          mass: 3,
          point: { x: 0, y: 0, z: 0 },
          inertia: { x: 2, y: 3, z: 5 },
          axes: { ...identity },
        },
      ],
    };
    const before: AutoMovieEngineKinematics.IPosedBody = {
      centre: { x: 0, y: 0, z: 0 },
      parts: [part(3, { x: 0, y: 0, z: 0 }, { x: 2, y: 3, z: 5 }, identity)],
    };
    const after: AutoMovieEngineKinematics.IPosedBody = {
      centre: { x: 2, y: -1, z: 0.5 },
      parts: [
        part(
          3,
          { x: 2, y: -1, z: 0.5 },
          { x: 2, y: 3, z: 5 },
          { x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 },
        ),
      ],
    };
    const read =
      AutoMovieEngineKinematics.prepareResolveAutoMovieMomentumBetween(model);
    const first: AutoMovieEngineKinematics.IMomentumMeasure = read(
      before,
      after,
      0.5,
    );
    assert.ok(vclose(first.velocity, { x: 4, y: -2, z: 1 }, PhysicalTolerance.ROUNDING) &&
        vclose(
          first.linear,
          { x: 12, y: -6, z: 3 },
          PhysicalTolerance.ROUNDING,
        ) &&
        vclose(
          first.angular,
          { x: 0, y: 0, z: 5 * Math.PI },
          PhysicalTolerance.ROUNDING,
        ), "translation plus cardinal spin over half a second");
    const slower: AutoMovieEngineKinematics.IMomentumMeasure = read(
      before,
      after,
      1,
    );
    assert.ok(vclose(
        slower.velocity,
        { x: 2, y: -1, z: 0.5 },
        PhysicalTolerance.ROUNDING,
      ) &&
        vclose(
          slower.linear,
          { x: 6, y: -3, z: 1.5 },
          PhysicalTolerance.ROUNDING,
        ) &&
        vclose(
          slower.angular,
          { x: 0, y: 0, z: 2.5 * Math.PI },
          PhysicalTolerance.ROUNDING,
        ), "same endpoint pair obeys the current duration");
    before.parts[0]!.inertia.z = 7;
    after.parts[0]!.inertia.z = 7;
    model.segments[0]!.inertia.z = 7;
    assert.ok(nclose(
        read(before, after, 1).angular.z,
        3.5 * Math.PI,
        PhysicalTolerance.ROUNDING,
      ), "changed inertia remains a current spin input");
    after.parts[0]!.inertiaRotation.z = 1;
    after.parts[0]!.inertiaRotation.w = 0;
    assert.ok(nclose(
        read(before, after, 1).angular.z,
        7 * Math.PI,
        PhysicalTolerance.ROUNDING,
      ), "mutated same endpoint quaternion invalidates its turn");
    model.mass = 6;
    model.segments[0]!.mass = 6;
    before.parts[0]!.mass = 6;
    after.parts[0]!.mass = 6;
    after.centre.x = 4;
    after.parts[0]!.centerOfMass.x = 4;
    assert.ok(vclose(
        read(before, after, 1).linear,
        { x: 24, y: -6, z: 3 },
        PhysicalTolerance.ROUNDING,
      ), "current total mass and endpoint centre determine linear momentum");
    first.angular.z = 123;
    first.linear.x = 456;
    read(before, after, 1);
    assert.ok(nclose(first.angular.z, 123, 0) &&
        nclose(first.linear.x, 456, 0) &&
        vclose(
          slower.angular,
          { x: 0, y: 0, z: 2.5 * Math.PI },
          PhysicalTolerance.ROUNDING,
        ), "earlier output remains owned and other outputs remain independent");

    const pair: IAutoMovieResolveCenterOfMass.IModel = {
      mass: 2,
      segments: ["hips", "chest"].map(
        (bone: string): IAutoMovieResolveCenterOfMass.ISegment => ({
          bone: bone as "hips" | "chest",
          mass: 1,
          point: { x: 0, y: 0, z: 0 },
          inertia: { x: 0, y: 0, z: 0 },
          axes: { ...identity },
        }),
      ),
    };
    const zero: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
    const readPair =
      AutoMovieEngineKinematics.prepareResolveAutoMovieMomentumBetween(pair);
    const start: AutoMovieEngineKinematics.IPosedBody = {
      centre: { ...zero },
      parts: [
        part(1, { x: -1, y: 0, z: 0 }, zero, identity),
        part(1, { x: 1, y: 0, z: 0 }, zero, identity),
      ],
    };
    const end: AutoMovieEngineKinematics.IPosedBody = {
      centre: { ...zero },
      parts: [
        part(1, { x: -1, y: 1, z: 0 }, zero, identity),
        part(1, { x: 1, y: -1, z: 0 }, zero, identity),
      ],
    };
    assert.ok(vclose(
        readPair(start, end, 1).angular,
        { x: 0, y: 0, z: -2 },
        PhysicalTolerance.ROUNDING,
      ), "opposite point-mass travel has physical orbital momentum");
    end.parts[0]!.centerOfMass.y = 2;
    end.parts[1]!.centerOfMass.y = -2;
    assert.ok(vclose(
        readPair(start, end, 1).angular,
        { x: 0, y: 0, z: -4 },
        PhysicalTolerance.ROUNDING,
      ), "changed centres cannot reuse orbital momentum");
    pair.mass = 4;
    for (let i: number = 0; i < 2; i++) {
      pair.segments[i]!.mass = 2;
      start.parts[i]!.mass = 2;
      end.parts[i]!.mass = 2;
    }
    assert.ok(vclose(
        readPair(start, end, 1).angular,
        { x: 0, y: 0, z: -8 },
        PhysicalTolerance.ROUNDING,
      ), "changed actual part masses cannot reuse orbital momentum");
    reentrantReaders();
  });
});

describe("AutoMovieEngineKinematics momentum", (): void => {
  /** Rounding of a few unit-mass sums and one finite difference. */
  const ROUNDING: number = 1e-9;

  /** The identity orientation. */
  const IDENTITY: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };

  /** Two thin rings of mass 1 and intrinsic moments (2, 1, 1) at x = -1 and +1. */
  const MODEL: IAutoMovieResolveCenterOfMass.IModel = {
    mass: 2,
    segments: (["hips", "head"] as const).map(
      (bone: "hips" | "head"): IAutoMovieResolveCenterOfMass.ISegment => ({
        bone,
        mass: 1,
        point: { x: 0, y: 0, z: 0 },
        inertia: { x: 2, y: 1, z: 1 },
        axes: IDENTITY,
      }),
    ),
  };

  /** The rings, both turned about X by 0.25 rad per second of `t`. */
  function prepareRings(): (t: number) => IAutoMovieResolvedBones {
    const place: ReturnType<typeof airbornePlaced> = airbornePlaced([
      "hips",
      "head",
    ]);
    const positions: readonly IAutoMovieVector3[] = [
      { x: -1, y: 0, z: 0 },
      { x: 1, y: 0, z: 0 },
    ];
    const turn: (angle: number) => IAutoMovieQuaternion =
      AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 });
    return (t: number): IAutoMovieResolvedBones =>
      place(positions, turn((0.25 * t * 180) / Math.PI));
  }

  /** Scenario 4: the momentum read from the posed bones is the flight's. */
  function readBack(): boolean {
    const origin: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
    const place: ReturnType<typeof airbornePlaced> =
      airbornePlaced(["hips", "head", "leftFoot"]);
    const measure: ReturnType<typeof AutoMovieEngineKinematics.prepareResolveAutoMovieMomentum> =
      AutoMovieEngineKinematics.prepareResolveAutoMovieMomentum(AIRBORNE_CORE);
    function shape(t: number): IAutoMovieResolvedBones {
      const oscillation: number = 0.3 * Math.sin(2 * Math.PI * t);
      return place([
        origin,
        { x: 0, y: 0.6, z: oscillation },
        { x: 0, y: -0.6, z: -oscillation },
      ]);
    }
    const momentum: { x: number; y: number; z: number } = { x: 35, y: 6, z: -4 };
    const flight: IAutoMovieIntegrateAirborneRotation.IFlight =
      admitFlight({
        history: AutoMovieEngineMotionAirborneRotation.prepareHistory(
          AIRBORNE_CORE,
          shape,
        ),
        start: 0,
        end: 1,
        q0: IDENTITY,
        momentum,
      });
    function turned(t: number): IAutoMovieResolvedBones {
      const q: IAutoMovieQuaternion = flight.orientation(t);
      return shape(t).map(
        (resolved: IAutoMovieResolvedBone | undefined): IAutoMovieResolvedBone | undefined =>
          resolved === undefined
            ? undefined
            : {
                ...resolved,
                worldPosition: AutoMovieEngineQuaternion.rotateVector(
                  q,
                  resolved.worldPosition,
                ),
                worldRotation: AutoMovieEngineQuaternion.multiply(
                  q,
                  resolved.worldRotation,
                ),
              },
      );
    }
    const step: number = 1e-3;
    let holds: boolean = true;
    for (let index: number = 1; index <= 20; ++index) {
      const t: number = index / 21;
      const read: IAutoMovieVector3 =
        measure(turned(t - step), turned(t + step), 2 * step).angular;
      holds &&=
        AutoMovieEngineVector3.length(
          AutoMovieEngineVector3.subtract(read, momentum),
        ) /
          AutoMovieEngineVector3.length(momentum) <=
        1e-3;
    }
    return holds;
  }

  /**
   * `AutoMovieEngineKinematics.prepareResolveAutoMovieMomentum` reduces posed parts to a
   * centre of mass, an inertia tensor and, between two poses, a linear and
   * angular momentum.
   *
   * Scenarios, on the ring pair spinning about X at 0.25 rad/s:
   *
   * 1. Between the poses at 0.25 s and 0.75 s the centre is the origin and the
   *    linear momentum 0; the angular momentum is 2 rings x 2 kg m^2 x 0.25 rad/s
   *    = (1, 0, 0).
   * 2. The composite tensor is 4 I: the intrinsic (2, 1, 1) plus the parallel-axis
   *    terms (0, 2, 2) of masses 1 at distance 1.
   * 3. An interval of zero seconds is refused.
   * 4. Read-back: for the three-mass body whose head and foot oscillate along z (0.3
   *    sin 2 pi t, the foot opposite) over a one second flight of momentum (35,
   *    6, -4), the angular momentum read from the displayed bones (the shape
   *    turned by the integrated orientation) equals the take-off momentum within
   *    1e-3 relative at 20 instants.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Covers centre, tensor, interval and pose-based momentum, including a numerical integration read-back and zero interval.
   * @evidence contracts/development/testing.md#behavioral-verification Calls the momentum readers on an explicit ring pair and on sampled displayed numerical bones from a variable-shape flight fixture.
   * @evidence contracts/development/testing.md#independent-expectations Two rings supply angular momentum of one kg m squared/s. The intrinsic and parallel-axis terms sum to four times the identity. The flight read-back uses the imposed take-off momentum as its tolerance reference.
   */
  test("AutoMovieEngineKinematics.prepareResolveAutoMovieMomentum reduces posed parts to a centre of mass, an inertia tensor and, between two poses, a linear and angular momentum", (): void => {
    const bones: ReturnType<typeof prepareRings> = prepareRings();
    const pose: ReturnType<typeof AutoMovieEngineKinematics.prepareResolveAutoMovieMomentumPose> =
      AutoMovieEngineKinematics.prepareResolveAutoMovieMomentumPose(MODEL);
    const between: ReturnType<typeof AutoMovieEngineKinematics.prepareResolveAutoMovieMomentumBetween> =
      AutoMovieEngineKinematics.prepareResolveAutoMovieMomentumBetween(MODEL);
    const before: AutoMovieEngineKinematics.IPosedBody =
      pose(bones(0.25));
    const after: AutoMovieEngineKinematics.IPosedBody =
      pose(bones(0.75));
    const momentum: IAutoMovieBodyMomentum =
      between(before, after, 0.5);
    assert.ok(AutoMovieEngineVector3.length(before.centre) <= ROUNDING &&
        AutoMovieEngineVector3.length(after.centre) <= ROUNDING &&
        AutoMovieEngineVector3.length(momentum.linear) <= ROUNDING &&
        AutoMovieEngineVector3.length(
          AutoMovieEngineVector3.subtract(momentum.angular, { x: 1, y: 0, z: 0 }),
        ) <= ROUNDING, "stationary centre, spin momentum");
    const tensor: number[][] =
      AutoMovieEngineKinematics.prepareResolveAutoMovieMomentumInertia(MODEL)(
        bones(0.5),
      );
    assert.ok(tensor.every((row: number[], i: number): boolean =>
        row.every(
          (value: number, j: number): boolean =>
            Math.abs(value - (i === j ? 4 : 0)) <= ROUNDING,
        ),
      ), "the composite tensor");
    assert.ok(readBack(), "read-back of a moving shape");
    assert.ok(throwsError((): void => {
        between(before, after, 0);
      }), "zero seconds");
  });
});

describe("AutoMovieEngineKinematics.prepareClampJointRom", (): void => {
  /**
   * The cap pull is closed to the joint resolution, a hundredth of a degree of
   * swing (`AutoMovieEngineRomTolerance`); its landing agrees to that.
   */
  const CAP: number = 0.01;

  /** Flexion 10..90 and twist -30..30. */
  const RANGE: IAutoMovieJointConstraint = {
    flexion: { min: 10, max: 90 },
    abduction: null,
    twist: { min: -30, max: 30 },
  };

  /** A pose with the given flexion and twist. */
  function pose(flexion: number, twist: number): IAutoMovieJointPose {
    return {
      bone: "leftLowerArm",
      flexion,
      abduction: null,
      twist,
    };
  }

  /**
   * `prepareClampJointRom` clamps angles to declared intervals and an optional swing
   * cone.
   *
   * Scenarios:
   *
   * 1. A zero below the interval 10..90 moves to 10, and 200 moves to 90.
   * 2. Twist 50 moves to 30 and -50 to -30.
   * 3. Angles inside their intervals are unchanged.
   * 4. Under a 100 degree swing cap, a 90/90 corner (swing 120) is scaled to equal
   *    angles f with 2 acos(cos^2(f/2)) = 100, i.e. f = 2 acos(sqrt(cos 50)); a
   *    pose inside the cap is unchanged; a lone flexion 150, with abduction null
   *    or 0, is pulled to 100 and a null axis stays null.
   * 5. A box that excludes neutral keeps its own bound after the cap pull: flexion
   *    10..90 with abduction 90 under a 20 degree cap stays at or above 10, and
   *    the result validates, as does the mirrored max < 0 box.
   * 6. An immobile axis is forced to 0 and the lone flexion is pulled to 100.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names both interval ends, unchanged interior, cone projection, null and immobile axes, and boxes excluding neutral.
   * @evidence contracts/development/testing.md#behavioral-verification Calls the public Kinematics.prepareClampJointRom with authored bounds and joint records, comparing interval results directly and checking gated box feasibility.
   * @evidence contracts/development/testing.md#independent-expectations Clipping each scalar gives the literal bounds. At an equal-angle cone corner, the half-angle quaternion equation gives 2 acos(sqrt(cos 50 degrees)). Lone flexion lands at 100, and each neutral-excluding box retains its signed limit.
   */
  test("prepareClampJointRom clamps angles to declared intervals and an optional swing cone", (): void => {
    const clampHinge = AutoMovieEngineKinematics.prepareClampJointRom(
      "leftLowerArm",
      RANGE,
    );
    assert.deepEqual([clampHinge(pose(0, 0)).flexion, clampHinge(pose(200, 0)).flexion], [10, 90], "flexion");
    assert.deepEqual([clampHinge(pose(45, 50)).twist, clampHinge(pose(45, -50)).twist], [30, -30], "twist");
    assert.deepEqual(clampHinge(pose(45, 20)), pose(45, 20), "inside");
    const cone: IAutoMovieJointConstraint = {
      flexion: { min: -180, max: 180 },
      abduction: { min: -180, max: 180 },
      twist: null,
      swingDeg: 100,
    };
    const clampCone = AutoMovieEngineKinematics.prepareClampJointRom(
      "leftUpperArm",
      cone,
    );
    function swung(
      flexion: number | null,
      abduction: number | null,
    ): IAutoMovieJointPose {
      return {
        bone: "leftUpperArm",
        flexion,
        abduction,
        twist: null,
      };
    }
    const equal: number =
      (2 * Math.acos(Math.sqrt(Math.cos((50 * Math.PI) / 180))) * 180) / Math.PI;
    const corner: IAutoMovieJointPose = clampCone(swung(90, 90));
    assert.ok(nclose(corner.flexion!, equal, CAP) &&
        nclose(corner.abduction!, equal, CAP), "a corner scaled onto the cap");
    assert.deepEqual(clampCone(swung(30, 30)), swung(30, 30), "inside the cap");
    const resting: IAutoMovieJointPose = clampCone(swung(150, null));
    const zero: IAutoMovieJointPose = clampCone(swung(150, 0));
    assert.ok(nclose(resting.flexion!, 100, CAP) &&
        resting.abduction === null &&
        nclose(zero.flexion!, 100, CAP), "a lone axis past the cap");
    function valid(
      joint: IAutoMovieJointPose,
      constraint: IAutoMovieJointConstraint,
    ): boolean {
      const collector: AutoMovieEngineViolationCollector =
        new AutoMovieEngineViolationCollector();
      AutoMovieEngineKinematics.prepareValidateJointRom(joint.bone, constraint)(
        joint,
        "$input",
        collector,
      );
      return collector.items.length === 0;
    }
    const above: IAutoMovieJointConstraint = {
      flexion: { min: 10, max: 90 },
      abduction: { min: -90, max: 90 },
      twist: null,
      swingDeg: 20,
    };
    const below: IAutoMovieJointConstraint = {
      flexion: { min: -90, max: 90 },
      abduction: { min: -90, max: -10 },
      twist: null,
      swingDeg: 20,
    };
    const pulledAbove = AutoMovieEngineKinematics.prepareClampJointRom(
      "leftUpperArm",
      above,
    )(swung(10, 90));
    const pulledBelow = AutoMovieEngineKinematics.prepareClampJointRom(
      "leftUpperArm",
      below,
    )(swung(90, -10));
    // Orthogonal turns obey cos(cap/2) = cos(flexion/2) * cos(abduction/2).
    const otherAngle: number =
      (360 / Math.PI) * Math.acos(Math.cos(Math.PI / 18) / Math.cos(Math.PI / 36));
    assert.ok(nclose(pulledAbove.flexion!, 10, CAP) &&
        nclose(pulledAbove.abduction!, otherAngle, CAP) &&
        valid(pulledAbove, above) &&
        nclose(pulledBelow.abduction!, -10, CAP) &&
        nclose(pulledBelow.flexion!, otherAngle, CAP) &&
        valid(pulledBelow, below), "boxes that exclude neutral");
    const hinge: IAutoMovieJointPose = AutoMovieEngineKinematics.prepareClampJointRom(
      "leftUpperArm",
      {
        flexion: { min: -180, max: 180 },
        abduction: null,
        twist: null,
        swingDeg: 100,
      },
    )(swung(150, 30));
    assert.ok(nclose(hinge.abduction!, 0, CAP) && nclose(hinge.flexion!, 100, CAP), "an immobile axis");
  });
});

describe("AutoMovieEngineKinematics.prepareClampPose", (): void => {
  const REST: IAutoMovieTransform = {
    translation: { x: 0, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 0, w: 1 },
    scale: { x: 1, y: 1, z: 1 },
  };

  function bone(
    name: IAutoMovieBone["bone"],
    constraint: IAutoMovieJointConstraint | null,
  ): IAutoMovieBone {
    return { bone: name, parent: null, rest: REST, constraint };
  }

  // leftLowerArm carries an explicit override; leftHand falls back to the
  // default table; hips has no constraint anywhere (pass-through).
  const SKELETON: IAutoMovieSkeleton = {
    id: "s",
    bones: [
      bone("leftLowerArm", {
        flexion: { min: 0, max: 90 },
        abduction: null,
        twist: null,
      }),
      bone("leftHand", null),
      bone("leftUpperArm", null),
      bone("hips", null),
    ],
  };

  /** The angles of a joint, in the order flexion, abduction, twist. */
  function angles(joint: IAutoMovieJointPose): (number | null)[] {
    return [joint.flexion, joint.abduction, joint.twist];
  }

  /** A pose of the rig "current-rig" with the given root and joints. */
  function pose(
    joints: IAutoMovieJointPose[],
    root: IAutoMovieTransform | null = REST,
  ): IAutoMoviePose {
    return { skeleton: "current-rig", root, joints };
  }

  /**
   * Scenarios 6 and 7: the first duplicate wins and the prepared clamp is
   * stateless.
   */
  function duplicates(): void {
    const first: IAutoMovieJointConstraint = {
      flexion: { min: -10, max: 20 },
      abduction: null,
      twist: null,
    };
    const later: IAutoMovieJointConstraint = {
      flexion: { min: -40, max: 50 },
      abduction: null,
      twist: null,
    };
    const skeleton: IAutoMovieSkeleton = {
      id: "current-rig",
      bones: [bone("leftLowerArm", first), bone("leftLowerArm", later)],
    };
    const untouched: IAutoMovieJointPose = {
      bone: "hips",
      flexion: 999,
      abduction: 7,
      twist: null,
    };
    const input: IAutoMoviePose = pose([
      { bone: "leftLowerArm", flexion: 35, abduction: 31, twist: null },
      untouched,
      { bone: "leftLowerArm", flexion: -40, abduction: -3, twist: 10 },
      { bone: "leftLowerArm", flexion: 4, abduction: null, twist: null },
    ]);
    const prepared = AutoMovieEngineKinematics.prepareClampPose(skeleton);
    const a: IAutoMoviePose = prepared(input);
    assert.deepEqual([0, 2, 3].map((index: number): (number | null)[] =>
        angles(a.joints[index]!),
      ), [
        [20, 0, null],
        [-10, 0, 0],
        [4, null, null],
      ], "the first constraint, record by record");
    assert.ok(a !== input &&
        a.joints !== input.joints &&
        a.root === input.root &&
        a.joints[1] === untouched &&
        input.joints[0]!.flexion === 35, "references, root and input");
    input.joints[0]!.flexion = -12;
    input.joints[2]!.flexion = 35;
    const b: IAutoMoviePose = prepared({
      ...input,
      root: null,
      joints: [input.joints[2]!, untouched, input.joints[0]!],
    });
    input.joints[0]!.flexion = 35;
    input.joints[2]!.flexion = -40;
    const restored: IAutoMoviePose = prepared(input);
    assert.deepEqual([
        angles(a.joints[0]!),
        angles(b.joints[0]!),
        angles(b.joints[2]!),
        angles(restored.joints[0]!),
        angles(a.joints[0]!),
      ], [
        [20, 0, null],
        [20, 0, 0],
        [-10, 0, null],
        [20, 0, null],
        [20, 0, null],
      ], "A, then B, then A again");
    assert.ok(a.root === input.root &&
        b.root === null &&
        restored.root === input.root &&
        a.joints !== restored.joints &&
        a.joints[1] === untouched &&
        b.joints[1] === untouched, "roots and independence");
  }

  /** Scenario 8: plain bounds are read at each call. */
  function boundsRead(): void {
    const range: IAutoMovieAngleRange = { min: -10, max: 20 };
    const skeleton: IAutoMovieSkeleton = {
      id: "current-rig",
      bones: [
        bone("leftLowerArm", { flexion: range, abduction: null, twist: null }),
      ],
    };
    const input: IAutoMoviePose = pose([
      { bone: "leftLowerArm", flexion: 35, abduction: null, twist: null },
      { bone: "leftLowerArm", flexion: -40, abduction: null, twist: null },
    ]);
    function read(): (number | null)[] {
      return AutoMovieEngineKinematics.prepareClampPose(skeleton)(input).joints.map(
        (joint: IAutoMovieJointPose): number | null => joint.flexion,
      );
    }
    const before: (number | null)[] = read();
    range.min = -4;
    range.max = 7;
    assert.deepEqual([before, read()], [
        [20, -10],
        [7, -4],
      ], "bounds mutated between calls");
  }

  /** Scenario 9: malformed axes and the empty pose. */
  function axesOrder(): void {
    const valid: IAutoMovieJointAxes = {
      flexion: { x: 1, y: 0, z: 0 },
      abduction: { x: 0, y: 1, z: 0 },
      twist: { x: 0, y: 0, z: 1 },
    };
    const gated: IAutoMovieJointConstraint = {
      flexion: { min: -30, max: 30 },
      abduction: { min: -30, max: 30 },
      twist: { min: -90, max: 90 },
      swingTwist: { twist: { min: -15, max: 15 } },
    };
    function withAxes(
      name: IAutoMovieBone["bone"],
      constraint: IAutoMovieJointConstraint | null,
      axes: IAutoMovieJointAxes,
    ): IAutoMovieBone {
      return { ...bone(name, constraint), axes };
    }
    const ordered: IAutoMovieSkeleton = {
      id: "current-rig",
      bones: [
        withAxes("spine", gated, { ...valid, flexion: { x: 0, y: 0, z: 0 } }),
        withAxes("chest", gated, { ...valid, abduction: { x: 0, y: 0, z: 0 } }),
      ],
    };
    const clamp = AutoMovieEngineKinematics.prepareClampPose(ordered);
    const spine: IAutoMovieJointPose = {
      bone: "spine",
      flexion: 0,
      abduction: 0,
      twist: 50,
    };
    const chest: IAutoMovieJointPose = { ...spine, bone: "chest" };
    assert.ok(throwsError(
        (): IAutoMoviePose => clamp(pose([spine, chest])),
        "swingTwistRange axes.flexion must have non-zero length",
      ) &&
        throwsError(
          (): IAutoMoviePose => clamp(pose([chest, spine])),
          "swingTwistRange axes.abduction must have non-zero length",
        ), "malformed axes fail in input order");
    const hips: IAutoMovieJointPose = {
      bone: "hips",
      flexion: 5,
      abduction: 999,
      twist: null,
    };
    const empty: IAutoMoviePose = pose([]);
    assert.ok(AutoMovieEngineKinematics.prepareClampPose({
        id: "current-rig",
        bones: [
          withAxes("hips", null, { ...valid, flexion: { x: 0, y: 0, z: 0 } }),
        ],
      })(pose([hips])).joints[0] === hips &&
        clamp(empty).root === empty.root &&
        clamp(pose([], null)).root === null, "unconstrained, empty and null root");
  }

  /**
   * Clamp joint angles into intervals, force immobile axes to zero and preserve
   * unconstrained values. These engine interval examples do not prove skeleton
   * membership, arbitrary cone projection or clinical suitability of the default
   * table.
   *
   * Scenarios:
   *
   * 1. Per-bone override: leftLowerArm flexion 120 → 90 (above max), its `null`
   *    abduction 30 → 0 (immobile axis), its `null`-angle twist stays `null`.
   * 2. Default-table fallback: leftHand flexion -200 goes to -80 (below min), and
   *    its in-range abduction 10 is left untouched. (The shoulder's default is
   *    gated by swing and twist, where -200 of flexion is the in-range 160, so a
   *    three-angle joint shows the fallback.)
   * 3. Bone not in the skeleton resolves to the default table (rightLowerArm flexion
   *    200 → 150).
   * 4. A bone with no constraint anywhere (hips) passes through unchanged, and the
   *    root transform is preserved.
   * 5. Property: for 200 seeded poses of angles in [-200, 200) on the override,
   *    table and unconstrained bones, clamping twice equals clamping once, and
   *    the first clamp changes each pose.
   * 6. Duplicate bone declarations use the first constraint: three leftLowerArm
   *    records against [-10, 20] with abduction immobile become (20, 0, null),
   *    (-10, 0, 0) and (4, null, null) in input order; the unconstrained record
   *    and the root keep their references, the input keeps its angles and the
   *    result is a new pose with a new joint list.
   * 7. A prepared pose clamp of the fixed rig answers A, then a reordered B with a
   *    null root, then A again, each independently of the earlier answers.
   * 8. Plain bounds mutated on the same rig are read by the next call: [-10, 20]
   *    becomes [-4, 7] and 35, -40 become 7, -4.
   * 9. Malformed axes on a constrained joint fail in input order (the spine first
   *    names flexion, the chest first names abduction) and on an unconstrained
   *    joint are not admitted; an empty pose keeps its root reference and a null
   *    root stays null.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names override, default and unconstrained cases, seeded idempotence, precedence, independent reads and ordered invalid-axis failures.
   * @evidence contracts/development/testing.md#behavioral-verification Clamps typed poses through the prepared reader on synthetic skeletons. Checks angle records, preserved input identity, root values and exact failure paths.
   * @evidence contracts/development/testing.md#independent-expectations The declared and default interval limits give literal clips such as 120 to 90 and -200 to -80. The first duplicate record supplies bounds [-10,20], so ordered duplicate pose joints retain their separate clipped records. Applying the result again tests idempotence against edited input.
   */
  test("clamp joint angles into intervals, force immobile axes to zero and preserve unconstrained values", (): void => {
    duplicates();
    boundsRead();
    axesOrder();
    const pose: IAutoMoviePose = {
      skeleton: "s",
      root: REST,
      joints: [
        { bone: "leftLowerArm", flexion: 120, abduction: 30, twist: null },
        { bone: "leftHand", flexion: -200, abduction: 10, twist: null },
        { bone: "rightLowerArm", flexion: 200, abduction: null, twist: null },
        { bone: "hips", flexion: 999, abduction: null, twist: null },
      ],
    };
    const clamp = AutoMovieEngineKinematics.prepareClampPose(SKELETON);
    const out: IAutoMoviePose = clamp(pose);
    function byBone(b: string): IAutoMovieJointPose {
      return out.joints.find((j: IAutoMovieJointPose): boolean => j.bone === b)!;
    }

    // 1. override
    assert.ok(nclose(byBone("leftLowerArm").flexion!, 90, 0), "flexion clamped to override max");
    assert.ok(nclose(byBone("leftLowerArm").abduction!, 0, 0), "immobile abduction → 0");
    assert.deepEqual(byBone("leftLowerArm").twist, null, "null twist stays null");

    // 2. default-table fallback
    assert.ok(nclose(byBone("leftHand").flexion!, -80, 0), "flexion clamped to table min");
    assert.ok(nclose(byBone("leftHand").abduction!, 10, 0), "in-range abduction untouched");

    // 3. bone absent from the skeleton → default table
    assert.ok(nclose(byBone("rightLowerArm").flexion!, 150, 0), "absent bone uses table");

    // 4. unconstrained bone passes through; root preserved
    assert.ok(nclose(byBone("hips").flexion!, 999, 0), "unconstrained passes through");
    assert.ok(out.root !== null &&
        vclose(out.root.translation, REST.translation, 0) &&
        vclose(out.root.scale, REST.scale, 0) &&
        nclose(out.root.rotation.x, REST.rotation.x, 0) &&
        nclose(out.root.rotation.y, REST.rotation.y, 0) &&
        nclose(out.root.rotation.z, REST.rotation.z, 0) &&
        nclose(out.root.rotation.w, REST.rotation.w, 0), "root preserved");
    const rng: () => number = makeRng(0x7c3f0055);
    const bones: IAutoMovieJointPose["bone"][] = [
      "leftLowerArm",
      "leftHand",
      "leftUpperArm",
      "hips",
    ];
    let fixed: boolean = true;
    let changed: boolean = true;
    for (let index: number = 0; index < 200; ++index) {
      const wild: IAutoMoviePose = {
        skeleton: "s",
        root: REST,
        joints: bones.map(
          (name: IAutoMovieJointPose["bone"]): IAutoMovieJointPose => ({
            bone: name,
            flexion: uniform(rng, -200, 200),
            abduction: uniform(rng, -200, 200),
            twist: uniform(rng, -200, 200),
          }),
        ),
      };
      const once: IAutoMoviePose = clamp(wild);
      fixed &&= JSON.stringify(clamp(once)) === JSON.stringify(once);
      changed &&= JSON.stringify(once.joints) !== JSON.stringify(wild.joints);
    }
    assert.ok(fixed, "clamping is idempotent");
    assert.ok(changed, "and the first clamp acts");
  });
});

describe("AutoMovieEngineKinematics.getConstraint", (): void => {
  /** A constraint unlike any default. */
  const OVERRIDE: IAutoMovieJointConstraint = {
    flexion: { min: 0, max: 1 },
    abduction: null,
    twist: null,
  };

  /**
   * `getConstraint` answers the override when given, else the default humanoid
   * table entry, else null.
   *
   * Scenarios:
   *
   * 1. An override wins over the table.
   * 2. Without one, the table entry for the bone is answered.
   * 3. Hips give null while the default table has no entry for them.
   * 4. The table read through it pins the elbow flexion 0..150 with no abduction,
   *    the knee flexion minimum 0 with neither abduction nor twist, the
   *    shoulder's 180 degree swing cap whose maximal flexion corner stays inside
   *    it, and the hip's 120 degree cone, which pure flexion 120 reaches and the
   *    corner of maximal flexion and abduction exceeds.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names override and table identity, conditional absence and the tested hinge and cone limits.
   * @evidence contracts/development/testing.md#behavioral-verification Reads constraints through the public Kinematics resolver and checks the selected record, bilateral caps and sampled cone bounds.
   * @evidence contracts/development/testing.md#independent-expectations Literal elbow and knee bounds fix the hinge checks. One axis reaches the 180-degree or 120-degree cap at the tested flexion. Adding the hip corner's second axis produces a larger composed angle.
   */
  test("getConstraint answers the override when given, else the default humanoid table entry, else null", (): void => {
    assert.ok(AutoMovieEngineKinematics.getConstraint("leftUpperArm", OVERRIDE) === OVERRIDE, "the override");
    assert.ok(AutoMovieEngineKinematics.getConstraint("leftUpperArm", null) === AutoMovieEngineDefaultHumanoidRom.leftUpperArm, "the table entry");
    assert.ok(AutoMovieEngineDefaultHumanoidRom.hips !== undefined ||
        AutoMovieEngineKinematics.getConstraint("hips", null) === null, "no entry");
    const elbow: IAutoMovieJointConstraint = AutoMovieEngineKinematics.getConstraint(
      "leftLowerArm",
      null,
    )!;
    const knee: IAutoMovieJointConstraint = AutoMovieEngineKinematics.getConstraint(
      "leftLowerLeg",
      null,
    )!;
    assert.ok(nclose(elbow.flexion!.min, 0, 0) &&
        nclose(elbow.flexion!.max, 150, 0) &&
        elbow.abduction === null &&
        nclose(knee.flexion!.min, 0, 0) &&
        knee.abduction === null &&
        knee.twist === null, "elbow and knee");
    const shoulder: IAutoMovieJointConstraint = AutoMovieEngineKinematics.getConstraint(
      "leftUpperArm",
      null,
    )!;
    assert.ok(nclose(shoulder.swingDeg!, 180, 0) &&
        nclose(AutoMovieEngineKinematics.getConstraint("rightUpperArm", null)!.swingDeg!, 180, 0) &&
        AutoMovieEngineKinematics.swingConeAngle(shoulder.flexion!.max, shoulder.abduction!.max) <=
          shoulder.swingDeg! &&
        nclose(AutoMovieEngineKinematics.swingConeAngle(shoulder.flexion!.max, 0), 180, 1e-9), "the shoulder cone");
    const hip: IAutoMovieJointConstraint = AutoMovieEngineKinematics.getConstraint(
      "leftUpperLeg",
      null,
    )!;
    assert.ok(nclose(hip.swingDeg!, 120, 0) &&
        nclose(AutoMovieEngineKinematics.getConstraint("rightUpperLeg", null)!.swingDeg!, 120, 0) &&
        nclose(AutoMovieEngineKinematics.swingConeAngle(hip.flexion!.max, 0), hip.swingDeg!, 1e-9) &&
        AutoMovieEngineKinematics.swingConeAngle(hip.flexion!.max, hip.abduction!.max) > hip.swingDeg!, "the hip cone");
  });
});

describe("AutoMovieEngineKinematics.restRelativeConstraint", (): void => {
  const CLINICAL: IAutoMovieJointConstraint = {
    flexion: { min: -60, max: 180 },
    abduction: { min: -30, max: 180 },
    twist: null,
  };

  /**
   * Reconcile declared degree intervals into rest-relative coordinates using
   * clinical = sign * pose + neutral, while retaining the existing rest-deviation
   * cone policy.
   *
   * Scenarios:
   *
   * 1. Left-arm frame (sign +1, neutral 90): clinical abduction [-30,180] becomes
   *    rest-relative [-120,90].
   * 2. Right-arm frame (sign -1, neutral 90): the same range mirrors and re-sorts to
   *    [-90,120].
   * 3. An axis with no frame entry is untouched (flexion stays [-60,180]); a null
   *    clinical axis stays null (twist).
   * 4. `AutoMovieEngineHumanoidRestFrame` mirrors the two shoulders' abduction.
   * 5. The existing rest-relative swingDeg policy carries through unchanged:
   *    numeric, null and absent values retain their meaning. This does not
   *    establish clinical swing-metric invariance under arbitrary neutral
   *    shifts.
   * 6. A 100 degree cap on wide axes, with the frame abduction +30, keeps the 100
   *    and shifts abduction -180..180 to [-210, 150].
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names shifted and mirrored bounds, missing frame and axis behavior, and numeric, null and absent cone caps.
   * @evidence contracts/development/testing.md#behavioral-verification Applies the public rest-frame conversion to authored shoulder constraints and observes both built-in shoulder frame records and returned intervals.
   * @evidence contracts/development/testing.md#independent-expectations Subtracting neutral 90 from [-30,180] yields [-120,90]. Applying sign -1 and sorting gives [-90,120]. A neutral 30 maps [-180,180] to [-210,150], while the separate 100-degree cap retains its value.
   */
  test("reconcile declared degree intervals into rest-relative coordinates using clinical = sign * pose + neutral, while retaining the existing rest-deviation cone policy", (): void => {
    // 1. sign +1
    const left: IAutoMovieJointConstraint = AutoMovieEngineKinematics.restRelativeConstraint(
      CLINICAL,
      {
        abduction: { sign: 1, neutral: 90 },
      },
    );
    assert.ok(left.abduction !== null &&
        nclose(left.abduction.min, -120, 0) &&
        nclose(left.abduction.max, 90, 0), "left abduction shifted");

    // 2. sign −1 mirrors + re-sorts
    const right: IAutoMovieJointConstraint = AutoMovieEngineKinematics.restRelativeConstraint(
      CLINICAL,
      {
        abduction: { sign: -1, neutral: 90 },
      },
    );
    assert.ok(right.abduction !== null &&
        nclose(right.abduction.min, -90, 0) &&
        nclose(right.abduction.max, 120, 0), "right abduction mirrored");

    // 3. no-frame axis untouched; null axis stays null
    assert.ok(left.flexion !== null &&
        nclose(left.flexion.min, -60, 0) &&
        nclose(left.flexion.max, 180, 0), "unframed flexion untouched");
    assert.deepEqual(left.twist, null, "null axis stays null");

    // 3b. the CLINICAL fixture carries no cone → the reconciled constraint has none
    assert.deepEqual(left.swingDeg, undefined, "absent swingDeg stays absent");

    // 4. the humanoid table mirrors the shoulders
    assert.ok(AutoMovieEngineHumanoidRestFrame.leftUpperArm?.abduction?.sign === 1 &&
        nclose(AutoMovieEngineHumanoidRestFrame.leftUpperArm.abduction.neutral, 90, 0), "left shoulder frame");
    assert.ok(AutoMovieEngineHumanoidRestFrame.rightUpperArm?.abduction?.sign === -1 &&
        nclose(AutoMovieEngineHumanoidRestFrame.rightUpperArm.abduction.neutral, 90, 0), "right shoulder mirrored");

    // 5. Preserve the existing rest-relative cap policy without asserting clinical metric invariance.
    const coned: IAutoMovieJointConstraint = AutoMovieEngineKinematics.restRelativeConstraint(
      { ...CLINICAL, swingDeg: 180 },
      { abduction: { sign: 1, neutral: 90 } },
    );
    assert.ok(nclose(coned.swingDeg!, 180, 0), "cone half-angle preserved");
    assert.ok(coned.abduction !== null &&
        nclose(coned.abduction.min, -120, 0) &&
        nclose(coned.abduction.max, 90, 0), "abduction still shifts under the cone");
    const nullCone: IAutoMovieJointConstraint = AutoMovieEngineKinematics.restRelativeConstraint(
      { ...CLINICAL, swingDeg: null },
      { abduction: { sign: 1, neutral: 90 } },
    );
    assert.deepEqual(nullCone.swingDeg, null, "null cone stays null");
    const shifted: IAutoMovieJointConstraint = AutoMovieEngineKinematics.restRelativeConstraint(
      {
        flexion: { min: -180, max: 180 },
        abduction: { min: -180, max: 180 },
        twist: null,
        swingDeg: 100,
      },
      { abduction: { sign: 1, neutral: 30 } },
    );
    assert.ok(nclose(shifted.swingDeg!, 100, 0) &&
        nclose(shifted.abduction!.min, -210, 0) &&
        nclose(shifted.abduction!.max, 150, 0), "a wide shoulder under a 30 degree frame");
  });
});

describe("AutoMovieEngineKinematics.prepareValidateJointRom", (): void => {
  /** The swing metric is a trigonometric closed form, to rounding. */
  const SWING: number = 1e-9;

  /** Overshoots are differences of whole degrees. */
  const EXACT: number = 0;

  /** Flexion 0..150, twist -30..30 and an immobile abduction. */
  const ELBOW: IAutoMovieJointConstraint = {
    flexion: { min: 0, max: 150 },
    abduction: null,
    twist: { min: -30, max: 30 },
  };

  /** A joint pose with null for each omitted axis. */
  function pose(
    axes: Partial<Pick<IAutoMovieJointPose, "flexion" | "abduction" | "twist">>,
  ): IAutoMovieJointPose {
    return {
      bone: "leftLowerArm",
      flexion: axes.flexion ?? null,
      abduction: axes.abduction ?? null,
      twist: axes.twist ?? null,
    };
  }

  /** Prepare the violation reader for one bone and constraint. */
  function prepareFaults(
    bone: IAutoMovieJointPose["bone"],
    constraint: IAutoMovieJointConstraint,
  ): (joint: IAutoMovieJointPose) => IAutoMovieConstraintViolation[] {
    const validate = AutoMovieEngineKinematics.prepareValidateJointRom(
      bone,
      constraint,
    );
    return (joint: IAutoMovieJointPose): IAutoMovieConstraintViolation[] => {
      const collector: AutoMovieEngineViolationCollector =
        new AutoMovieEngineViolationCollector();
      validate(joint, "$input", collector);
      return collector.items;
    };
  }

  /**
   * `prepareValidateJointRom` files a violation for each axis outside its interval, with
   * the degrees past the nearest bound as the overshoot.
   *
   * Scenarios:
   *
   * 1. Flexion 90 inside 0..150, and null axes, file nothing.
   * 2. Flexion 175 files one fault at `$input.flexion`, overshoot 175 - 150 = 25.
   * 3. Flexion -10 files one fault, overshoot 0 - (-10) = 10.
   * 4. An immobile axis (null interval) at 20 files one fault, overshoot 20; at 0 it
   *    files nothing.
   * 5. A zero outside the interval 10..90 is a fault.
   * 6. Flexion 999 and twist 999 file exactly the flexion and twist paths.
   * 7. A 100 degree swing cap on wide axes: a 90/90 corner has swing 120 and files
   *    one `swing` fault, overshoot 20; 30/30, a lone abduction 50 and a lone
   *    flexion 50 file nothing; a lone flexion 150 files one fault whether the
   *    other axis is null or an explicit 0.
   * 8. The default shoulder read without its swing-twist gate at flexion 999 and
   *    twist 999 files exactly the flexion, swing and twist paths; with the
   *    table's gate, a hanging arm turned 170 degrees (past the 135 allowed from
   *    rest) files exactly a twist fault.
   * 9. The gated shoulder accepts the same sub-microdegree edge as clamping. A turn
   *    beyond that numerical boundary still files a twist fault.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names admitted flexion, high and low excess, immobility, excluded zero, multiple faults and both cone policies.
   * @evidence contracts/development/testing.md#behavioral-verification Calls Kinematics.prepareValidateJointRom on authored elbow and shoulder poses and compares produced paths, collection length and numeric overshoot.
   * @evidence contracts/development/testing.md#independent-expectations Subtracting the interval limits gives flexion excesses 25 and 10, and a 20-degree move on an immobile axis has excess 20. Orthogonal 90-degree rotations compose to 120, exceeding the cap by 20. The 170-degree gated shoulder twist exceeds its rest allowance.
   */
  test("prepareValidateJointRom files a violation for each axis outside its interval, with the degrees past the nearest bound as the overshoot", (): void => {
    const elbowFaults = prepareFaults("leftLowerArm", ELBOW);
    assert.deepEqual([elbowFaults(pose({ flexion: 90 })), elbowFaults(pose({}))].map(
        (items: IAutoMovieConstraintViolation[]): number => items.length,
      ), [0, 0], "inside the interval");
    const over: IAutoMovieConstraintViolation[] = elbowFaults(
      pose({ flexion: 175 }),
    );
    assert.ok(over.length === 1 &&
        over[0]!.path === "$input.flexion" &&
        nclose(over[0]!.overshoot!, 25, EXACT), "past the maximum");
    const under: IAutoMovieConstraintViolation[] = elbowFaults(
      pose({ flexion: -10 }),
    );
    assert.ok(under.length === 1 && nclose(under[0]!.overshoot!, 10, EXACT), "below the minimum");
    const immobile: IAutoMovieConstraintViolation[] = elbowFaults(
      pose({ abduction: 20 }),
    );
    assert.ok(immobile.length === 1 &&
        immobile[0]!.path === "$input.abduction" &&
        nclose(immobile[0]!.overshoot!, 20, EXACT) &&
        elbowFaults(pose({ abduction: 0 })).length === 0, "an immobile axis");
    const excluded: IAutoMovieConstraintViolation[] = prepareFaults("leftLowerArm", {
      ...ELBOW,
      flexion: { min: 10, max: 90 },
    })(pose({ flexion: 0 }));
    assert.ok(excluded.length === 1 &&
        excluded[0]!.kind === "rom" &&
        excluded[0]!.path === "$input.flexion", "a zero outside the interval");
    assert.deepEqual(elbowFaults(pose({ flexion: 999, twist: 999 }))
        .map((item: IAutoMovieConstraintViolation): string => item.path)
        .sort(AutoMovieEngineText.compareCodeUnits), ["$input.flexion", "$input.twist"], "two bad axes");
    const cone: IAutoMovieJointConstraint = {
      flexion: { min: -180, max: 180 },
      abduction: { min: -180, max: 180 },
      twist: null,
      swingDeg: 100,
    };
    const coneFaults = prepareFaults("leftLowerArm", cone);
    const corner: IAutoMovieConstraintViolation[] = coneFaults(
      pose({ flexion: 90, abduction: 90 }),
    );
    assert.ok(corner.length === 1 &&
        corner[0]!.path === "$input.swing" &&
        nclose(corner[0]!.overshoot!, 20, SWING), "a corner past the cap");
    assert.deepEqual([
        coneFaults(pose({ flexion: 30, abduction: 30 })),
        coneFaults(pose({ abduction: 50 })),
        coneFaults(pose({ flexion: 50 })),
      ].map((items: IAutoMovieConstraintViolation[]): number => items.length), [0, 0, 0], "inside the cap");
    const resting: IAutoMovieConstraintViolation[] = coneFaults(
      pose({ flexion: 150 }),
    );
    const zero: IAutoMovieConstraintViolation[] = coneFaults(
      pose({ flexion: 150, abduction: 0 }),
    );
    assert.ok(resting.length === 1 &&
        zero.length === 1 &&
        resting[0]!.path === zero[0]!.path &&
        nclose(resting[0]!.overshoot!, zero[0]!.overshoot!, EXACT), "a resting axis reads as zero");
    const shoulder: IAutoMovieJointConstraint =
      AutoMovieEngineKinematics.getConstraint("leftUpperArm", null)!;
    const shoulderFaults = prepareFaults("leftUpperArm", shoulder);
    const boxFaults = prepareFaults("leftUpperArm", {
      ...shoulder,
      swingTwist: null,
    });
    function upper(
      axes: Partial<Pick<IAutoMovieJointPose, "flexion" | "abduction" | "twist">>,
    ): IAutoMovieJointPose {
      return { ...pose(axes), bone: "leftUpperArm" };
    }
    assert.deepEqual(boxFaults(upper({ flexion: 999, twist: 999 }))
        .map((item: IAutoMovieConstraintViolation): string => item.path)
        .sort(AutoMovieEngineText.compareCodeUnits), ["$input.flexion", "$input.swing", "$input.twist"], "each bad axis and the swing file their own");
    assert.deepEqual(shoulderFaults(upper({ flexion: 0, abduction: 0, twist: 170 })).map(
        (item: IAutoMovieConstraintViolation): string => item.path,
      ), ["$input.twist"], "a hanging arm turned 170 degrees");
    assert.deepEqual(shoulderFaults(upper({ flexion: 0, abduction: 0, twist: 135 + 5e-7 })), [], "the clamp's rounding boundary is also admitted by validation");
    assert.deepEqual(shoulderFaults(upper({ flexion: 0, abduction: 0, twist: 135 + 5e-6 })).map(
        (item: IAutoMovieConstraintViolation): string => item.path,
      ), ["$input.twist"], "a turn beyond the rounding boundary is refused");
  });
});

describe("AutoMovieEngineKinematics.bodyRegionBones", (): void => {
  function disjoint(
    a: readonly AutoMovieHumanoidBone[],
    b: readonly AutoMovieHumanoidBone[],
  ): boolean {
    const set: Set<AutoMovieHumanoidBone> = new Set(a);
    return b.every((x: AutoMovieHumanoidBone): boolean => !set.has(x));
  }

  /**
   * Observe literal region sizes, selected semantic membership, disjointness and
   * fullBody concatenation. The runtime unit does not enumerate the complete
   * AutoMovieHumanoidBone union independently, so extending that vocabulary
   * without updating the partition is outside these assertions.
   *
   * Current bodyRegionBones declares its three lists with satisfies readonly
   * AutoMovieHumanoidBone[], which admits each named element but does not prove
   * vocabulary exhaustiveness. No AutoMovieEngineRigIsPartitioned declaration
   * exists in that source owner, so this comment does not claim a compiler
   * completeness guard that the current implementation lacks.
   *
   * Scenarios:
   *
   * 1. Each region owns the expected bones (lower = hips+legs, upper = torso+arms+
   *    fingers, head = neck/head/eyes/jaw, face = none).
   * 2. The three bony regions are pairwise disjoint.
   * 3. `fullBody` is exactly their concatenation, element for element. Nothing here
   *    asserts independent vocabulary completeness; the unique population is
   *    additionally fixed at 55.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls bodyRegionBones for all five regions and inspects literal lengths, selected membership, pairwise disjointness, concatenation order and the unique fullBody size. This observes the product's mask vocabulary, not only test fixture arrangement.
   * @evidence contracts/development/testing.md#independent-expectations Literal counts 9/41/5/0/55 and named hips/foot/spine/hand/finger/neck/jaw expectations independently constrain the returned lists. Concatenation agreement alone can share an omitted vocabulary member, so no complete union enumeration or current compiler exhaustiveness check is claimed.
   * @evidence contracts/development/common.md#meaningful-documentation Lists the 3 numbered scenarios it runs, each sentence naming the input and the behavior it pins (first: Each region owns the expected bones (lower = hips+legs, upper = torso+arms+).
   */
  test("observe literal region sizes, selected semantic membership, disjointness and fullBody concatenation", (): void => {
    const lower: readonly AutoMovieHumanoidBone[] =
      AutoMovieEngineKinematics.bodyRegionBones("lowerBody");
    const upper: readonly AutoMovieHumanoidBone[] =
      AutoMovieEngineKinematics.bodyRegionBones("upperBody");
    const head: readonly AutoMovieHumanoidBone[] =
      AutoMovieEngineKinematics.bodyRegionBones("head");
    const face: readonly AutoMovieHumanoidBone[] =
      AutoMovieEngineKinematics.bodyRegionBones("face");
    const full: readonly AutoMovieHumanoidBone[] =
      AutoMovieEngineKinematics.bodyRegionBones("fullBody");

    // 1. membership
    assert.deepEqual(lower.length, 9, "lowerBody owns 9 bones");
    assert.deepEqual(namedFacts([
        ["lowerIncludesHips", (): boolean => lower.includes("hips")],
        ["lowerIncludesLeftFoot", (): boolean => lower.includes("leftFoot")],
      ]), { lowerIncludesHips: true, lowerIncludesLeftFoot: true }, "lowerBody has hips + a foot");
    assert.deepEqual(upper.length, 41, "upperBody owns 41 bones");
    assert.deepEqual(namedFacts([
        ["upperIncludesSpine", (): boolean => upper.includes("spine")],
        ["upperIncludesLeftHand", (): boolean => upper.includes("leftHand")],
        [
          "upperIncludesRightLittleDistal",
          (): boolean => upper.includes("rightLittleDistal"),
        ],
      ]), {
        upperIncludesSpine: true,
        upperIncludesLeftHand: true,
        upperIncludesRightLittleDistal: true,
      }, "upperBody has spine, a hand, a finger");
    assert.deepEqual(head.length, 5, "head owns 5 bones");
    assert.deepEqual(namedFacts([
        ["headIncludesNeck", (): boolean => head.includes("neck")],
        ["headIncludesJaw", (): boolean => head.includes("jaw")],
      ]), { headIncludesNeck: true, headIncludesJaw: true }, "head has neck + jaw");
    assert.deepEqual(face.length, 0, "face owns no bones");

    // 2. pairwise disjoint
    assert.ok(disjoint(lower, upper), "lower ∩ upper = ∅");
    assert.ok(disjoint(lower, head), "lower ∩ head = ∅");
    assert.ok(disjoint(upper, head), "upper ∩ head = ∅");

    // 3. fullBody preserves the current three-list order and unique population.
    assert.deepEqual([...full], [...lower, ...upper, ...head], "fullBody is the three regions concatenated");
    assert.deepEqual(new Set(full).size, 55, "fullBody has no duplicates");
  });
});
