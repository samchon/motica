import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieFootfallPattern,
  IAutoMoviePhysicalJoint,
  IAutoMoviePhysicalJointAxis,
  IAutoMoviePhysicalProfile,
  IAutoMoviePhysicalRecoveryState,
  IAutoMoviePhysicalSegment,
  IAutoMoviePhysicalSimulationInput,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieEnginePhysicalRecoverySupportGoals,
  AutoMovieEnginePhysicalStanceBalance,
  AutoMovieEnginePhysicalSwingReference,
  AutoMovieEnginePhysics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "../index";
import { PhysicalTolerance } from "../internal/test/engine/PhysicalTolerance";

describe("AutoMovieEnginePhysicalRecoverySupportGoals.prepareCompute", (): void => {
  /**
   * A lifted swing's joint references are one path, continuous at lift-off:
   *
   * 1. Seeding: on a thigh and shin hanging from a pelvis, the references at share
   *    zero hold every joint at its actual angle whatever the pelvis's reference,
   *    at share one at the fitted angle, and halfway at the angle between; each
   *    child's joint centre stays on its parent's.
   * 2. One path: the swing's endpoint goal for the joints' fit takes the drive's
   *    clearance and the foot's hang (`IAutoMovieAdvancePhysicalBalance.IResult`
   *    `.swing`) at lift-off, mid-swing and touchdown, the clearance sampled by
   *    `samplePhysicalRecoveryGoal` plus the hang; without them, the policy's
   *    clearance and no hang.
   * 3. Rates: at lift-off a joint's reference rate is its actual rate, halfway
   *    through `FADE` the mean of that and the path's, and from `FADE` on the
   *    path's, so the swing starts from the leg's present velocity (Khadiv et al.
   *    2017, Section III-B; design-4017-edge, S1).
   * 4. Hang: a foot lifted 0.1 m and pitched 20 degrees hangs nothing at its planned
   *    level attitude, so the swing's goal is unchanged by the pitch; read at its
   *    own pitched attitude its toe would hang more than 1 cm and raise its own
   *    goal (Pratt et al., M2V2, Section VII-D1).
   * 5. Pose: a bent two-link leg reaches 10 cm ahead and 8 cm up through ten
   *    fits seeded from the previous pose. Its endpoint stays within 1 mm, its
   *    knee agrees with the geometric angle, and its joint angles drift by at
   *    most 1 degree. The foot follows the plan within 0.01 rad on its free
   *    ankle axes and the hip carries its yaw (Kajita et al., Introduction to
   *    Humanoid Robotics, Section 2.5; TSID `ex_4_walking`).
   *
   * @evidence contracts/development/common.md#meaningful-documentation Describes lift-off pose and velocity continuity, shared endpoint clearance and foot hang, and a stable repeated leg fit.
   * @evidence contracts/development/testing.md#behavioral-verification Samples two-link references from lift-off through fade, checks a pitched foot's planned versus observed hang, and repeats the fit on an in-memory two-link leg.
   * @evidence contracts/development/testing.md#independent-expectations Declared share zero and one fix the endpoint joint references. The halfway velocity is their mean, and a level planned foot avoids the independently measured pitched-toe lift.
   */
  test("a lifted swing's joint references are one path, continuous at lift-off", (): void => {
    const failures: string[] = [];
    function near(name: string, actual: number, expected: number): void {
      if (!(Math.abs(actual - expected) <= PhysicalTolerance.ACCUMULATED))
        failures.push(`${name}: ${actual} against ${expected}`);
    }
    const identity: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };
    function about(degrees: number): IAutoMovieQuaternion {
      return AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(
        degrees,
      );
    }

    // 1. A thigh hinged 0.1 m beside the pelvis and a shin 0.4 m below it.
    const joints: IAutoMoviePhysicalJoint[] = [
      {
        id: "hip",
        parent: "pelvis",
        child: "thigh",
        parentFrame: { position: { x: 0.1, y: 0, z: 0 }, rotation: identity },
        childFrame: { position: { x: 0, y: 0.2, z: 0 }, rotation: identity },
        axes: [],
      },
      {
        id: "knee",
        parent: "thigh",
        child: "shin",
        parentFrame: { position: { x: 0, y: -0.2, z: 0 }, rotation: identity },
        childFrame: { position: { x: 0, y: 0.2, z: 0 }, rotation: identity },
        axes: [],
      },
    ];
    function chain(
      pelvis: IAutoMovieQuaternion,
      hip: number,
      knee: number,
    ): Record<string, IAutoMovieRigidTransform> {
      const thigh: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
        pelvis,
        about(hip),
      );
      const shin: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
        thigh,
        about(knee),
      );
      return {
        pelvis: { position: { x: 0, y: 1, z: 0 }, rotation: pelvis },
        thigh: { position: { x: 0, y: 0, z: 0 }, rotation: thigh },
        shin: { position: { x: 0, y: 0, z: 0 }, rotation: shin },
      };
    }
    const actual: Record<string, IAutoMovieRigidTransform> = chain(
      identity,
      20,
      40,
    );
    const fit: Record<string, IAutoMovieRigidTransform> = chain(identity, 5, 10);
    const base: IAutoMovieRigidTransform = {
      position: { x: 0.02, y: 0.98, z: 0.01 },
      rotation: AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(
        10,
      ),
    };
    const angle = (
      parent: IAutoMovieQuaternion,
      child: IAutoMovieQuaternion,
    ): number => {
      const turn: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
        AutoMovieEngineQuaternion.inverse(parent),
        child,
      );
      const sign: number = turn.w < 0 ? -1 : 1;
      return (2 * Math.atan2(sign * turn.x, sign * turn.w) * 180) / Math.PI;
    };
    const readChain =
      AutoMovieEnginePhysicalSwingReference.prepareCompute(joints);
    for (const [share, hip, knee] of [
      [0, 20, 40],
      [0.5, 12.5, 25],
      [1, 5, 10],
    ] as const) {
      const placed = readChain({ base, actual, fit, share });
      const out = Object.fromEntries(
        joints.map((joint, i) => [joint.child, placed[i]!]),
      );
      near(`hip at ${share}`, angle(base.rotation, out.thigh!.rotation), hip);
      near(
        `knee at ${share}`,
        angle(out.thigh!.rotation, out.shin!.rotation),
        knee,
      );
      // Each child's joint centre on its parent's.
      for (const joint of joints) {
        const parent: IAutoMovieRigidTransform = out[joint.parent] ?? base;
        const child: IAutoMovieRigidTransform = out[joint.child]!;
        const gap: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
          AutoMovieEngineVector3.add(
            parent.position,
            AutoMovieEngineQuaternion.rotateVector(
              parent.rotation,
              joint.parentFrame.position,
            ),
          ),
          AutoMovieEngineVector3.add(
            child.position,
            AutoMovieEngineQuaternion.rotateVector(
              child.rotation,
              joint.childFrame.position,
            ),
          ),
        );
        near(
          `${joint.child} centre at ${share}`,
          AutoMovieEngineVector3.length(gap),
          0,
        );
      }
    }

    // 2. A swing over 0.3 m in 0.4 s, from a foot planted 0.05 m up.
    const step = { yaw: 0, pitch: 0, clearance: 0 };
    const swing: NonNullable<IAutoMoviePhysicalRecoveryState["swing"]> = {
      bone: "foot",
      kind: "swing",
      start: 0,
      end: 0.4,
      from: { ...step, point: [0, 0] },
      to: { ...step, point: [0, 0.3] },
    };
    const pattern: Pick<IAutoMovieFootfallPattern, "limbs"> = {
      limbs: [
        {
          bone: "foot",
          chain: ["foot"],
          localPoint: { x: 0, y: 0, z: 0 },
          phase: 0,
          duty: 0.5,
          offset: { forward: 0, left: 0 },
          stride: [{ speed: 0, length: 0 }],
        },
      ],
    };
    const body: {
      balance: {
        pattern: Pick<IAutoMovieFootfallPattern, "limbs">;
        height: number;
      };
    } = { balance: { pattern, height: 0.1 } };
    const target: Pick<IAutoMoviePhysicalSimulationInput.ITarget, "segments"> = {
      segments: {
        foot: { position: { x: 0, y: 0.05, z: 0 }, rotation: identity },
      },
    };
    const state: IAutoMoviePhysicalRecoveryState = {
      last: "supported",
      swing,
      seating: {},
      offsets: {},
      steps: [],
    };
    const path: { height: number; hang: number } = { height: 0.06, hang: 0.02 };
    for (const seconds of [0, 0.2, 0.4]) {
      const goal: IAutoMovieVector3 =
        AutoMovieEnginePhysicalRecoverySupportGoals.prepareCompute(
          body,
          body.balance!.pattern,
        )(target, state, seconds, path).foot!;
      const sampled: IAutoMovieVector3 =
        AutoMovieEnginePhysics.prepareSamplePhysicalRecoveryGoal({
          swing,
          height: path.height,
        })({
          point: { x: 0, y: 0.05, z: 0 },
          velocity: { x: 0, y: 0, z: 0 },
          time: seconds,
        }).point;
      near(`goal height at ${seconds}`, goal.y, sampled.y + path.hang);
      near(`goal ahead at ${seconds}`, goal.z, sampled.z);
    }
    const middle: IAutoMovieVector3 =
      AutoMovieEnginePhysicalRecoverySupportGoals.prepareCompute(
        body,
        body.balance!.pattern,
      )(target, state, 0.2, path).foot!;
    near("mid-swing height", middle.y, 0.05 + 0.06 + 0.02);
    const policy: IAutoMovieVector3 =
      AutoMovieEnginePhysicalRecoverySupportGoals.prepareCompute(
        body,
        body.balance!.pattern,
      )(target, state, 0.2).foot!;
    near("policy's mid-swing height", policy.y, 0.05 + 0.1);

    // 3. The reference rate from the joint's actual rate to the path's.
    const moving: IAutoMovieVector3 = { x: 2, y: -1, z: 0.5 };
    const planned: IAutoMovieVector3 = { x: 0, y: 0.4, z: 0 };
    for (const [elapsed, share] of [
      [0, 0],
      [AutoMovieEnginePhysicalStanceBalance.FADE / 2, 0.5],
      [AutoMovieEnginePhysicalStanceBalance.FADE, 1],
      [2 * AutoMovieEnginePhysicalStanceBalance.FADE, 1],
    ] as const) {
      const rate: IAutoMovieVector3 = AutoMovieEnginePhysicalSwingReference.rate({
        actual: moving,
        path: planned,
        time: elapsed,
      });
      for (const axis of ["x", "y", "z"] as const)
        near(
          `rate ${axis} at ${elapsed}`,
          rate[axis],
          moving[axis] + (planned[axis] - moving[axis]) * share,
        );
    }

    // 4. The hang at the planned attitude: a 0.2 by 0.1 by 0.08 m foot box
    // planted level with its endpoint 0.04 m above its centre.
    const box: Pick<IAutoMoviePhysicalProfile, "segments" | "joints"> = {
      segments: [
        {
          bone: "foot",
          mass: 1,
          centerOfMass: { x: 0, y: 0, z: 0 },
          inertia: { x: 1, y: 1, z: 1 },
          inertiaRotation: identity,
          neutral: { position: { x: 0, y: 0.04, z: 0 }, rotation: identity },
          shapes: [
            {
              id: "foot",
              material: "sole",
              kind: "box",
              halfExtents: { x: 0.05, y: 0.04, z: 0.1 },
              transform: { position: { x: 0, y: 0, z: 0 }, rotation: identity },
            },
          ],
        },
      ],
      joints: [],
    };
    const plantedFoot: IAutoMovieRigidTransform = {
      position: { x: 0, y: 0.04, z: 0 },
      rotation: identity,
    };
    const rest: IAutoMovieVector3 = { x: 0, y: 0.08, z: 0 };
    // The actual foot 0.1 m up and pitched 20 degrees about its endpoint.
    const lifted: IAutoMovieVector3 = { x: 0, y: 0.18, z: 0.05 };
    const pitch: IAutoMovieQuaternion = about(20);
    const pitched: IAutoMovieRigidTransform = {
      position: AutoMovieEngineVector3.add(
        lifted,
        AutoMovieEngineQuaternion.rotateVector(pitch, { x: 0, y: -0.04, z: 0 }),
      ),
      rotation: pitch,
    };
    function hangAt(
      planned: (place: number) => IAutoMovieRigidTransform | undefined,
    ): number {
      return AutoMovieEnginePhysicalSwingReference.prepareHang({
        profile: box,
        carriers: ["foot"],
      })({
        planned,
        endpoint: lifted,
        planted: (): IAutoMovieRigidTransform => plantedFoot,
        rest,
      });
    }
    // Planned level and carried with the endpoint: the pitch leaves it unchanged.
    const level: number = hangAt(
      (): IAutoMovieRigidTransform => ({
        position: AutoMovieEngineVector3.add(
          plantedFoot.position,
          AutoMovieEngineVector3.subtract(lifted, rest),
        ),
        rotation: identity,
      }),
    );
    near("level planned hang", level, 0);
    // Read at the pitched foot itself, its toe would raise its own goal.
    if (!(hangAt((): IAutoMovieRigidTransform => pitched) > 0.01))
      failures.push("a pitched foot's own attitude hangs nothing");

    // 5. Opposed rest inclinations put the foot directly below the hip.
    const length: number = 0.4;
    const lean: number = Math.PI / 9;
    const drop: number = length * Math.cos(lean);
    const footHeight: number = 0.05;
    const hipY: number = 2 * drop + footHeight;
    const hipX: number = -0.09;
    const toePitch: number = 12;
    const zero: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
    const authored: Record<string, IAutoMovieRigidTransform> = {
      pelvis: { position: { x: 0, y: hipY, z: 0 }, rotation: identity },
      thigh: { position: { x: hipX, y: hipY, z: 0 }, rotation: about(-20) },
      shin: {
        position: { x: hipX, y: hipY - drop, z: length * Math.sin(lean) },
        rotation: about(20),
      },
      foot: { position: { x: hipX, y: footHeight, z: 0 }, rotation: identity },
      toes: {
        position: { x: hipX, y: footHeight - 0.025, z: 0.12 },
        rotation: about(toePitch),
      },
    };
    function axis(
      name: IAutoMoviePhysicalJointAxis["axis"],
      minimum: number,
      maximum: number,
    ): IAutoMoviePhysicalJointAxis {
      return {
        axis: name,
        minimum,
        maximum,
        stiffness: 0,
        damping: 0,
        maximumTorque: 1,
        channel: name,
      };
    }
    function joint(
      parent: string,
      child: string,
      position: IAutoMovieVector3,
      axes: IAutoMoviePhysicalJointAxis[],
    ): IAutoMoviePhysicalJoint {
      return {
        id: child,
        parent,
        child,
        parentFrame: { position, rotation: identity },
        childFrame: { position: zero, rotation: identity },
        order: ["y", "z", "x"],
        axes,
      };
    }
    const hip: IAutoMoviePhysicalJoint = joint(
      "pelvis",
      "thigh",
      { x: hipX, y: 0, z: 0 },
      [axis("x", -1.6, 0.7), axis("y", -0.8, 0.8), axis("z", -0.7, 0.7)],
    );
    const down: IAutoMovieVector3 = { x: 0, y: -length, z: 0 };
    const knee: IAutoMoviePhysicalJoint = joint("thigh", "shin", down, [
      axis("x", 0, 2.2),
    ]);
    const ankle: IAutoMoviePhysicalJoint = joint("shin", "foot", down, [
      axis("x", -1.1, 1.1),
      axis("z", -0.5, 0.5),
    ]);
    const toes: IAutoMoviePhysicalJoint = joint(
      "foot",
      "toes",
      { x: 0, y: -0.025, z: 0.12 },
      [axis("x", -0.6, 0.6)],
    );
    // The fit needs joint frames. Equal spheres close the profile without
    // introducing an anatomical mesh or another solved pose.
    const radius: number = 0.025;
    const inertia: number = (2 * radius * radius) / 5;
    const segments: IAutoMoviePhysicalSegment[] = Object.entries(authored).map(
      ([bone, neutral]): IAutoMoviePhysicalSegment => ({
        bone,
        mass: 1,
        centerOfMass: zero,
        inertia: { x: inertia, y: inertia, z: inertia },
        inertiaRotation: identity,
        neutral,
        shapes: [
          {
            id: bone,
            material: "sole",
            kind: "sphere",
            radius,
            transform: { position: zero, rotation: identity },
          },
        ],
      }),
    );
    const chainJoints: IAutoMoviePhysicalJoint[] = [hip, knee, ankle];
    const profile: IAutoMoviePhysicalProfile = {
      id: "two-link-swing",
      provenance: "Equal 0.4 m links and uniform 1 kg spheres at their joint origins.",
      mass: segments.length,
      centerOfMass: {
        x: (4 * hipX) / segments.length,
        y: (3 * hipY - drop + 2 * footHeight - 0.025) / segments.length,
        z: (length * Math.sin(lean) + 0.12) / segments.length,
      },
      joints: [...chainJoints, toes],
      segments,
      materials: [
        { id: "sole", friction: 0.7, restitution: 0, compliance: 0, damping: 0 },
      ],
    };
    const sole: IAutoMovieVector3 = { x: 0, y: -footHeight, z: 0 };
    const swingGoal: IAutoMovieVector3 = { x: hipX, y: 0.08, z: 0.1 };
    const plannedFoot: IAutoMovieQuaternion =
      AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(6);
    const reach: number = Math.hypot(2 * drop - 0.08, 0.1);
    const expectedKnee: number =
      (2 * Math.acos(reach / (2 * length)) * 180) / Math.PI;
    const fitPose: ReturnType<
      typeof AutoMovieEnginePhysicalSwingReference.preparePose
    > = AutoMovieEnginePhysicalSwingReference.preparePose({
      profile,
      chain: ["thigh", "shin", "foot"],
      localPoint: sole,
      iterations: 24,
      tolerance: 0.001,
    });
    function relativeAngle(
      poses: Readonly<Record<string, IAutoMovieRigidTransform>>,
      link: IAutoMoviePhysicalJoint,
    ): number {
      const turn: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
        AutoMovieEngineQuaternion.inverse(poses[link.parent]!.rotation),
        poses[link.child]!.rotation,
      );
      return (2 * Math.acos(Math.min(1, Math.abs(turn.w))) * 180) / Math.PI;
    }
    let seed: Record<string, IAutoMovieRigidTransform> = authored;
    let first: number[] | undefined;
    for (let frame: number = 0; frame < 10; frame++) {
      const swing = fitPose({
        base: authored.pelvis!,
        seed,
        authored,
        goal: swingGoal,
        rotation: plannedFoot,
      });
      assert(swing.success);
      const fitted = swing.value;
      seed = { ...seed, ...fitted.targets };
      const angles: number[] = chainJoints.map(
        (link: IAutoMoviePhysicalJoint): number => relativeAngle(seed, link),
      );
      first ??= angles;
      angles.forEach((angle: number, i: number): void => {
        if (!(Math.abs(angle - first![i]!) <= 1))
          failures.push(
            `frame ${frame}: ${chainJoints[i]!.child} at ${angle} against ${first![i]}`,
          );
      });
      if (!(Math.abs(angles[1]! - expectedKnee) <= 1))
        failures.push(`frame ${frame}: knee at ${angles[1]} against ${expectedKnee}`);
      near(
        `frame ${frame}: authored toe pitch`,
        relativeAngle(seed, toes),
        toePitch,
      );
      // In the Y-Z-X chart, the local X axis exposes ankle yaw without
      // reading the same Euler angle chart used by the fit.
      const held: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
        AutoMovieEngineQuaternion.inverse(seed.shin!.rotation),
        seed.foot!.rotation,
      );
      const ankleX: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
        held,
        { x: 1, y: 0, z: 0 },
      );
      near(
        `frame ${frame}: locked ankle yaw`,
        Math.atan2(-ankleX.z, ankleX.x),
        0,
      );
      const wanted: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
        AutoMovieEngineQuaternion.inverse(seed.shin!.rotation),
        plannedFoot,
      );
      const left: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
        AutoMovieEngineQuaternion.inverse(held),
        wanted,
      );
      const span: number = Math.hypot(left.x, left.y, left.z);
      const scale: number =
        span > PhysicalTolerance.ROUNDING
          ? (2 * Math.atan2(span, Math.abs(left.w))) / span
          : 2;
      for (const axis of ankle.axes) {
        if (!(Math.abs(left[axis.axis] * scale) <= 0.01))
          failures.push(`frame ${frame}: the ankle's ${axis.axis} misses the plan`);
      }
      if (!(Math.abs(left.y * scale) <= 0.01))
        failures.push(`frame ${frame}: the hip turn misses the foot's planned yaw`);
      const endpoint: IAutoMovieVector3 = AutoMovieEngineVector3.add(
        seed.foot!.position,
        AutoMovieEngineQuaternion.rotateVector(seed.foot!.rotation, sole),
      );
      const gap: number = AutoMovieEngineVector3.distance(endpoint, swingGoal);
      near(`frame ${frame}: reported endpoint residual`, fitted.residual, gap);
      if (!(gap <= 0.001))
        failures.push(`frame ${frame}: the endpoint misses its goal by ${gap} m`);
    }

    assert.deepEqual(failures, [], "swing reference");
  });
});
