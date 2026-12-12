import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieEngineMotionBrachiation } from "../index";

describe("AutoMovieEngineMotionBrachiation.prepare", (): void => {
  /**
   * Periodic ricochetal swings join level flights at tangent grasps and releases.
   *
   * Scenarios:
   *
   * 1. A 60 degree release with unit arm and spacing 5 sqrt(3)/2 gives
   *    separatrix swing energy. From DLMF 22.19, the swing lasts
   *    log(3)/sqrt(g); ballistic time is 3/sqrt(g).
   * 2. Both grasps and releases have their analytic radial offsets and rates.
   *    The final grasp lacks a release and remains the endpoint.
   * 3. Invalid angle, arm, course, reach and incompatible continuous hold
   *    spacing refuse before events are returned.
   * 4. Authored decimal courses in both directions keep their exact grasp sites
   *    and time each flight from its physical horizontal travel.
   * 5. A small uneven span, a span below the required reach, and world placement
   *    that collapses a positive local flight have distinct admission outcomes.
   */
  test("periodic ricochetal swings join level flights at tangent grasps and releases", (): void => {
    const g: number = 9.80665;
    const root: number = Math.sqrt(g);
    const radial: number = Math.sqrt(3) / 2;
    const spacing: number = 5 * radial;
    const holds: readonly IAutoMovieVector3[] = [
      { x: 4, y: 3, z: 0 },
      { x: 4, y: 3, z: spacing },
      { x: 4, y: 3, z: 2 * spacing },
    ];
    const props: AutoMovieEngineMotionBrachiation.IProps = {
      holds,
      arm: 1,
      angle: 60,
      mode: "ricochetal",
    };
    const prepared: ReturnType<typeof AutoMovieEngineMotionBrachiation.prepare> =
      AutoMovieEngineMotionBrachiation.prepare(props);
    if (!prepared.success) throw new Error(prepared.errors[0]!.fix);
    const plan: AutoMovieEngineMotionBrachiation.IPlan = prepared.value;
    const firstFlight: AutoMovieEngineMotionBrachiation.IFlight =
      plan.flights[0]!;
    const swingTime: number = Math.log(3) / root;
    const flightTime: number = 3 / root;
    const epsilon: number = 0.001;
    assert.ok(nclose(firstFlight.start, swingTime, epsilon) &&
        nclose(firstFlight.end - firstFlight.start, flightTime) &&
        nclose(plan.end, 2 * (swingTime + flightTime), 2 * epsilon) &&
        plan.holds[0]!.end === firstFlight.start &&
        plan.holds[1]!.start === firstFlight.end &&
        plan.holds[2]!.start === plan.end &&
        plan.holds[2]!.end === Infinity, "two equal bearing windows join two tangent flights");
    assert.deepEqual(["grasp1", "release1", "grasp2", "release2", "grasp3"], plan.instants.map((instant): string => instant.label), "the terminal grasp emits no release");
    const catchPoint: IAutoMovieVector3 = { x: 4, y: 2.5, z: spacing - radial };
    const catchRate: IAutoMovieVector3 = {
      x: 0,
      y: -1.5 * root,
      z: radial * root,
    };
    const releasePoint: IAutoMovieVector3 = { x: 4, y: 2.5, z: radial };
    const releaseRate: IAutoMovieVector3 = { ...catchRate, y: -catchRate.y };
    assert.ok(vclose(plan.at(firstFlight.end).transform.position, catchPoint) &&
        vclose(plan.at(firstFlight.end).velocity, catchRate) &&
        vclose(plan.at(firstFlight.start).transform.position, releasePoint) &&
        vclose(plan.at(firstFlight.start).velocity, releaseRate) &&
        vclose(
          plan.at(firstFlight.start - 1e-8).transform.position,
          releasePoint,
          epsilon,
        ) &&
        vclose(
          plan.at(firstFlight.end - 1e-8).transform.position,
          catchPoint,
          epsilon,
        ) &&
        vclose(plan.at(firstFlight.start / 2).transform.position, {
          x: 4,
          y: 2,
          z: 0,
        }) &&
        vclose(
          plan.at(firstFlight.start / 2).velocity,
          { x: 0, y: 0, z: 2 * root },
          epsilon,
        ) &&
        vclose(plan.at(plan.end + 1).transform.position, {
          x: 4,
          y: 2.5,
          z: 2 * spacing - radial,
        }) &&
        vclose(plan.at(firstFlight.end).transform.position, catchPoint), "the in-air and bearing states agree at both ends of the flight");

    interface ICase {
      patch: Partial<AutoMovieEngineMotionBrachiation.IProps>;
      type: AutoMovieEngineMotionBrachiation.RefusalKind;
    }
    const cases: readonly ICase[] = [
      { patch: { holds: [] }, type: "holds" },
      { patch: { arm: 0 }, type: "arm" },
      { patch: { angle: 90 }, type: "angle" },
      { patch: { mode: "continuous" }, type: "mode" },
      {
        patch: { holds: [holds[0]!, { x: 4, y: 3.1, z: spacing }] },
        type: "holds",
      },
      { patch: { holds: [holds[0]!, { x: 4, y: 3, z: 1 }] }, type: "reach" },
    ];
    for (const planned of cases) {
      const failed: ReturnType<typeof AutoMovieEngineMotionBrachiation.prepare> =
        AutoMovieEngineMotionBrachiation.prepare({ ...props, ...planned.patch });
      assert.ok(!failed.success && failed.errors[0]!.cause === planned.type, planned.type);
    }

    for (const direction of [1, -1]) {
      const decimalHolds: readonly IAutoMovieVector3[] = [
        { x: 0, y: 1, z: 0 },
        { x: direction * 0.1, y: 1, z: 0 },
        { x: direction * 0.2, y: 1, z: 0 },
        { x: direction * 0.3, y: 1, z: 0 },
      ];
      const decimalProps: AutoMovieEngineMotionBrachiation.IProps = {
        holds: decimalHolds,
        arm: 0.02,
        angle: 30,
        mode: "ricochetal",
      };
      const decimal: ReturnType<typeof AutoMovieEngineMotionBrachiation.prepare> =
        AutoMovieEngineMotionBrachiation.prepare(decimalProps);
      if (!decimal.success) throw new Error(decimal.errors[0]!.fix);
      const course: AutoMovieEngineMotionBrachiation.IPlan = decimal.value;
      // Equal-height flight advances 0.08 m at 30 degrees above horizontal.
      const flightSeconds: number = Math.sqrt(0.16 / (Math.sqrt(3) * g));
      const swingSeconds: number = course.holds[0]!.end;
      assert.ok(course.holds.length === 4 &&
          course.flights.length === 3 &&
          swingSeconds > 0 &&
          nclose(course.end, 3 * (swingSeconds + flightSeconds), 1e-14) &&
          course.holds[3]!.start === course.end &&
          course.holds[3]!.end === Infinity, "all decimal grasps and releases bound three positive repeating phases");
      for (const [index, flight] of course.flights.entries()) {
        const bearing: AutoMovieEngineMotionBrachiation.IHold = course.holds[index]!;
        assert.ok(nclose(bearing.end - bearing.start, swingSeconds, 1e-14) &&
            nclose(flight.end - flight.start, flightSeconds, 1e-14) &&
            bearing.end === flight.start &&
            course.holds[index + 1]!.start === flight.end, "a repeated bearing interval shares its boundaries with neighboring flights");
      }
      assert.ok(nclose(course.at(course.end).transform.position.x, direction * 0.29, 0), "the last grasp uses the authored 0.3 m rather than a reconstructed lattice point");
    }

    const uneven: ReturnType<typeof AutoMovieEngineMotionBrachiation.prepare> =
      AutoMovieEngineMotionBrachiation.prepare({
        holds: [
          { x: 0, y: 1, z: 0 },
          { x: 0.1, y: 1, z: 0 },
          { x: 0.2, y: 1, z: 0 },
          { x: 0.300001, y: 1, z: 0 },
        ],
        arm: 0.02,
        angle: 30,
        mode: "ricochetal",
      });
    assert.ok(!uneven.success && uneven.errors[0]!.cause === "holds" && uneven.errors[0]!.axis === "holds[3]", "a micrometre of uneven spacing exceeds binary64 roundoff");

    const atReach: ReturnType<typeof AutoMovieEngineMotionBrachiation.prepare> =
      AutoMovieEngineMotionBrachiation.prepare({
        holds: [
          { x: 0, y: 1, z: 0 },
          { x: 0.1, y: 1, z: 0 },
          { x: 0.2, y: 1, z: 0 },
          { x: 0.3, y: 1, z: 0 },
        ],
        arm: 0.1,
        angle: 30,
        mode: "ricochetal",
      });
    assert.ok(!atReach.success && atReach.errors[0]!.cause === "reach" && atReach.errors[0]!.axis === "holds[3]", "a roundoff-sized step difference can remove positive flight clearance");

    const origin: number = 2 ** 52;
    const collapsed: ReturnType<typeof AutoMovieEngineMotionBrachiation.prepare> =
      AutoMovieEngineMotionBrachiation.prepare({
        holds: [
          { x: origin, y: 1, z: 0 },
          { x: origin + 2, y: 1, z: 0 },
        ],
        arm: 1.5,
        angle: 30,
        mode: "ricochetal",
      });
    assert.ok(!collapsed.success &&
        collapsed.errors[0]!.cause === "holds" &&
        collapsed.errors[0]!.axis === "holds[1]" &&
        collapsed.errors[0]!.value === 0, "distinct holds can place both ends of a positive local flight at one world coordinate");
  });
});
