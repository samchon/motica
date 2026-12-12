import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";

import {
  AutoMovieEngineMotionOrbit,
  AutoMovieEngineQuaternion,
} from "../index";
import {
  type IAutoMovieMotionFrameSample,
  type IAutoMovieMotionTrajectory,
  type IAutoMovieVector3,
} from "@automovie/interface";

describe("AutoMovieEngineMotionOrbit.ascend", (): void => {
  function ascend(input: AutoMovieEngineMotionOrbit.IAscent): AutoMovieEngineMotionOrbit.IAscentPlan {
    const result: ReturnType<typeof AutoMovieEngineMotionOrbit.ascend> =
      AutoMovieEngineMotionOrbit.ascend(input);
    if (result.success === false)
      throw new Error(`Ascent refused on ${result.errors[0]!.axis}: ${result.errors[0]!.fix}`);
    return result.value;
  }

  function refuse(
    input: AutoMovieEngineMotionOrbit.IAscent,
    why: AutoMovieEngineMotionOrbit.RefusalKind,
    axis: string,
  ): void {
    const result: ReturnType<typeof AutoMovieEngineMotionOrbit.ascend> =
      AutoMovieEngineMotionOrbit.ascend(input);
    assert.ok(
      result.success === false && result.errors[0]!.cause === why && result.errors[0]!.axis === axis,
      `refuse ${why} on ${axis}`,
    );
  }

  /**
   * Pins the public ascent clock, its fuel and thrust, and its root motion.
   *
   * Scenarios:
   * 1. The upright burn matches the constant-flow solution from a raised pad.
   * 2. Burnout, coast, separation and reignition agree on time and preserve the
   *    craft's position and velocity. The outside reads hold at rest.
   * 3. The nose follows the pitched thrust and later the flight direction.
   * 4. Stage and pitch admission refuse invalid inputs and return to the pad.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the staged event clock, the two thrust regimes and the refusal cases.
   * @evidence contracts/development/testing.md#behavioral-verification Calls the engine package's public ascent entry and observes the timed root, thrust, mass and event readers.
   * @evidence contracts/development/testing.md#independent-expectations Uses the closed-form variable-mass vertical burn and ballistic coast as oracles, and compares the nose axes to the declared thrust and prograde directions.
   */
  test("flies staged burns, coasts and pitch from a raised pad", (): void => {
    const g: number = 9.80665;
    const zero: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
    const input: AutoMovieEngineMotionOrbit.IAscent = {
      pad: { x: 9, y: 5, z: -3 },
      start: 7,
      stages: [
        { dry: 4, propellant: 8, thrust: 40 * g, impulse: 4 },
        { dry: 5, propellant: 3, thrust: 20 * g, impulse: 10 },
      ],
      payload: 4,
      coast: 0.5,
      heading: 90,
      pitchTime: 0.6,
      pitch: 2,
    };
    const plan: AutoMovieEngineMotionOrbit.IAscentPlan = ascend(input);
    const upright: IAutoMovieMotionFrameSample = plan.at(7.4);
    const logMassRatio: number = Math.log(24 / 20);
    const height: number = 4 * g * (0.4 - 2 * logMassRatio) - (g * 0.4 ** 2) / 2;
    assert.ok(
      vclose(upright.transform.position, { ...input.pad, y: input.pad.y + height }, 1e-10) &&
        vclose(upright.velocity, { x: 0, y: 4 * g * logMassRatio - g * 0.4, z: 0 }, 1e-10) &&
        vclose(upright.acceleration, { x: 0, y: g, z: 0 }, 1e-10) &&
        nclose(plan.mass(7.4), 20, 1e-12),
      "constant-flow upright burn",
    );
    assert.deepEqual(
      ["ignition", "pitch", "burnout1", "separation1", "burnout2", "separation2"],
      plan.instants.map(
        (event: IAutoMovieMotionTrajectory.IPlanInstant): string => event.label,
      ),
      "ordered ascent cue names",
    );
    const burnout: number = plan.burnouts[0]!;
    const separation: number = plan.separations[0]!;
    assert.ok(
      nclose(burnout, 7.8, 1e-12) &&
        nclose(separation, 8.3, 1e-12) &&
        nclose(plan.end, 9.8, 1e-12) &&
        nclose(plan.thrust(input.start), 40 * g, 1e-12) &&
        plan.thrust(burnout) === 0 &&
        nclose(plan.thrust(separation), 20 * g, 1e-12) &&
        plan.thrust(plan.end) === 0 &&
        plan.mass(input.start - 1) === 24 &&
        plan.mass(burnout) === 16 &&
        plan.mass(separation) === 12 &&
        plan.mass(plan.end) === 4,
      "burn windows and attached masses",
    );
    const from: IAutoMovieMotionFrameSample = plan.at(burnout);
    const coast: IAutoMovieMotionFrameSample = plan.at(burnout + 0.25);
    assert.ok(
      vclose(coast.transform.position, {
          x: from.transform.position.x + 0.25 * from.velocity.x,
          y: from.transform.position.y + 0.25 * from.velocity.y - g / 32,
          z: from.transform.position.z + 0.25 * from.velocity.z,
        }, 1e-10) &&
          vclose(coast.velocity, { ...from.velocity, y: from.velocity.y - 0.25 * g }, 1e-10) &&
          vclose(coast.acceleration, { ...zero, y: -g }, 1e-12) &&
          vclose(from.velocity, plan.at(burnout - 1e-6).velocity, 2e-5) &&
          vclose(plan.at(separation).velocity, plan.at(separation - 1e-6).velocity, 2e-5),
      "ballistic coast retains outgoing burn state",
    );
    const before: IAutoMovieMotionFrameSample = plan.at(input.start - 1);
    const cutoff: IAutoMovieMotionFrameSample = plan.at(plan.end);
    const after: IAutoMovieMotionFrameSample = plan.at(plan.end + 1);
    assert.ok(
      vclose(before.transform.position, input.pad, 1e-12) &&
        vclose(before.velocity, zero, 1e-12) &&
        cutoff.velocity.y > 0 &&
        vclose(after.transform.position, cutoff.transform.position, 1e-12) &&
        vclose(after.velocity, zero, 1e-12) &&
        vclose(after.acceleration, zero, 1e-12),
      "endpoint holds and moving cutoff",
    );
    const turned: AutoMovieEngineMotionOrbit.IAscentPlan = ascend({
      ...input,
      stages: [{ dry: 15, propellant: 10, thrust: 80 * g, impulse: 100 }],
      payload: 5,
      pitchTime: 0.4,
      pitch: 0.5,
    });
    const ramp: IAutoMovieMotionFrameSample = turned.at(input.start + 0.65);
    const tilt: number = (0.25 * Math.PI) / 180;
    const nose: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      ramp.transform.rotation,
      { x: 0, y: 1, z: 0 },
    );
    const drive: number = turned.thrust(input.start + 0.65) / turned.mass(input.start + 0.65);
    assert.ok(
      vclose(nose, { x: Math.sin(tilt), y: Math.cos(tilt), z: 0 }, 1e-10) &&
        vclose(ramp.angularVelocity, { x: 0, y: 0, z: -Math.PI / 180 }, 1e-10) &&
        vclose(ramp.acceleration, { x: drive * nose.x, y: drive * nose.y - g, z: 0 }, 1e-10),
      "one-degree-per-second tilt guides the root toward the authored heading",
    );
    const time: number = input.start + 6;
    const prograde: IAutoMovieMotionFrameSample = turned.at(time);
    const speed: number = Math.hypot(
      prograde.velocity.x,
      prograde.velocity.y,
      prograde.velocity.z,
    );
    const direction: IAutoMovieVector3 = {
      x: prograde.velocity.x / speed,
      y: prograde.velocity.y / speed,
      z: prograde.velocity.z / speed,
    };
    assert.ok(
      direction.x > Math.sin((0.5 * Math.PI) / 180) &&
        vclose(AutoMovieEngineQuaternion.rotateVector(prograde.transform.rotation, { x: 0, y: 1, z: 0 }),
          direction, 1e-10) &&
        vclose(turned.at(time).transform.position, prograde.transform.position, 1e-12),
      "flight direction overtakes and carries the pitch",
    );
    refuse({ ...input, payload: -1 }, "mass", "payload");
    refuse({ ...input, coast: -1 }, "time", "coast");
    refuse({ ...input, pitch: 90 }, "tilt", "pitch");
    refuse({ ...input, pitchTime: 3 }, "time", "pitchTime");
    refuse({ ...input, coast: 4 }, "ground", "pitch");
    refuse({ ...input, stages: [] }, "time", "stages");
    refuse(
      { ...input, stages: [{ ...input.stages[0]!, dry: 0 }] },
      "mass",
      "stages[0].dry",
    );
    refuse(
      { ...input, stages: [{ ...input.stages[0]!, impulse: 0 }] },
      "thrust",
      "stages[0].impulse",
    );
    refuse(
      { ...input, stages: [{ ...input.stages[0]!, thrust: g }] },
      "thrust",
      "stages[0].thrust",
    );
    refuse({ ...input, start: 1e20 }, "precision", "pitchTime");
  });
});

describe("AutoMovieEngineMotionOrbit.land", (): void => {
  /**
   * Pins quadratic landing guidance and admission over the whole burn.
   *
   * Scenarios:
   * 1. A cubic approach reaches its pad with zero velocity and acceleration.
   * 2. Thrust aligns with +Y during the burn and vanishes after touchdown.
   * 3. A thrust maximum between endpoints, excess tilt, ground penetration and
   *    a non-increasing burn window refuse on the corresponding axes.
   * 4. An early graze refuses, and a positive lift preserves terminal contact.
   * 5. Finite inputs that overflow position or thrust coefficients refuse.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Uses the public landing planner, its timed frame and its thrust reader, including preparation refusals.
   * @evidence contracts/development/testing.md#independent-expectations The accepted position is pad plus (2, 8, 0) times the cube of remaining half-seconds. The thrust refusal adds 6u(1-u) to gravity. The grazing height is u(2u-1)^2(4u+1), with u the seconds remaining.
   * @evidence contracts/development/common.md#meaningful-documentation Names the trajectory, frame, interval bounds and independent fixture law.
   */
  test("lands on a cubic approach and refuses unsafe burns", (): void => {
    const props: AutoMovieEngineMotionOrbit.ILanding = {
      start: 10,
      touchdown: 12,
      from: {
        position: { x: 5, y: 10, z: 1 },
        velocity: { x: -3, y: -12, z: 0 },
      },
      pad: { x: 3, y: 2, z: 1 },
      sink: 0,
      minimum: 10,
      maximum: 23,
      tilt: 10,
      gravity: 10,
    };
    const result: ReturnType<typeof AutoMovieEngineMotionOrbit.land> =
      AutoMovieEngineMotionOrbit.land(props);
    if (result.success === false)
      throw new Error(`Landing refused on ${result.errors[0]!.axis}`);
    const plan: AutoMovieEngineMotionOrbit.ILandingPlan = result.value;
    const midpoint: IAutoMovieMotionFrameSample = plan.at(11);
    assert.ok(
      vclose(midpoint.transform.position, { x: 3.25, y: 3, z: 1 }, 1e-12),
      "midpoint position",
    );
    assert.ok(
      vclose(midpoint.velocity, { x: -0.75, y: -3, z: 0 }, 1e-12),
      "midpoint velocity",
    );
    assert.ok(
      vclose(midpoint.acceleration, { x: 1.5, y: 6, z: 0 }, 1e-12),
      "midpoint acceleration",
    );
    assert.ok(
      vclose(plan.thrust(11), { x: 1.5, y: 16, z: 0 }, 1e-12),
      "midpoint thrust",
    );
    const thrustLength: number = Math.hypot(1.5, 16);
    assert.ok(
      vclose(
        AutoMovieEngineQuaternion.rotateVector(midpoint.transform.rotation, {
          x: 0,
          y: 1,
          z: 0,
        }),
        { x: 1.5 / thrustLength, y: 16 / thrustLength, z: 0 },
        1e-12,
      ),
      "body up follows thrust",
    );
    const touchdown: IAutoMovieMotionFrameSample = plan.at(12);
    assert.ok(
      vclose(touchdown.transform.position, props.pad, 1e-12),
      "touchdown position",
    );
    assert.ok(
      vclose(touchdown.velocity, { x: 0, y: 0, z: 0 }, 1e-12),
      "touchdown velocity",
    );
    assert.ok(
      vclose(touchdown.acceleration, { x: 0, y: 0, z: 0 }, 1e-12),
      "touchdown acceleration",
    );
    assert.ok(
      vclose(plan.thrust(13), { x: 0, y: 0, z: 0 }, 1e-12),
      "thrust after touchdown",
    );

    function refuse(
      input: AutoMovieEngineMotionOrbit.ILanding,
      kind: AutoMovieEngineMotionOrbit.RefusalKind,
      axis: string,
    ): void {
      const rejection: ReturnType<typeof AutoMovieEngineMotionOrbit.land> =
        AutoMovieEngineMotionOrbit.land(input);
      assert.ok(
        rejection.success === false &&
          rejection.errors[0]!.cause === kind &&
          rejection.errors[0]!.axis === axis,
        `refuse ${kind} on ${axis}`,
      );
    }
    refuse(
      {
        ...props,
        maximum: 11,
        from: { position: { x: 3, y: 4, z: 1 }, velocity: { x: 0, y: -2, z: 0 } },
      },
      "thrust",
      "touchdown",
    );
    refuse({ ...props, tilt: 3 }, "tilt", "touchdown");
    refuse(
      {
        ...props,
        from: {
          position: { x: 3, y: 3, z: 1 },
          velocity: { x: 0, y: -10, z: 0 },
        },
      },
      "ground",
      "from",
    );
    refuse({ ...props, touchdown: props.start }, "time", "touchdown");

    const grazing: AutoMovieEngineMotionOrbit.ILanding = {
      ...props,
      start: 0,
      touchdown: 1,
      pad: { x: 0, y: 0, z: 0 },
      from: {
        position: { x: 0, y: 5, z: 0 },
        velocity: { x: 0, y: -29, z: 0 },
      },
      sink: 1,
      minimum: 3,
      maximum: 130,
    };
    const early: ReturnType<typeof AutoMovieEngineMotionOrbit.land> =
      AutoMovieEngineMotionOrbit.land(grazing);
    const positionOverflow: ReturnType<typeof AutoMovieEngineMotionOrbit.land> =
      AutoMovieEngineMotionOrbit.land({
        ...props,
        from: { ...props.from, position: { ...props.from.position, x: 1e308 } },
      });
    const thrustOverflow: ReturnType<typeof AutoMovieEngineMotionOrbit.land> =
      AutoMovieEngineMotionOrbit.land({
        ...props,
        maximum: 1e200,
        gravity: 1e200,
      });
    assert.deepEqual(
      ["ground", "precision", "precision"],
      [early, positionOverflow, thrustOverflow].map(
        (outcome: ReturnType<typeof AutoMovieEngineMotionOrbit.land>): string =>
          outcome.success ? "admitted" : outcome.errors[0]!.cause,
      ),
      "continuous ground and arithmetic refusal kinds",
    );
    if (early.success || positionOverflow.success || thrustOverflow.success)
      throw new Error("Expected all three landing refusals");
    assert.ok(
      early.errors[0]!.axis === "from" &&
        nclose(early.errors[0]!.value, 0, 1e-12) &&
        early.errors[0]!.feasible?.minimum === 0 &&
        early.errors[0]!.feasible.unit === "m",
      "premature contact at zero clearance",
    );
    assert.ok(
      positionOverflow.errors[0]!.axis === "touchdown" &&
        positionOverflow.errors[0]!.value === props.touchdown &&
        thrustOverflow.errors[0]!.axis === "touchdown" &&
        thrustOverflow.errors[0]!.value === props.touchdown,
      "arithmetic refusals name the burn boundary",
    );

    const lift: number = 2 ** -40;
    const raised: ReturnType<typeof AutoMovieEngineMotionOrbit.land> =
      AutoMovieEngineMotionOrbit.land({
        ...grazing,
        from: {
          position: { x: 0, y: 5 + lift, z: 0 },
          velocity: { x: 0, y: -29 - lift, z: 0 },
        },
        sink: 1 + lift,
      });
    if (raised.success === false)
      throw new Error(`Positive clearance refused on ${raised.errors[0]!.axis}`);
    assert.ok(
      nclose(raised.value.at(0.5).transform.position.y, lift / 2, 1e-15),
      "strictly positive clearance at the former graze",
    );
    const landing: IAutoMovieMotionFrameSample = raised.value.at(1);
    assert.ok(
      vclose(landing.transform.position, grazing.pad, 1e-12) &&
        nclose(landing.velocity.y, -1 - lift, 1e-15) &&
        vclose(landing.acceleration, { x: 0, y: 0, z: 0 }, 1e-12),
      "terminal contact retains the nonzero sink",
    );
  });
});

describe("AutoMovieEngineMotionOrbit.dock", (): void => {
  /**
   * Pins the rotating-frame coast and straight approach at their public join.
   *
   * Scenarios:
   * 1. A quarter-orbit coast reaches a stationary corridor entry by a
   *    cross-track oscillation.
   * 2. The chaser closes down the port axis and contacts at 1 m/s.
   * 3. A singular half-orbit coast and a reversing cubic are refused.
   * 4. A zero-rate coast can pass the port before corridor entry. The caller
   *    owns the clearance check for that leg.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Observes the public docking plan on both legs and at their shared boundary.
   * @evidence contracts/development/testing.md#independent-expectations A cross-track displacement oscillates as 4 cos(nt). A zero-rate handoff and prescribed closing rate determine the corridor's midpoint.
   * @evidence contracts/development/common.md#meaningful-documentation Names the orbital mode, contact rate and infeasible transfers.
   */
  test("coasts to a corridor entry and closes down the port axis", (): void => {
    const props: AutoMovieEngineMotionOrbit.IDocking = {
      rate: Math.PI / 4,
      from: { position: { x: 4, y: 0, z: 2 }, velocity: { x: 7, y: 0, z: 0 } },
      port: { x: 0, y: 0, z: 0 },
      axis: { x: 0, y: 0, z: 1 },
      corridor: 2,
      contact: 1,
      start: 10,
      corridorTime: 12,
      end: 14,
    };
    const result: ReturnType<typeof AutoMovieEngineMotionOrbit.dock> =
      AutoMovieEngineMotionOrbit.dock(props);
    if (result.success === false)
      throw new Error(`Docking refused on ${result.errors[0]!.axis}`);
    const coast: IAutoMovieMotionFrameSample = result.value.at(11);
    assert.ok(
      vclose(coast.transform.position, { x: 2 * Math.SQRT2, y: 0, z: 2 }, 1e-12),
      "cross-track position",
    );
    assert.ok(
      vclose(coast.velocity, { x: -Math.PI / Math.SQRT2, y: 0, z: 0 }, 1e-12),
      "cross-track velocity",
    );
    assert.ok(
      vclose(result.value.at(12).transform.position, { x: 0, y: 0, z: 2 }, 1e-12),
      "entry position",
    );
    assert.ok(
      nclose(result.value.at(12).velocity.z, 0, 1e-12),
      "zero entry rate",
    );
    const approach: IAutoMovieMotionFrameSample = result.value.at(13);
    assert.ok(
      vclose(approach.transform.position, { x: 0, y: 0, z: 1.25 }, 1e-12),
      "corridor midpoint",
    );
    assert.ok(
      vclose(
        AutoMovieEngineQuaternion.rotateVector(approach.transform.rotation, {
          x: 0,
          y: 0,
          z: 1,
        }),
        { x: 0, y: 0, z: -1 },
        1e-12,
      ),
      "faces the port",
    );
    const contact: IAutoMovieMotionFrameSample = result.value.at(14);
    assert.ok(
      vclose(contact.transform.position, props.port, 1e-12),
      "contact position",
    );
    assert.ok(
      vclose(contact.velocity, { x: 0, y: 0, z: -1 }, 1e-12),
      "contact velocity",
    );

    const singular: ReturnType<typeof AutoMovieEngineMotionOrbit.dock> =
      AutoMovieEngineMotionOrbit.dock({ ...props, corridorTime: 14, end: 16 });
    assert.ok(
      singular.success === false &&
        singular.errors[0]!.cause === "time" &&
        singular.errors[0]!.axis === "corridorTime",
      "cross-track singularity",
    );
    const reversing: ReturnType<typeof AutoMovieEngineMotionOrbit.dock> =
      AutoMovieEngineMotionOrbit.dock({ ...props, contact: 4 });
    assert.ok(
      reversing.success === false &&
        reversing.errors[0]!.cause === "corridor" &&
        reversing.errors[0]!.axis === "contact" &&
        reversing.errors[0]!.feasible?.maximum === 3 &&
        reversing.errors[0]!.feasible.unit === "m/s",
      "maximum monotone contact rate",
    );

    const crossing: ReturnType<typeof AutoMovieEngineMotionOrbit.dock> =
      AutoMovieEngineMotionOrbit.dock({
        ...props,
        rate: 0,
        from: { position: { x: 0, y: 0, z: -2 }, velocity: { x: 0, y: 0, z: 0 } },
      });
    if (crossing.success === false)
      throw new Error(`Unconstrained coast refused on ${crossing.errors[0]!.axis}`);
    const portCrossing: IAutoMovieMotionFrameSample = crossing.value.at(11);
    assert.ok(
      vclose(portCrossing.transform.position, props.port, 1e-12) &&
        vclose(portCrossing.velocity, { x: 0, y: 0, z: 2 }, 1e-12),
      "the coast crosses the port at constant speed",
    );
    assert.deepEqual(
      [
        { time: 12, label: "corridor" },
        { time: 14, label: "contact" },
      ],
      crossing.value.instants,
      "contact instant belongs to the final approach",
    );
  });
});
