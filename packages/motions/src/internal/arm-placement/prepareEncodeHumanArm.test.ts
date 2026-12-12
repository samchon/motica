import { nclose, qclose } from "@automovie/config";
import { AutoMovieEngineKinematics, AutoMovieEngineSwingTwistRange } from "@automovie/engine";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieBone,
  IAutoMovieJointConstraint,
  IAutoMovieMotionHumanArmClearance,
  IAutoMovieMotionHumanBody,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { prepareHumanArmSetup } from "../arm-trajectory/kinematics/prepareHumanArmSetup";
import { prepareReadHumanArmJointRotation } from "../arm-trajectory/kinematics/prepareReadHumanArmJointRotation";
import { prepareHumanArmChart } from "./prepareHumanArmChart";
import { prepareDecodeHumanArm } from "./prepareDecodeHumanArm";
import { prepareEncodeHumanArm } from "./prepareEncodeHumanArm";

const BODY: Promise<IAutoMovieMotionHumanBody> = humanFixtureBody("m-average");

describe("prepareEncodeHumanArm", () => {
  test("round-trips a shoulder whose authored reach puts forward motion on the boundary", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await BODY;
    const limit: IAutoMovieJointConstraint =
      AutoMovieEngineKinematics.getConstraint("rightUpperArm", null)!;
    const restricted: IAutoMovieJointConstraint = {
      ...limit, swingTwist: { ...limit.swingTwist!, reach: 60 },
    };
    const bones: IAutoMovieBone[] = structuredClone(body.skeleton.bones);
    const upper: IAutoMovieBone = bones.find((bone: IAutoMovieBone): boolean => bone.bone === "rightUpperArm")!;
    upper.constraint = restricted;
    const setup: ReturnType<typeof prepareHumanArmSetup> = prepareHumanArmSetup({
      ...body,
      skeleton: { ...body.skeleton, bones },
      bones: body.bones.map((bone: IAutoMovieBone | undefined): IAutoMovieBone | undefined =>
        bone?.bone === upper.bone ? upper : bone),
    }, "right");
    const chart: ReturnType<typeof prepareHumanArmChart> = prepareHumanArmChart(setup);
    const pose: ReturnType<typeof prepareReadHumanArmJointRotation> =
      prepareReadHumanArmJointRotation(setup, upper.bone);
    for (const flexion of [0, 45, 90, 135]) {
      const rotation: ReturnType<typeof pose> = pose([flexion, 0, 0]);
      const position: ReturnType<typeof chart.encode> = chart.encode(rotation);
      assert.ok(nclose(Math.hypot(position.x, position.y), 1, 1e-6));
      assert.ok(qclose(chart.place(position), rotation, 1e-6));
    }
  });

  test("keeps a finite planning disc from hanging through a forward reach on both shoulders", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await BODY;
    for (const side of ["left", "right"] as const) {
      const setup: ReturnType<typeof prepareHumanArmSetup> = prepareHumanArmSetup(body, side);
      const chart: ReturnType<typeof prepareHumanArmChart> = prepareHumanArmChart(setup);
      const upper: ReturnType<typeof prepareReadHumanArmJointRotation> =
        prepareReadHumanArmJointRotation(setup, setup.bones.upper);
      const read: ReturnType<typeof AutoMovieEngineSwingTwistRange.prepareRead> =
        AutoMovieEngineSwingTwistRange.prepareRead(setup.joint);
      const radius: ReturnType<typeof AutoMovieEngineSwingTwistRange.prepareRadius> =
        AutoMovieEngineSwingTwistRange.prepareRadius(setup.joint);
      const forward: ReturnType<typeof read> = read(upper([90, 0, 0]));
      assert.equal(prepareHumanArmChart(setup), chart);
      assert.notEqual(prepareHumanArmChart(prepareHumanArmSetup(body, side)), chart);
      assert.ok(chart.table.every((ray: number): boolean => ray > 0 && ray < 180),
        `${side} forward swing ${forward.swing} at ${forward.azimuth}, allowed ${radius(forward.azimuth)}, shortest ray ${Math.min(...chart.table)}`);
      for (const flexion of [0, 15, 45, 75, 90]) {
        const position: ReturnType<typeof chart.encode> = chart.encode(upper([flexion, 0, 0]));
        assert.ok(Math.hypot(position.x, position.y) <= 1 + 1e-6,
          `${side} arm at ${flexion} degrees of flexion`);
      }
    }
  });

  test("encodes in-range clinical triples to 9 coordinates that decode back to the same arm and clamps out-of-range joints", async () => {
    const body: IAutoMovieMotionHumanBody = await BODY;
    const setup = prepareHumanArmSetup(body, "right");
    const encode = prepareEncodeHumanArm(setup);
    const decode = prepareDecodeHumanArm(setup);

    const arm: IAutoMovieMotionHumanArmClearance.IArm = {
      upper: [25, 18, -12],
      lower: [45, 0, 10],
      hand: [8, -5, 0],
    };
    const encoded: number[] = encode(arm);
    assert.equal(encoded.length, 9);
    const roundTrip = decode(encoded);
    for (let i: number = 0; i < 3; ++i) {
      assert.ok(nclose(roundTrip.upper[i]!, arm.upper[i]!, 1e-4));
      assert.ok(nclose(roundTrip.lower[i]!, arm.lower[i]!, 1e-6));
      assert.ok(nclose(roundTrip.hand[i]!, arm.hand[i]!, 1e-6));
    }

    // Out-of-range elbow hyperextension is clamped on entry.
    const clamped: number[] = encode({
      upper: [0, 0, 0],
      lower: [-90, 0, 0],
      hand: [0, 0, 0],
    });
    assert.ok(clamped[3]! > -90);
  });

  test("keeps a reach between a hanging and a forward arm in the sagittal plane", async () => {
    // #4909: the planner moves the shoulder straight between coordinates. A
    // chart centred on the rig's T put the midpoint of a hanging arm and an arm
    // reaching forward and down far out to the side.
    const body: IAutoMovieMotionHumanBody = await BODY;
    for (const side of ["left", "right"] as const) {
      const setup = prepareHumanArmSetup(body, side);
      const encode = prepareEncodeHumanArm(setup);
      const decode = prepareDecodeHumanArm(setup);
      const arm = (flexion: number): IAutoMovieMotionHumanArmClearance.IArm => ({
        upper: [flexion, 0, 0],
        lower: [0, 0, 0],
        hand: [0, 0, 0],
      });
      for (const goal of [56, 90, 150]) {
        const from: number[] = encode(arm(0));
        const to: number[] = encode(arm(goal));
        for (const share of [0.25, 0.5, 0.75]) {
          const middle: number[] = from.map(
            (v: number, i: number): number => v + (to[i]! - v) * share,
          );
          const upper = decode(middle).upper;
          assert.ok(
            Math.abs(upper[1]!) <= 1,
            `${side} ${goal}° at ${share}: abduction ${upper[1]!.toFixed(2)}°`,
          );
          assert.ok(
            upper[0]! > 0 && upper[0]! < goal,
            `${side} ${goal}° at ${share}: flexion ${upper[0]!.toFixed(2)}°`,
          );
        }
      }
    }
  });
});
