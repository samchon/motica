import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieMotionPose,
  IAutoMovieMotionTrajectory,
  IAutoMovieMotionVehicle,
  IAutoMovieMotionVehicleDrive,
  IAutoMovieVehicle,
  IAutoMovieVehicleTwoWheel,
} from "@automovie/interface";

import { vehicleEntities } from "../test/motions/vehicleEntities";

import { driveTwoWheel } from "./driveTwoWheel";
import type { IVehicleRide } from "./vehicleRide";

type Link = vehicleEntities.BicycleLink;

const G: number = 9.80665;
const DEG: number = 180 / Math.PI;
const L: number = vehicleEntities.BICYCLE_WHEELBASE;
const CASTER: number = (vehicleEntities.CASTER / 180) * Math.PI;
const RADIUS: number = vehicleEntities.RADIUS;

/** The fixture bicycle in 34/17. */
const BIKE = vehicleEntities.bicycle();

/** The crank's development in 34/17: metres per crank turn. */
const DEVELOPMENT: number = 2 * Math.PI * RADIUS * (34 / 17);

/** A half circle of 20 m at 5 m/s. */
const R: number = 20;
const V: number = 5;
const ARC: IAutoMovieMotionTrajectory.IPlan = vehicleEntities.plan({
  start: { x: 0, z: 0, heading: 0 },
  legs: [{ kind: "turn", radius: R, angle: 180 }],
  cruise: V,
  acceleration: 2,
  deceleration: 2,
});

/** Three cruising seconds on the arc. */
const CRUISING: number[] = [0.35, 0.5, 0.65].map((share: number): number => ARC.knots[0]! + (ARC.end - ARC.knots[0]!) * share);

/** A ride, failing the test on a refusal. */
function ride(
  trajectory: IAutoMovieMotionTrajectory.IPlan,
  props: Partial<IAutoMovieMotionVehicleDrive.IProps<Link>> = {},
  vehicle: IAutoMovieVehicleTwoWheel<Link> = BIKE.vehicle,
  entity = BIKE.entity,
): IVehicleRide<Link> {
  const result = driveTwoWheel({ entity, vehicle, trajectory, ...props }, vehicle);
  assert.ok(!("success" in result), "success" in result ? result.errors[0]!.reason : "");
  return result;
}

/** A refusal, failing the test on a ride. */
function refusal(trajectory: IAutoMovieMotionTrajectory.IPlan) {
  const result = driveTwoWheel({ ...BIKE, trajectory }, BIKE.vehicle);
  assert.ok("success" in result && !result.success);
  return result;
}

/** The ride's pose at a time, on the trajectory's own state then. */
function pose(driven: IVehicleRide<Link>, trajectory: IAutoMovieMotionTrajectory.IPlan, t: number): IAutoMovieMotionPose<Link> {
  return driven.pose(trajectory.at(t), t);
}

/** The kinematic fork for a contact-path curvature at a lean. */
function fork(curvature: number, lean: number): number {
  return Math.atan((L * curvature * Math.cos(lean)) / Math.cos(CASTER)) * DEG;
}

/** Whether two numbers agree within a tolerance. */
function near(actual: number, expected: number, tolerance: number): boolean {
  return Math.abs(actual - expected) <= tolerance;
}

describe("driveTwoWheel", () => {
  describe("on a steady arc", () => {
    const DRIVEN = ride(ARC);
    const PHI: number = Math.atan((V * V) / (G * R));

    test("leans into the arc at the knife-edge balance and steers the caster-corrected fork", () => {
      for (const t of CRUISING) {
        const state = ARC.at(t);
        assert.equal(state.speed, V);
        const { root, travels } = pose(DRIVEN, ARC, t);
        const up = AutoMovieEngineQuaternion.rotateVector(root.rotation, { x: 0, y: 1, z: 0 });
        const left = AutoMovieEngineQuaternion.rotateVector(state.placement.rotation, { x: 1, y: 0, z: 0 });
        assert.ok(near(Math.asin(up.x * left.x + up.y * left.y + up.z * left.z), PHI, 1e-9), `lean at ${t}`);
        assert.ok(near(travels.fork!, fork(1 / R, PHI), 1e-9), `fork at ${t}`);
      }
    });

    test("rolls the rear wheel the distance and the front its own longer path", () => {
      const [early, late] = [CRUISING[0]!, CRUISING[2]!];
      const run: number = ARC.at(late).distance - ARC.at(early).distance;
      const rolled = (link: "frontSpin" | "rearSpin"): number =>
        ((pose(DRIVEN, ARC, late).travels[link]! - pose(DRIVEN, ARC, early).travels[link]!) / DEG) * RADIUS;
      assert.ok(near(rolled("rearSpin"), run, 1e-9));
      assert.ok(near(rolled("frontSpin"), run * Math.hypot(1, L / R), 1e-9));
    });

    test("turns the crank by the development and marks each top dead centre", () => {
      for (const t of CRUISING) assert.ok(near(pose(DRIVEN, ARC, t).travels.crank!, (360 * ARC.at(t).progress) / DEVELOPMENT, 1e-9));
      const crank = DRIVEN.cycles.find(({ name }) => name === "crank")!;
      const centres = DRIVEN.instants.filter(({ name }) => name.endsWith("TopDeadCentre"));
      assert.equal(centres.length, Math.floor((2 * ARC.length) / DEVELOPMENT));
      centres.forEach(({ name, time }, i: number): void => {
        const k: number = i + 1;
        // The left arm's centres fall at whole turns.
        assert.equal(name, k % 2 === 0 ? "leftTopDeadCentre" : "rightTopDeadCentre");
        assert.ok(near(pose(DRIVEN, ARC, time).travels.crank!, 180 * k, 1e-6));
        assert.ok(near(crank.count(time) + crank.phase(time), k / 2, 1e-6));
      });
    });

    test("shares one quadrature among the wheels and crank, or none at held ends", () => {
      let reads: number = 0;
      const counted = ride({
        ...ARC,
        at: (t: number): IAutoMovieMotionTrajectory.IState => {
          ++reads;
          return ARC.at(t);
        },
      });
      const start: number = ARC.knots[0]!;
      const partial: number = start + (ARC.knots[1]! - start) / 8;
      // Repeated and reversed seeks.
      for (const [t, expected] of [
        [partial, 5],
        [ARC.end + 1, 0],
        [start - 1, 0],
        [partial, 5],
      ] as const) {
        const before: number = reads;
        counted.pose(ARC.at(t), t);
        assert.equal(reads - before, expected, `at ${t}`);
      }
    });

    test("holds the crank through a coast and resumes from it without reading its ends", () => {
      const [from, to] = [ARC.when(20), ARC.when(30)];
      let ends: number = 0;
      const coasting = ride(
        {
          ...ARC,
          at: (t: number): IAutoMovieMotionTrajectory.IState => {
            if (t === from || t === to) ++ends;
            return ARC.at(t);
          },
        },
        { coasts: [{ from: 20, to: 30 }] },
      );
      const held: number = pose(coasting, ARC, from).travels.crank!;
      ends = 0;
      for (const metres of [21, 25, 29.9]) assert.ok(near(pose(coasting, ARC, ARC.when(metres)).travels.crank!, held, 1e-9));
      // A metre past the coast turns the crank one metre's worth.
      assert.ok(near(pose(coasting, ARC, ARC.when(31)).travels.crank!, held + 360 / DEVELOPMENT, 1e-9));
      assert.equal(ends, 0);
    });
  });

  test("refuses a reversed leg under a chain", () => {
    const refused = refusal(
      vehicleEntities.plan({
        start: { x: 0, z: 0, heading: 0 },
        legs: [{ kind: "straight", length: 5, reverse: true }],
        cruise: 1,
        acceleration: 1,
        deceleration: 1,
      }),
    );
    assert.equal(refused.errors[0]!.path, "$input.trajectory.legs[0].reverse");
  });

  test("refuses a bend past the lean limit with the least radius", () => {
    const refused = refusal(
      vehicleEntities.plan({
        start: { x: 0, z: 0, heading: 0 },
        legs: [{ kind: "turn", radius: 3, angle: 90 }],
        cruise: 8,
        acceleration: 4,
        deceleration: 4,
      }),
    );
    assert.equal(refused.errors[0]!.path, "$input.trajectory.legs[0].radius");
    assert.ok(near(refused.errors[0]!.feasible?.minimum ?? 0, 64 / (G * Math.tan((50 / 180) * Math.PI)), 1e-9));
  });

  describe("through five gears", () => {
    const GEARS: IAutoMovieVehicle.IGear[] = [
      { chainring: 34, sprocket: 28 },
      { chainring: 34, sprocket: 21 },
      { chainring: 34, sprocket: 17 },
      { chainring: 50, sprocket: 17 },
      { chainring: 50, sprocket: 13 },
    ];
    const GEARED = vehicleEntities.bicycle(GEARS);
    const ROAD = vehicleEntities.plan({
      start: { x: 0, z: 0, heading: 0 },
      legs: [{ kind: "straight", length: 120 }],
      cruise: 9,
      acceleration: 0.8,
      deceleration: 1,
    });
    const DEVELOPMENTS: number[] = GEARS.map(({ chainring, sprocket }) => (2 * Math.PI * RADIUS * chainring) / sprocket).sort((a, b) => a - b);
    const KNOT: number = ROAD.knots[0]! + (ROAD.knots[1]! - ROAD.knots[0]!) / 4;
    const geared = (trajectory: IAutoMovieMotionTrajectory.IPlan, cadence: number) =>
      ride(trajectory, { cadence }, GEARED.vehicle, GEARED.entity);

    test("reads each grid knot once for every shift level", () => {
      let reads: number = 0;
      geared(
        {
          ...ROAD,
          at: (t: number): IAutoMovieMotionTrajectory.IState => {
            if (t === KNOT) ++reads;
            return ROAD.at(t);
          },
        },
        80,
      );
      assert.equal(reads, 1);
    });

    test("gives a shift landing on a grid knot that exact second", () => {
      const cadence: number = 60 * (ROAD.at(KNOT).speed / Math.sqrt(DEVELOPMENTS[0]! * DEVELOPMENTS[1]!));
      assert.equal(geared(ROAD, cadence).instants.find(({ name }) => name === "shift1")?.time, KNOT);
    });

    test("pedals within the half-step band of 80 rpm and never jumps across a shift", () => {
      const shifting = geared(ROAD, 80);
      let step: number = 1;
      for (let i: number = 1; i < DEVELOPMENTS.length; ++i) step = Math.max(step, DEVELOPMENTS[i]! / DEVELOPMENTS[i - 1]!);
      const band: number = Math.sqrt(step);
      const lowest: number = ((80 / 60) * DEVELOPMENTS[0]!) / band;
      const highest: number = (80 / 60) * DEVELOPMENTS.at(-1)! * band;
      const crank = (t: number): number => pose(shifting, ROAD, t).travels.crank!;
      let checked: number = 0;
      for (let t: number = ROAD.knots[0]! + 0.05; t < ROAD.end - 0.05; t += 0.05) {
        const speed: number = ROAD.at(t).speed;
        if (speed < lowest || speed > highest) continue;
        const h: number = 1e-4;
        const rpm: number = ((crank(t + h) - crank(t - h)) / (2 * h) / 360) * 60;
        assert.ok(rpm >= 80 / band - 1e-3 && rpm <= 80 * band + 1e-3, `${rpm} rpm at ${t}`);
        ++checked;
      }
      assert.ok(checked > 20);
      const shifts = shifting.instants.filter(({ name }) => name.startsWith("shift"));
      assert.ok(shifts.length >= 4);
      for (const { name, time } of shifts) assert.ok(Math.abs(crank(time + 1e-6) - crank(time - 1e-6)) < 1e-2, name);
    });
  });

  test("freewheels a corner leaned past the pedal strike with the outside pedal down", () => {
    const cornering = vehicleEntities.bicycle(undefined, 20);
    const bend = vehicleEntities.plan({
      start: { x: 0, z: 0, heading: 0 },
      legs: [
        { kind: "straight", length: 30 },
        { kind: "turn", radius: 12, angle: 120 },
        { kind: "straight", length: 30 },
      ],
      cruise: 7,
      acceleration: 1,
      deceleration: 1,
      transition: 6,
    });
    const corner = ride(bend, {}, cornering.vehicle, cornering.entity);
    const begins = corner.instants.find(({ name }) => name === "cornerStart");
    const ends = corner.instants.find(({ name }) => name === "cornerEnd");
    assert.ok(begins !== undefined && ends !== undefined);
    const crank = (t: number): number => pose(corner, bend, t).travels.crank!;
    const parked: number = crank(begins.time);
    // Whole turns put the right (outside) pedal down.
    assert.ok(near(parked / 360, Math.round(parked / 360), 1e-9));
    for (const share of [0.2, 0.5, 0.8]) assert.ok(near(crank(begins.time + (ends.time - begins.time) * share), parked, 1e-9));
    let reversal: number = 0;
    let last: number = crank(bend.knots[0]!);
    for (let t: number = bend.knots[0]!; t <= bend.end; t += 0.01) {
      const value: number = crank(t);
      reversal = Math.max(reversal, last - value);
      last = value;
    }
    assert.ok(reversal <= 1e-9);
  });

  describe("countersteer", () => {
    const ARC_RADIUS: number = 15;
    const T: number = 8;

    test("follows the contact path on a Bloss easement at constant speed", () => {
      const pace: number = 5;
      const entering = vehicleEntities.plan({
        start: { x: 0, z: 0, heading: 0 },
        legs: [
          { kind: "straight", length: 30 },
          { kind: "turn", radius: ARC_RADIUS, angle: 90 },
          { kind: "straight", length: 30 },
        ],
        cruise: pace,
        acceleration: 1,
        deceleration: 1,
        transition: T,
        easement: "bloss",
      });
      const plain = ride(entering);
      const leaning = ride(entering, {}, { ...BIKE.vehicle, height: 1 });
      const entry: number = 30 - T / 2;
      for (const s of [0.05, 0.2, 0.35]) {
        const t: number = entering.when(entry + s * T);
        assert.equal(entering.at(t).speed, pace);
        // The Bloss curvature and its derivatives, and the lean's.
        const kappa: number = (s * s * (3 - 2 * s)) / ARC_RADIUS;
        const rate: number = (6 * s * (1 - s)) / (ARC_RADIUS * T);
        const second: number = (6 * (1 - 2 * s)) / (ARC_RADIUS * T * T);
        const u: number = (pace ** 2 * kappa) / G;
        const u1: number = (pace ** 3 * rate) / G;
        const u2: number = (pace ** 4 * second) / G;
        const roll: number = u2 / (1 + u * u) - (2 * u * u1 * u1) / (1 + u * u) ** 2;
        const phi: number = Math.atan(u);
        assert.ok(near(pose(leaning, entering, t).travels.fork!, fork(kappa - roll / (pace * pace * Math.cos(phi)), phi), 1e-9), `at ${s}`);
      }
      const onset: number = entering.when(entry + 0.05 * T);
      assert.ok(pose(leaning, entering, onset).travels.fork! < 0);
      assert.ok(pose(plain, entering, onset).travels.fork! > 0);
      const steady: number = entering.when(30 + (ARC_RADIUS * Math.PI) / 4);
      assert.ok(near(pose(leaning, entering, steady).travels.fork!, pose(plain, entering, steady).travels.fork!, 1e-6));
    });

    test("follows the accelerating contact path on a crowned tyre", () => {
      const tyre: IAutoMovieMotionVehicle.ITyre = { crown: 0.03, height: 1 };
      const rising = vehicleEntities.plan({
        start: { x: 0, z: 0, heading: 0 },
        legs: [
          { kind: "straight", length: 12 },
          { kind: "turn", radius: ARC_RADIUS, angle: 90 },
        ],
        cruise: 8,
        acceleration: 0.5,
        deceleration: 1,
        transition: T,
        easement: "bloss",
      });
      const tyred = ride(rising, {}, { ...BIKE.vehicle, height: 1, tyre });
      // The crown-corrected lean, read from the trajectory alone.
      const lean = (t: number): number => {
        const state = rising.at(t);
        const ideal: number = Math.atan((state.speed ** 2 * state.curvature) / G);
        return ideal + Math.asin((tyre.crown * Math.sin(ideal)) / (tyre.height - tyre.crown));
      };
      const h: number = 1e-3;
      for (const s of [0.15, 0.5, 0.8]) {
        const t: number = rising.when(12 - T / 2 + s * T);
        const state = rising.at(t);
        assert.equal(state.acceleration, 0.5);
        const phi: number = lean(t);
        const roll: number = (lean(t + h) - 2 * phi + lean(t - h)) / (h * h);
        assert.ok(near(pose(tyred, rising, t).travels.fork!, fork(state.curvature - roll / (state.speed ** 2 * Math.cos(phi)), phi), 1e-5), `at ${s}`);
      }
    });
  });
});
