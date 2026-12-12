import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieResult,
  IAutoMovieArticulatedRig,
  IAutoMovieArticulatedRigReader,
  IAutoMovieJoint,
  IAutoMovieJointCoupling,
  IAutoMovieJointCouplingTable,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieEngineKinematics,
  AutoMovieEngineMotionMechanism,
  type AutoMovieEngineMotionPath,
  type IAutoMovieEngineKernelError,
} from "../index";

/** A revolute crank leading a prismatic slider. */
const SLIDER: readonly ["revolute", "prismatic"] = ["revolute", "prismatic"];

function rig(
  coupling: IAutoMovieJointCoupling,
  leader: "revolute" | "prismatic",
  follower: "revolute" | "prismatic",
): IAutoMovieArticulatedRigReader<string> {
  return AutoMovieEngineKinematics.prepareArticulatedRig({
    id: "mechanism",
    bones: [
      link("base", null, 0, { type: "fixed" }),
      link("driver", "base", 0, joint(leader, null)),
      link("tip", "driver", 1, { type: "fixed" }),
      link("follower", "base", 0, joint(follower, coupling)),
      link("mark", "follower", 1, { type: "fixed" }),
    ],
  });
}

function joint(
  type: "revolute" | "prismatic",
  coupling: IAutoMovieJointCoupling | null,
): IAutoMovieJoint {
  return type === "revolute"
    ? {
        type: "continuous",
        axis: { x: 0, y: 0, z: 1 },
        ...(coupling === null ? {} : { coupling }),
      }
    : {
        type: "prismatic",
        axis: { x: 1, y: 0, z: 0 },
        limit: { type: "range", min: -10, max: 10 },
        ...(coupling === null ? {} : { coupling }),
      };
}

function link(
  bone: string,
  parent: string | null,
  x: number,
  joint: IAutoMovieJoint,
): IAutoMovieArticulatedRig.IBone<string> {
  return {
    bone,
    parent,
    rest: {
      translation: { x, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      scale: { x: 1, y: 1, z: 1 },
    },
    joint,
  };
}

function table(
  coupling: IAutoMovieJointCouplingTable,
  leader: number,
): number {
  for (let i: number = 1; i < coupling.points.length; ++i)
    if (leader <= coupling.points[i]!.leader) {
      const a: IAutoMovieJointCoupling.IPoint = coupling.points[i - 1]!;
      const b: IAutoMovieJointCoupling.IPoint = coupling.points[i]!;
      const share: number = (leader - a.leader) / (b.leader - a.leader);
      return a.follower + share * (b.follower - a.follower);
    }
  return coupling.points.at(-1)!.follower;
}

/** A lift of 10 mm amplitude over one turn. */
function lift(degrees: number): number {
  return 0.01 * Math.sin((degrees * Math.PI) / 180);
}

/** A straight path along +X from the origin. */
function line(): AutoMovieEngineMotionPath.IPrepared {
  return {
    length: 10,
    closed: false,
    at: straight,
    nearest: (
      point: IAutoMovieVector3,
    ): AutoMovieEngineMotionPath.INearest => ({
      ...straight(point.x),
      gap: Math.hypot(point.y, point.z),
    }),
  };
}

function straight(distance: number): AutoMovieEngineMotionPath.ISample {
  return {
    distance,
    point: { x: distance, y: 0, z: 0 },
    tangent: { x: 1, y: 0, z: 0 },
    rotation: { x: 0, y: Math.SQRT1_2, z: 0, w: Math.SQRT1_2 },
    curvature: { x: 0, y: 0, z: 0 },
  };
}

describe("AutoMovieEngineMotionMechanism.prepareAlong", (): void => {
  /**
   * Mechanism couplings keep their closed forms through the articulated rig.
   *
   * Scenarios:
   *
   * 1. A 12-tooth gear driving a 36-tooth gear turns it -30° for 90°, and an
   *    internal ring +30°; a gear without teeth is refused on its axis.
   * 2. A pinion of 50 mm pitch radius moves its rack 0.05π m per half turn, and a
   *    rack leading it 0.1 m turns it 2 rad; a zero radius is refused.
   * 3. A 2:1 pulley lowers its follower 0.2 m for the leader's 0.4 m; a belt from
   *    a 0.1 m wheel to a 0.3 m one turns it 30° for 90°, crossed −30°.
   * 4. A crank-slider of throw 50 mm, rod 200 mm, offset 30 mm reads 0 at its dead
   *    centre and the closed form at 90° and 180°; reversed, the slider gives
   *    back the crank. The rig refuses a reflected pin outside the stroke,
   *    and both the kernel and rig refuse a rod that is too short.
   * 5. A cam's table stays within its tolerance of the lift at every half degree
   *    and keeps two points for a linear lift.
   * 6. A part along a path stands at the offset plus the ratio times the value.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the mechanism couplings, drive directions and distinct refusal cases.
   * @evidence contracts/development/testing.md#behavioral-verification Builds typed public couplings and drives a two-joint rig through its public reader.
   * @evidence contracts/development/testing.md#independent-expectations Uses the tooth and pulley ratios, and distinguishes a physical 0.10 m crank-slider stroke from the pin reflected at a 0.50 m retreat.
   */
  test("mechanism couplings keep their closed forms through the articulated rig", (): void => {
    const findings: string[] = [];

    // 1. Gears: Jolt's w1·a + r w2·b = 0 with r = 36 / 12.
    const external: IAutoMovieJointCoupling = admitted(
      AutoMovieEngineMotionMechanism.gear({
        leader: "driver",
        driver: 12,
        driven: 36,
      }),
    );
    follows("external gear", external, 90, -30);
    follows(
      "internal gear",
      admitted(
        AutoMovieEngineMotionMechanism.gear({
          leader: "driver",
          driver: 12,
          driven: 36,
          internal: true,
        }),
      ),
      90,
      30,
    );
    refused(
      "toothless gear",
      AutoMovieEngineMotionMechanism.gear({
        leader: "driver",
        driver: 12,
        driven: 0,
      }),
      "teeth",
      "driven",
    );

    // 2. Rack and pinion: d = R θ.
    follows(
      "pinion leads",
      admitted(
        AutoMovieEngineMotionMechanism.rackPinion({
          leader: "driver",
          from: "pinion",
          radius: 0.05,
        }),
      ),
      180,
      0.05 * Math.PI,
      ...SLIDER,
    );
    follows(
      "rack leads",
      admitted(
        AutoMovieEngineMotionMechanism.rackPinion({
          leader: "driver",
          from: "rack",
          radius: 0.05,
        }),
      ),
      0.1,
      114.59155902616465,
      "prismatic",
      "revolute",
    );
    refused(
      "flat pinion",
      AutoMovieEngineMotionMechanism.rackPinion({
        leader: "driver",
        from: "pinion",
        radius: 0,
      }),
      "radius",
      "radius",
    );

    // 3. Pulley L1 + 2 L2 constant; belt ω1 r1 = ω2 r2.
    follows(
      "pulley",
      admitted(
        AutoMovieEngineMotionMechanism.pulley({
          leader: "driver",
          ratio: 2,
          offset: 0.1,
        }),
      ),
      0.4,
      -0.1,
      "prismatic",
      "prismatic",
    );
    follows(
      "open belt",
      admitted(
        AutoMovieEngineMotionMechanism.belt({
          leader: "driver",
          driver: 0.1,
          driven: 0.3,
        }),
      ),
      90,
      30,
    );
    follows(
      "crossed belt",
      admitted(
        AutoMovieEngineMotionMechanism.belt({
          leader: "driver",
          driver: 0.1,
          driven: 0.3,
          crossed: true,
        }),
      ),
      90,
      -30,
    );

    // 4. Crank-slider: r cos φ + sqrt(l² − (r sin φ − e)²) less its farthest,
    // φ = θ + asin(e / (l + r)). At 180°: sin φ = −0.12, so the slider stands at
    // −0.05·0.992774 + sqrt(0.04 − 0.036²) − sqrt(0.0625 − 0.0009).
    const engine: IAutoMovieJointCoupling = {
      ...admitted(
        AutoMovieEngineMotionMechanism.crankSlider({
          leader: "driver",
          crank: 0.05,
          rod: 0.2,
          offset: 0.03,
        }),
      ),
      reversible: true,
    };
    follows("crank at dead centre", engine, 0, 0, ...SLIDER);
    follows("crank at 90", engine, 90, -0.055160004188958195, ...SLIDER);
    follows("crank at 180", engine, 180, -0.10109884546605352, ...SLIDER);
    // Without offset the half turn is exact: 90° stands at sqrt(0.0375) − 0.25.
    const centred: IAutoMovieJointCoupling = {
      ...admitted(
        AutoMovieEngineMotionMechanism.crankSlider({
          leader: "driver",
          crank: 0.05,
          rod: 0.2,
        }),
      ),
      reversible: true,
    };
    follows("centred at 90", centred, 90, -0.05635083268962915, ...SLIDER);
    follows("centred at 180", centred, 180, -0.1, ...SLIDER);
    reverses("slider gives 90", centred, -0.05635083268962915, 90);
    reverses("slider gives 180", centred, -0.1, 180);
    reverses("offset slider gives 180", engine, -0.10109884546605352, 180);
    // A 0.50 m retreat puts the pin at -0.25 m, the reflection of its
    // dead-centre position. The centred mechanism's entire stroke is 0.10 m.
    const reflected: IAutoMovieArticulatedRigReader.IScalarResult = drive(rig(centred, ...SLIDER), -0.5);
    assert.ok(!reflected.success, "slider outside the stroke at the reflected pin");
    assert.equal(reflected.value, null);
    assert.equal(reflected.errors[0]!.path, '$input.travels["follower"]');
    assert.equal(reflected.errors[0]!.kind, "range");
    assert.equal(reflected.errors[0]!.value, -0.5);
    assert.match(reflected.errors[0]!.reason, /outside its stroke/u);
    refused(
      "short rod",
      AutoMovieEngineMotionMechanism.crankSlider({
        leader: "driver",
        crank: 0.05,
        rod: 0.07,
        offset: 0.03,
      }),
      "rod",
      "rod",
    );
    try {
      rig(
        { type: "crankSlider", leader: "driver", crank: 0.05, rod: 0.05 },
        ...SLIDER,
      );
      findings.push("rig admitted a rod no longer than its crank");
    } catch (error: unknown) {
      // Only the rig's own refusal counts; any other error is a crash.
      if (!(error instanceof RangeError && error.message.endsWith("needs a rod longer than its crank and offset")))
        findings.push(`rig refused a rod no longer than its crank for another reason: ${String(error)}`);
    }

    // 5. Cam.
    const cam: IAutoMovieJointCouplingTable = AutoMovieEngineMotionMechanism.cam(
      "driver",
      lift,
      1e-4,
    );
    if (cam.points[0]!.leader !== 0 || cam.points.at(-1)!.leader !== 360)
      findings.push("cam table does not span one turn");
    for (let degrees: number = 0; degrees <= 360; degrees += 0.5) {
      const read: number = table(cam, degrees);
      if (!nclose(read, lift(degrees), 1e-4))
        findings.push(`cam at ${degrees}: ${read} against ${lift(degrees)}`);
    }
    const linear: IAutoMovieJointCouplingTable =
      AutoMovieEngineMotionMechanism.cam(
        "driver",
        (degrees: number): number => 2 * degrees,
        1e-6,
      );
    if (linear.points.length !== 2)
      findings.push("a linear cam keeps more than two points");

    // 6. Along a straight path on +X.
    const placeAlong: (value: number) => IAutoMovieRigidTransform =
      AutoMovieEngineMotionMechanism.prepareAlong({
        path: line(),
        ratio: 0.5,
        offset: 1,
      });
    const placed: IAutoMovieRigidTransform = placeAlong(4);
    if (!nclose(placed.position.x, 3, 1e-12) || placed.position.y !== 0)
      findings.push(`along: ${JSON.stringify(placed.position)}`);

    assert.deepEqual(findings, [], "mechanism findings");

    function admitted<Value>(
      result: IAutoMovieResult<Value, IAutoMovieEngineKernelError<string>, null>,
    ): Value {
      if (result.success === false)
        throw new Error(`refused ${result.errors[0]!.cause} at ${result.errors[0]!.axis}`);
      return result.value;
    }

    function refused(
      label: string,
      result: IAutoMovieResult<unknown, IAutoMovieEngineKernelError<string>, null>,
      type: string,
      axis: string,
    ): void {
      if (
        result.success === true ||
        result.errors[0]!.cause !== type ||
        result.errors[0]!.axis !== axis
      )
        findings.push(`${label}: ${JSON.stringify(result)}`);
    }

    function follows(
      label: string,
      coupling: IAutoMovieJointCoupling,
      leader: number,
      expected: number,
      leaderJoint: "revolute" | "prismatic" = "revolute",
      followerJoint: "revolute" | "prismatic" = "revolute",
    ): void {
      const reader: IAutoMovieArticulatedRigReader<string> = rig(
        coupling,
        leaderJoint,
        followerJoint,
      );
      const driver: number = reader.bones.indexOf("driver");
      const markSlot: number = reader.bones.indexOf("mark");
      const travels: (number | undefined)[] = [];
      travels[driver] = leader;
      // The follower's mark stands 1 m along +X. Under its travel, the mark
      // translates along +X for a slide and swings about +Z for a turn.
      const placed: IAutoMovieArticulatedRigReader.IScalarResult = reader
        .demand(["mark"])
        .read(undefined, undefined, travels, [driver]);
      assert.ok(placed.success, label);
      const mark: IAutoMovieVector3 = placed.value[markSlot]!.translation;
      const value: number =
        followerJoint === "prismatic"
          ? mark.x - 1
          : (Math.atan2(mark.y, mark.x) * 180) / Math.PI;
      if (!nclose(value, expected, 1e-12))
        findings.push(`${label}: ${value} against ${expected}`);
    }

    function reverses(
      label: string,
      coupling: IAutoMovieJointCoupling,
      slider: number,
      crank: number,
    ): void {
      const reader: IAutoMovieArticulatedRigReader<string> = rig(coupling, ...SLIDER);
      const placed: IAutoMovieArticulatedRigReader.IScalarResult = drive(reader, slider);
      assert.ok(placed.success, label);
      const tip: IAutoMovieVector3 = placed.value[reader.bones.indexOf("tip")]!.translation;
      // The tip stands 1 m along +X from the driver's axis, turned by the crank.
      const radians: number = (crank * Math.PI) / 180;
      if (
        !nclose(tip.x, Math.cos(radians), 1e-9) ||
        !nclose(tip.y, Math.sin(radians), 1e-9)
      )
        findings.push(`${label}: tip at ${JSON.stringify(tip)}`);
    }

    function drive(
      reader: IAutoMovieArticulatedRigReader<string>,
      slider: number,
    ): IAutoMovieArticulatedRigReader.IScalarResult {
      const follower: number = reader.bones.indexOf("follower");
      const travels: (number | undefined)[] = [];
      travels[follower] = slider;
      return reader
        .demand(["tip"])
        .read(undefined, undefined, travels, [follower]);
    }
  });
});
