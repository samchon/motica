import { nclose, qclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionFrameSample,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieEngineMotionHop } from "../index";

describe("AutoMovieEngineMotionHop.prepare", (): void => {
  /**
   * The coupled hop sample keeps the displayed body and spring on one clock.
   *
   * Scenarios:
   *
   * 1. Read stance, flight, exact events and out-of-plan rest in mixed order.
   * 2. Check that both separate channels and a repeated read agree with the sample.
   * 3. Refuse nonpositive sizes and overflowing derived values before exposing a plan.
   * 4. Read the ground once at preparation.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names stance, flight, boundary and support-admission behavior.
   * @evidence contracts/development/testing.md#behavioral-verification Prepares the public hop with a counted ground reader and checks both sampling channels and typed refusals.
   * @evidence contracts/development/testing.md#independent-expectations With stiffness per mass equal to gravity and apex of 1/2 metre, quarter-period stance shortens by 2 m and flight halfway to the apex gains 3/8 m by constant acceleration.
   */
  test("the coupled hop sample keeps the displayed body and spring on one clock", (): void => {
    const gravity: number = 9.80665;
    const speed: number = Math.sqrt(gravity);
    const rise: number = 1 / speed;
    const stance: number = (3 * Math.PI * rise) / 2;
    const period: number = stance + 2 * rise;
    const tolerance: number = 1e-12;
    let groundReads: number = 0;
    const props: AutoMovieEngineMotionHop.IProps = {
      mass: 2,
      stiffness: 2 * gravity,
      leg: 3,
      apex: 0.5,
      distance: 0,
      count: 2,
      origin: { x: 2, y: 90, z: 5 },
      direction: { x: 1, y: 0, z: 0 },
      ground: (x: number, z: number): number => {
        ++groundReads;
        return z - x - 6;
      },
    };
    const prepared: ReturnType<typeof AutoMovieEngineMotionHop.prepare> =
      AutoMovieEngineMotionHop.prepare(props);
    if (!prepared.success) throw new Error(prepared.errors[0]!.fix);
    const plan: AutoMovieEngineMotionHop.IPlan = prepared.value;
    const second: AutoMovieEngineMotionHop.IHop = plan.hops[1]!;
    const quarterSpring: number = (Math.PI * rise) / 2;
    const samples: readonly [
      time: number,
      height: number,
      velocity: number,
      acceleration: number,
      length: number,
    ][] = [
      [period + quarterSpring, -2, -speed, gravity, 1],
      [second.apex.time, 0.5, 0, -gravity, 3],
      [0, 0, -speed, -gravity, 3],
      [second.stance.end + rise / 2, 0.375, speed / 2, -gravity, 3],
      [plan.end, 0, -speed, -gravity, 3],
      [plan.end + 1, 0, 0, 0, 3],
      [second.stance.start, 0, -speed, -gravity, 3],
      [-1, 0, 0, 0, 3],
      [second.stance.end, 0, speed, -gravity, 3],
      [period + quarterSpring, -2, -speed, gravity, 1],
    ];
    for (const [time, height, velocity, acceleration, length] of samples) {
      const sample: AutoMovieEngineMotionHop.ISample = plan.sample(time);
      const frame: IAutoMovieMotionFrameSample = plan.at(time);
      assert.ok(vclose(
          sample.frame.transform.position,
          { x: 2, y: height, z: 5 },
          tolerance,
        ) &&
          vclose(sample.frame.velocity, { x: 0, y: velocity, z: 0 }, tolerance) &&
          vclose(
            sample.frame.acceleration,
            { x: 0, y: acceleration, z: 0 },
            tolerance,
          ) &&
          nclose(sample.leg, length, tolerance), `closed-form frame and leg at ${time} seconds`);
      assert.ok(vclose(
          sample.frame.transform.position,
          frame.transform.position,
          tolerance,
        ) &&
          qclose(
            sample.frame.transform.rotation,
            frame.transform.rotation,
            tolerance,
          ) &&
          vclose(sample.frame.velocity, frame.velocity, tolerance) &&
          vclose(sample.frame.angularVelocity, frame.angularVelocity, tolerance) &&
          vclose(sample.frame.acceleration, frame.acceleration, tolerance) &&
          nclose(sample.leg, plan.leg(time), tolerance), `separate channels agree at ${time} seconds`);
    }
    const invalid: readonly [
      patch: Partial<AutoMovieEngineMotionHop.IProps>,
      type: AutoMovieEngineMotionHop.RefusalKind,
      axis: string,
    ][] = [
      [{ mass: 0 }, "mass", "mass"],
      [{ stiffness: 0 }, "stiffness", "stiffness"],
      [{ leg: 0 }, "leg", "leg"],
      [{ apex: 0 }, "apex", "apex"],
      [{ count: Number.MAX_SAFE_INTEGER + 1 }, "count", "count"],
      [{ stiffness: Number.POSITIVE_INFINITY }, "range", "stiffness / mass"],
      [{ mass: Number.MIN_VALUE }, "range", "stiffness / mass"],
      [{ leg: 1e200, apex: Number.MAX_VALUE }, "range", "apex"],
      [{ leg: 1e200, mass: 1e100, stiffness: 1e-100 }, "collapse", "compression"],
      [{ leg: 1e200, mass: 1e308, stiffness: 1e308 }, "range", "force"],
      [
        {
          leg: Number.MAX_VALUE,
          origin: { ...props.origin, y: Number.MAX_VALUE },
          ground: undefined,
        },
        "range",
        "height",
      ],
    ];
    for (const [patch, type, axis] of invalid) {
      const refused: ReturnType<typeof AutoMovieEngineMotionHop.prepare> =
        AutoMovieEngineMotionHop.prepare({ ...props, ...patch });
      assert.ok(!refused.success && refused.errors[0]!.cause === type && refused.errors[0]!.axis === axis, `refuse ${axis}`);
    }
    assert.equal(1, groundReads, "only preparation reads the terrain");
  });

  /**
   * The vertical spring stance joins the prescribed ballistic rise twice.
   *
   * Scenarios:
   *
   * 1. With stiffness per mass equal to g and apex 1/2 m, the incoming
   *    speed is sqrt(g). Half stance takes 3 pi / (4 sqrt(g)), and the
   *    greatest compression is 1 + sqrt(2) metres.
   * 2. Stance shortens symmetrically and its acceleration follows spring force.
   * 3. A tiny time after touchdown resolves the incoming linear displacement.
   * 4. Event states and rest-length flight repeat without more ground reads.
   * 5. Invalid count, travel, mass, stiffness, rest length and apex refuse.
   *    The zero-length spring boundary refuses as collapse.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Checks a fixed spring's shortening, force, event times and physical limits.
   * @evidence contracts/development/testing.md#behavioral-verification Prepares two vertical hops through the engine barrel and checks the repeated stance, flight and typed refusals.
   * @evidence contracts/development/testing.md#independent-expectations At one quarter of a natural spring period, the touchdown solution gives 2 m compression, inward speed sqrt(g) and upward acceleration g. Near touchdown, displacement is initial velocity times elapsed time to the stated tolerance.
   */
  test("the vertical spring stance joins the prescribed ballistic rise twice", (): void => {
    const g: number = 9.80665;
    let reads: number = 0;
    const props: AutoMovieEngineMotionHop.IProps = {
      mass: 2,
      stiffness: 2 * g,
      leg: 3,
      apex: 0.5,
      distance: 0,
      count: 2,
      origin: { x: 2, y: -90, z: 5 },
      direction: { x: 0, y: 0, z: 1 },
      ground: (x: number, z: number): number => {
        ++reads;
        return z - x - 6;
      },
    };
    const result: ReturnType<typeof AutoMovieEngineMotionHop.prepare> =
      AutoMovieEngineMotionHop.prepare(props);
    if (!result.success) throw new Error(result.errors[0]!.fix);
    const plan: AutoMovieEngineMotionHop.IPlan = result.value;
    const halfStance: number = (3 * Math.PI) / (4 * Math.sqrt(g));
    const ascend: number = 1 / Math.sqrt(g);
    const period: number = 2 * (halfStance + ascend);
    const compression: number = 1 + Math.SQRT2;
    const second: AutoMovieEngineMotionHop.IHop = plan.hops[1]!;
    const foot: IAutoMovieVector3 = { x: 2, y: -3, z: 5 };
    assert.ok(plan.start === 0 &&
        vclose(second.foot, foot) &&
        nclose(second.compression, compression) &&
        nclose(second.force, 2 * g * compression) &&
        nclose(second.stance.start, period) &&
        nclose(second.stance.end, period + 2 * halfStance) &&
        nclose(second.apex.time, period + 2 * halfStance + ascend) &&
        nclose(plan.end, 2 * period), "the spring force and distinct local instants follow the vertical solution");
    assert.deepEqual([
        "touchdown1",
        "takeoff1",
        "apex1",
        "touchdown2",
        "takeoff2",
        "apex2",
        "touchdown3",
      ], plan.instants.map((instant): string => instant.label), "events ordered through the terminal touchdown");
    assert.ok(nclose(plan.at(second.apex.time).transform.position.y, 0.5) &&
        plan.at(second.apex.time).velocity.y === 0 &&
        nclose(plan.at(second.stance.end).transform.position.y, 0) &&
        nclose(plan.at(second.stance.end).velocity.y, Math.sqrt(g)) &&
        nclose(plan.at(second.stance.start).velocity.y, -Math.sqrt(g)) &&
        nclose(plan.at(plan.end).velocity.y, -Math.sqrt(g)) &&
        nclose(plan.at(plan.end + 1).velocity.y, 0) &&
        nclose(plan.leg(second.apex.time), 3) &&
        nclose(plan.leg(second.stance.end), 3) &&
        nclose(plan.leg(second.stance.start + halfStance), 3 - compression) &&
        nclose(plan.at(halfStance).transform.position.y, -compression) &&
        reads === 1, "apex, takeoff and next touchdown have their exact cases and rates");
    const quarterSpring: number = (Math.PI / 2) * ascend;
    const loading: IAutoMovieMotionFrameSample = plan.at(quarterSpring);
    const unloading: IAutoMovieMotionFrameSample = plan.at(
      second.stance.end - quarterSpring,
    );
    assert.ok(nclose(loading.transform.position.y, -2) &&
        nclose(unloading.transform.position.y, -2) &&
        nclose(loading.velocity.y, -Math.sqrt(g)) &&
        nclose(unloading.velocity.y, Math.sqrt(g)) &&
        nclose(loading.acceleration!.y, g) &&
        nclose(unloading.acceleration!.y, g) &&
        nclose(plan.leg(quarterSpring), 1), "the spring has the same compression and upward acceleration in both halves");
    // At this scale the quadratic displacement is under 5e-40 m.
    const justAfterTouchdown: number = 1e-20;
    assert.ok(nclose(
        plan.at(justAfterTouchdown).transform.position.y,
        -Math.sqrt(g) * justAfterTouchdown,
        1e-33,
      ), "an interior stance read retains the displacement from touchdown");

    interface ICase {
      patch: Partial<AutoMovieEngineMotionHop.IProps>;
      type: AutoMovieEngineMotionHop.RefusalKind;
    }
    const cases: readonly ICase[] = [
      { patch: { mass: 0 }, type: "mass" },
      { patch: { stiffness: 0 }, type: "stiffness" },
      { patch: { leg: 0 }, type: "leg" },
      { patch: { apex: 0 }, type: "apex" },
      { patch: { count: 1.5 }, type: "count" },
      { patch: { distance: 1 }, type: "distance" },
      { patch: { stiffness: (14 * g) / 9 }, type: "collapse" },
    ];
    for (const planned of cases) {
      const failed: ReturnType<typeof AutoMovieEngineMotionHop.prepare> =
        AutoMovieEngineMotionHop.prepare({ ...props, ...planned.patch });
      assert.ok(!failed.success && failed.errors[0]!.cause === planned.type, planned.type);
    }
    assert.equal(1, reads, "refusals need no terrain sample");
  });
});
