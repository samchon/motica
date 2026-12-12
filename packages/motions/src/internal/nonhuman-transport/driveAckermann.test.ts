import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieMotionGround,
  IAutoMovieMotionPose,
  IAutoMovieMotionTrajectory,
  IAutoMovieMotionVehicleDrive,
} from "@automovie/interface";

import { vehicleEntities } from "../test/motions/vehicleEntities";

import { driveAckermann } from "./driveAckermann";
import type { IVehicleRide } from "./vehicleRide";

type Link = vehicleEntities.CarLink;

const L: number = vehicleEntities.WHEELBASE;
const W: number = vehicleEntities.TRACK;
const RADIUS: number = vehicleEntities.RADIUS;
const RATIO: number = vehicleEntities.RATIO;
const REAR: number = L / 2;
const DEG: number = 180 / Math.PI;

/** The fixture car. */
const CAR = vehicleEntities.car();

/** A 20 m straight from rest to rest. */
const STRAIGHT: IAutoMovieMotionTrajectory.IPlan = vehicleEntities.plan({
  start: { x: 0, z: 0, heading: 0 },
  legs: [{ kind: "straight", length: 20 }],
  cruise: 5,
  acceleration: 2,
  deceleration: 2,
});

/** The arcs' radius, metres. */
const R: number = 12;

/** A quarter left arc from rest to rest, forward or backing. */
function arc(reverse: boolean): IAutoMovieMotionTrajectory.IPlan {
  return vehicleEntities.plan({
    start: { x: 0, z: 0, heading: 0 },
    legs: [{ kind: "turn", radius: R, angle: 90, ...(reverse ? { reverse } : {}) }],
    cruise: 4,
    acceleration: 2,
    deceleration: 2,
  });
}

/** The rear axle's radius about the turn centre on the arcs. */
const RR: number = Math.sqrt(R * R - REAR * REAR);

/** The car's ride, failing the test on a refusal. */
function ride(
  trajectory: IAutoMovieMotionTrajectory.IPlan,
  props: Partial<IAutoMovieMotionVehicleDrive.IProps<Link>> = {},
): IVehicleRide<Link> {
  const result = driveAckermann({ ...CAR, trajectory, ...props }, CAR.vehicle);
  assert.ok(!("success" in result), "success" in result ? result.errors[0]!.reason : "");
  return result;
}

/** The ride's pose at a time, on the trajectory's own state then. */
function pose(
  driven: IVehicleRide<Link>,
  trajectory: IAutoMovieMotionTrajectory.IPlan,
  t: number,
): IAutoMovieMotionPose<Link> {
  return driven.pose(trajectory.at(t), t);
}

/** Twenty-one times spread over a trajectory's window, its ends included. */
function sweep(trajectory: IAutoMovieMotionTrajectory.IPlan): number[] {
  const from: number = trajectory.knots[0]!;
  return Array.from({ length: 21 }, (_, i) => from + ((trajectory.end - from) * i) / 20);
}

/** Whether two numbers agree within a tolerance. */
function near(actual: number, expected: number, tolerance: number): boolean {
  return Math.abs(actual - expected) <= tolerance;
}

describe("driveAckermann", () => {
  test("holds the steering straight and rolls each wheel s / r on a straight", () => {
    const line = ride(STRAIGHT);
    for (const t of sweep(STRAIGHT)) {
      const { travels } = pose(line, STRAIGHT, t);
      assert.equal(travels.column, 0);
      assert.equal(travels.frontLeftWheel, 0);
      for (const link of ["frontLeftSpin", "rearRightSpin"] as const)
        assert.equal(travels[link], (STRAIGHT.at(t).progress / RADIUS) * DEG);
    }
  });

  test("turns the column and knuckles by the Ackermann angles through an arc", () => {
    const trajectory = arc(false);
    const { travels } = pose(ride(trajectory), trajectory, trajectory.end / 2);
    assert.ok(near(travels.column!, RATIO * Math.atan(L / RR) * DEG, 1e-9));
    // The left knuckle is the inner one in a left turn.
    assert.ok(near(travels.frontLeftWheel!, Math.atan(L / (RR - W / 2)) * DEG, 1e-9));
    assert.ok(near(travels.frontRightWheel!, Math.atan(L / (RR + W / 2)) * DEG, 1e-9));
  });

  test("rolls each wheel its own radius about the turn centre", () => {
    const trajectory = arc(false);
    const { travels } = pose(ride(trajectory), trajectory, trajectory.end);
    const distance: number = trajectory.at(trajectory.end).distance;
    for (const [link, x, z] of [
      ["frontLeftSpin", W / 2, REAR],
      ["frontRightSpin", -W / 2, REAR],
      ["rearLeftSpin", W / 2, -REAR],
      ["rearRightSpin", -W / 2, -REAR],
    ] as const)
      assert.ok(near((travels[link]! / DEG) * RADIUS, (distance * Math.hypot(RR - x, z + REAR)) / R, 1e-9), link);
  });

  test("turns the column the other way backing along the same arc", () => {
    const [forward, backward] = [arc(false), arc(true)];
    const t: number = forward.end / 2;
    assert.ok(
      near(
        pose(ride(backward), backward, t).travels.column!,
        -pose(ride(forward), forward, t).travels.column!,
        1e-9,
      ),
    );
  });

  test("refuses a bend past the lock with the least radius", () => {
    const least: number = Math.hypot(L / Math.tan((vehicleEntities.LOCK / RATIO / 180) * Math.PI), REAR);
    const refused = driveAckermann(
      {
        ...CAR,
        trajectory: vehicleEntities.plan({
          start: { x: 0, z: 0, heading: 0 },
          legs: [{ kind: "turn", radius: least * 0.9, angle: 45 }],
          cruise: 2,
          acceleration: 1,
          deceleration: 1,
        }),
      },
      CAR.vehicle,
    );
    assert.ok("success" in refused && !refused.success);
    assert.equal(refused.errors[0]!.path, "$input.trajectory.legs[0].radius");
    assert.ok(near(refused.errors[0]!.feasible?.minimum ?? 0, least, 1e-9));
  });

  test("moves the column within its rate bound through an easement", () => {
    const joined: IAutoMovieMotionTrajectory.ITrajectory = {
      start: { x: 0, z: 0, heading: 0 },
      legs: [
        { kind: "straight", length: 10 },
        { kind: "turn", radius: R, angle: 60 },
      ],
      cruise: 4,
      acceleration: 2,
      deceleration: 2,
    };
    const stepped = driveAckermann({ ...CAR, trajectory: vehicleEntities.plan(joined) }, CAR.vehicle);
    assert.ok("success" in stepped && stepped.errors[0]!.path.startsWith("$input.trajectory"));
    const trajectory = vehicleEntities.plan({ ...joined, transition: 4 });
    const eased = ride(trajectory);
    const dt: number = 1e-3;
    for (let t: number = trajectory.knots[0]!; t + dt <= trajectory.end; t += dt) {
      // d(ratio · atan(L κ))/dt ≤ ratio · L · |κ'| · v at the larger end, since
      // a step may cross a knot.
      const rate: number = Math.max(
        ...[t, t + dt].map((s: number): number => {
          const state = trajectory.at(s);
          return Math.abs(state.curvatureRate) * state.speed;
        }),
      );
      const change: number = Math.abs(
        pose(eased, trajectory, t + dt).travels.column! - pose(eased, trajectory, t).travels.column!,
      );
      assert.ok(change <= RATIO * L * rate * DEG * dt * 1.01 + 1e-9, `at ${t}`);
    }
  });

  test("presses the pedals for the gain plus the road load", () => {
    const line = ride(STRAIGHT);
    for (const t of sweep(STRAIGHT)) {
      const state = STRAIGHT.at(t);
      // SAE J1263's coast-down load while moving.
      const asked: number =
        state.acceleration + (state.speed === 0 ? 0 : 0.012 * 9.80665 + 3e-4 * state.speed ** 2);
      const { travels } = pose(line, STRAIGHT, t);
      assert.ok(near(travels.accelerator!, 0.05 * Math.min(1, Math.max(0, asked / 3)), 1e-12));
      assert.ok(near(travels.brake!, 0.05 * Math.min(1, Math.max(0, -asked / 6)), 1e-12));
    }
    const cruising = pose(line, STRAIGHT, STRAIGHT.when(10)).travels;
    assert.ok(cruising.accelerator! > 0);
    assert.equal(cruising.brake, 0);
    const standing = pose(line, STRAIGHT, STRAIGHT.end + 0.5).travels;
    assert.equal(standing.accelerator, 0);
    assert.equal(standing.brake, 0);
  });

  test("fits the body on the surface with one surface read per pose", () => {
    let reads: number = 0;
    const ground: IAutoMovieMotionGround = { height: (): number => 0.25 };
    const fitted = ride(STRAIGHT, {
      surface: (): IAutoMovieMotionGround => {
        ++reads;
        return ground;
      },
    });
    const prepared: number = reads;
    // Repeated, reversed and interleaved times.
    const times: number[] = [8, 2, 8, 5.5, 1, 8];
    for (const t of times) assert.ok(near(pose(fitted, STRAIGHT, t).root.position.y, 0.25, 1e-12));
    assert.equal(reads - prepared, times.length);
  });

  test("shares each quadrature read among all four wheels", () => {
    const trajectory = arc(false);
    // A 5-point Gauss–Legendre node of the first grid piece.
    const from: number = trajectory.knots[0]!;
    const to: number = from + (trajectory.knots[1]! - from) / 4;
    const node: number = (from + to) / 2 + ((to - from) / 2) * (-Math.sqrt(5 - 2 * Math.sqrt(10 / 7)) / 3);
    let reads: number = 0;
    let nodeReads: number = 0;
    const driven = ride({
      ...trajectory,
      at: (t: number): IAutoMovieMotionTrajectory.IState => {
        ++reads;
        if (t === node) ++nodeReads;
        return trajectory.at(t);
      },
    });
    assert.equal(nodeReads, 1);
    // A pose inside the window integrates its partial piece once for every
    // wheel, five reads; one held before the start or at the end reads none.
    // Repeated, reversed and interleaved times.
    const within = (share: number): number => from + (trajectory.end - from) * share;
    const times: [number, number][] = [
      [within(0.37), 5],
      [within(0.81), 5],
      [within(0.37), 5],
      [trajectory.end, 0],
      [from - 0.5, 0],
      [trajectory.knots[1]!, 0],
      [within(0.13), 5],
      [within(0.81), 5],
    ];
    for (const [t, expected] of times) {
      const before: number = reads;
      driven.pose(trajectory.at(t), t);
      assert.equal(reads - before, expected, `at ${t}`);
    }
  });

  test("spins each wheel and turns its clock about the turn centre on a graded bend", () => {
    const rise: number = 4;
    const grade: number = rise / ((Math.PI * R) / 2);
    const circumference: number = 2 * Math.PI * RADIUS;
    for (const reverse of [false, true]) {
      const direction: number = reverse ? -1 : 1;
      const trajectory = vehicleEntities.plan({
        start: { x: 0, z: 0, heading: 0 },
        legs: [{ kind: "turn", radius: R, angle: 90, rise, reverse }],
        cruise: 4,
        acceleration: 2,
        deceleration: 2,
        time: 3,
      });
      const driven = ride(trajectory);
      // Each wheel's path about the rear axle's turn centre, climbing the grade.
      const wheels = (
        [
          ["frontLeftSpin", W / 2, L],
          ["frontRightSpin", -W / 2, L],
          ["rearLeftSpin", W / 2, 0],
          ["rearRightSpin", -W / 2, 0],
        ] as const
      ).map(([link, x, ahead]) => ({
        link,
        cycle: driven.cycles.find(({ name }) => name === `spin:${link}`)!,
        ratio: Math.hypot(Math.hypot(RR - direction * x, ahead) / R, grade) / Math.hypot(1, grade),
      }));
      const start: number = trajectory.knots[0]!;
      const times: number[] = [start - 1, trajectory.end + 1, trajectory.end];
      for (let i: number = 1; i < trajectory.knots.length; ++i) {
        const [a, b] = [trajectory.knots[i - 1]!, trajectory.knots[i]!];
        times.push(a + (b - a) * 0.875, a, a + (b - a) * 0.125);
      }
      for (const t of times) {
        const state = trajectory.at(t);
        const { travels } = driven.pose(state, t);
        for (const { link, cycle, ratio } of wheels) {
          const turns: number = (state.distance * ratio) / circumference;
          const label: string = `${reverse ? "backing" : "forward"} ${link} at ${t}`;
          assert.ok(near(travels[link]!, direction * turns * 360, 1e-9), label);
          assert.ok(near(cycle.count(t) + cycle.phase(t), turns, 1e-12), label);
          const period: number = cycle.period(t);
          if (t >= start && t < trajectory.end && state.speed > 0)
            assert.ok(near(period, circumference / (state.speed * ratio), 1e-12), label);
          else assert.equal(period, Infinity, label);
        }
      }
    }
  });

  describe("symmetries", () => {
    /** An eased left bend between two straights. */
    const BASE: IAutoMovieMotionTrajectory.ITrajectory = {
      start: { x: 0, z: 0, heading: 0 },
      legs: [
        { kind: "straight", length: 6 },
        { kind: "turn", radius: 14, angle: 70 },
        { kind: "straight", length: 6 },
      ],
      cruise: 4,
      acceleration: 2,
      deceleration: 2,
      transition: 3,
    };
    const TRAJECTORY = vehicleEntities.plan(BASE);
    const TIMES: number[] = Array.from(
      { length: 17 },
      (_, i: number): number => TRAJECTORY.knots[0]! + (TRAJECTORY.end - TRAJECTORY.knots[0]!) * (i / 16),
    );

    /** Whether two poses' link values agree within a tolerance. */
    function sameTravels(a: IAutoMovieMotionPose<Link>, b: IAutoMovieMotionPose<Link>, tolerance: number): boolean {
      const keys = Object.keys(a.travels) as Link[];
      return (
        keys.length === Object.keys(b.travels).length &&
        keys.every((key: Link): boolean => near(a.travels[key]!, b.travels[key]!, tolerance))
      );
    }

    test("mirrors a right bend: negated steering and swapped wheels", () => {
      const right = vehicleEntities.plan({
        ...BASE,
        legs: [
          { kind: "straight", length: 6 },
          { kind: "turn", radius: 14, angle: -70 },
          { kind: "straight", length: 6 },
        ],
      });
      const [left, mirrored] = [ride(TRAJECTORY), ride(right)];
      for (const t of TIMES) {
        const a = pose(left, TRAJECTORY, t);
        const b = pose(mirrored, right, t);
        assert.ok(near(b.travels.column!, -a.travels.column!, 1e-9), `column at ${t}`);
        assert.ok(near(b.travels.frontLeftWheel!, -a.travels.frontRightWheel!, 1e-9));
        assert.ok(near(b.travels.frontRightWheel!, -a.travels.frontLeftWheel!, 1e-9));
        assert.ok(near(b.travels.rearLeftSpin!, a.travels.rearRightSpin!, 1e-9));
        assert.ok(near(b.travels.frontRightSpin!, a.travels.frontLeftSpin!, 1e-9));
        assert.ok(near(b.root.position.x, -a.root.position.x, 1e-9));
        assert.ok(near(b.root.position.z, a.root.position.z, 1e-9));
      }
    });

    test("reads the same pose 3 s later when started 3 s later", () => {
      const later = vehicleEntities.plan({ ...BASE, time: 3 });
      const [first, shifted] = [ride(TRAJECTORY), ride(later)];
      for (const t of TIMES) {
        const a = pose(first, TRAJECTORY, t);
        const b = pose(shifted, later, t + 3);
        assert.ok(sameTravels(a, b, 1e-9), `travels at ${t}`);
        for (const axis of ["x", "y", "z"] as const) assert.ok(near(a.root.position[axis], b.root.position[axis], 1e-9));
        for (const axis of ["x", "y", "z", "w"] as const) assert.ok(near(a.root.rotation[axis], b.root.rotation[axis], 1e-9));
      }
    });

    test("moves the root by the start's rigid motion and keeps the links", () => {
      const away = vehicleEntities.plan({ ...BASE, start: { x: 5, z: -2, heading: 40 } });
      const [here, there] = [ride(TRAJECTORY), ride(away)];
      const t0: number = TRAJECTORY.knots[0]!;
      const from = pose(here, TRAJECTORY, t0).root;
      const to = pose(there, away, t0).root;
      // The rigid motion that takes the first start to the second.
      const turn = AutoMovieEngineQuaternion.multiply(to.rotation, AutoMovieEngineQuaternion.inverse(from.rotation));
      const turned = AutoMovieEngineQuaternion.rotateVector(turn, from.position);
      const shift = { x: to.position.x - turned.x, y: to.position.y - turned.y, z: to.position.z - turned.z };
      for (const t of TIMES) {
        const a = pose(here, TRAJECTORY, t);
        const b = pose(there, away, t);
        const moved = AutoMovieEngineQuaternion.rotateVector(turn, a.root.position);
        const rotation = AutoMovieEngineQuaternion.multiply(turn, a.root.rotation);
        for (const axis of ["x", "y", "z"] as const)
          assert.ok(near(b.root.position[axis], shift[axis] + moved[axis], 1e-9), `position at ${t}`);
        // q and −q are the same turn.
        const sign: number = Math.sign(
          b.root.rotation.x * rotation.x + b.root.rotation.y * rotation.y + b.root.rotation.z * rotation.z + b.root.rotation.w * rotation.w,
        );
        for (const axis of ["x", "y", "z", "w"] as const)
          assert.ok(near(b.root.rotation[axis], sign * rotation[axis], 1e-9), `rotation at ${t}`);
        assert.ok(sameTravels(a, b, 1e-9));
      }
    });

    test("reads bit-identical poses from two plans in any order", () => {
      const [first, again] = [ride(TRAJECTORY), ride(TRAJECTORY)];
      const sequential: string[] = TIMES.map((t: number): string => JSON.stringify(pose(first, TRAJECTORY, t)));
      // Reversed, then shuffled repeats.
      for (const i of [...TIMES.keys()].reverse().concat([3, 0, 9, 3]))
        assert.equal(JSON.stringify(pose(again, TRAJECTORY, TIMES[i]!)), sequential[i]);
    });
  });

  describe("suspension", () => {
    /** A critically damped body at 1.5 Hz in every mode. */
    const SPRUNG = vehicleEntities.car({
      pitch: { frequency: 1.5, damping: 1, gradient: 2 },
      roll: { frequency: 1.5, damping: 1, gradient: 4 },
      heave: { frequency: 1.5, damping: 1 },
    });
    const G: number = 9.80665;

    /** The sprung car's ride, failing the test on a refusal. */
    function sprung(trajectory: IAutoMovieMotionTrajectory.IPlan): IVehicleRide<Link> {
      const result = driveAckermann({ ...SPRUNG, trajectory }, SPRUNG.vehicle);
      assert.ok(!("success" in result));
      return result;
    }

    /** The body's pitch (positive nose down) and roll (positive right) off its placement, degrees. */
    function attitude(
      driven: IVehicleRide<Link>,
      trajectory: IAutoMovieMotionTrajectory.IPlan,
      t: number,
    ): { pitch: number; roll: number } {
      const offset = AutoMovieEngineQuaternion.multiply(
        AutoMovieEngineQuaternion.inverse(trajectory.at(t).placement.rotation),
        pose(driven, trajectory, t).root.rotation,
      );
      const forward = AutoMovieEngineQuaternion.rotateVector(offset, { x: 0, y: 0, z: 1 });
      const up = AutoMovieEngineQuaternion.rotateVector(offset, { x: 0, y: 1, z: 0 });
      return { pitch: Math.atan2(-forward.y, forward.z) * DEG, roll: Math.atan2(-up.x, up.y) * DEG };
    }

    /** 120 m: speeding up at 2, cruising at 10 and braking at 4 m/s². */
    const LONG: IAutoMovieMotionTrajectory.IPlan = vehicleEntities.plan({
      start: { x: 0, z: 0, heading: 0 },
      legs: [{ kind: "straight", length: 120 }],
      cruise: 10,
      acceleration: 2,
      deceleration: 4,
    });

    test("dives under braking, squats speeding up and rides level cruising", () => {
      const driven = sprung(LONG);
      // Settled braking pitches by the gradient times b / g, within 1 %.
      assert.ok(near(attitude(driven, LONG, LONG.end - 0.05).pitch, (2 * 4) / G, (0.01 * 8) / G));
      assert.ok(attitude(driven, LONG, LONG.knots[0]! + 2).pitch < 0);
      const cruising = attitude(driven, LONG, LONG.when(60));
      assert.ok(near(cruising.pitch, 0, 1e-6) && near(cruising.roll, 0, 1e-9));
    });

    test("rolls out of a left arc by the gradient times v² / (g R)", () => {
      const R30: number = 30;
      const trajectory = vehicleEntities.plan({
        start: { x: 0, z: 0, heading: 0 },
        legs: [{ kind: "turn", radius: R30, angle: 180 }],
        cruise: 6,
        acceleration: 3,
        deceleration: 3,
      });
      const steady: number = (4 * 36) / (G * R30);
      assert.ok(near(attitude(sprung(trajectory), trajectory, trajectory.when(trajectory.length / 2)).roll, steady, 0.01 * steady));
    });

    test("never settles and has no closed root", () => {
      const driven = sprung(LONG);
      assert.equal(driven.settles, false);
      assert.equal(driven.analytic, false);
    });
  });

  describe("slides", () => {
    /** A steady 2 m/s straight. */
    const course: IAutoMovieMotionTrajectory.IPlan = vehicleEntities.plan({
      start: { x: 0, z: 0, heading: 0 },
      legs: [{ kind: "straight", length: 20 }],
      cruise: 2,
      startSpeed: 2,
      endSpeed: 2,
    });

    /** A 10-degree slide from 4 m to 12 m. */
    const slip: IAutoMovieMotionVehicleDrive.ISlip = {
      from: 4,
      to: 12,
      angle: 10,
      ramp: 2,
      friction: 1,
      peak: 15,
      front: 1,
    };

    /** The pose at a course distance under the slips. */
    function at(slips: IAutoMovieMotionVehicleDrive.ISlip[], distance: number): IAutoMovieMotionPose<Link> {
      return pose(ride(course, { slips }), course, course.when(distance));
    }

    test("yaws the chassis by the slip angle and countersteers it", () => {
      const frame = at([{ ...slip, handbrake: true }], 8);
      assert.ok(near(frame.root.rotation.y, Math.sin(Math.PI / 36), 1e-10));
      assert.ok(near(frame.travels.column!, -10 * RATIO, 1e-9));
    });

    test("poses an aligned slide as the plain drive", () => {
      const t: number = course.when(8);
      assert.deepEqual(
        pose(ride(course, { slips: [{ ...slip, angle: 0 }] }), course, t),
        pose(ride(course), course, t),
      );
    });

    test("locks the rear wheels over a handbraked slide and rolls them after", () => {
      for (const slips of [[{ ...slip, handbrake: true }], [{ ...slip, angle: 0, handbrake: true }]]) {
        const exit: number = at(slips, 12).travels.rearRightSpin!;
        assert.ok(near(at(slips, 4).travels.rearRightSpin!, exit, 1e-8));
        assert.ok(at(slips, 14).travels.rearRightSpin! > exit);
      }
    });

    test("keeps a drifting rear wheel rolling past a locked one", () => {
      assert.ok(at([slip], 8).travels.rearRightSpin! > at([{ ...slip, handbrake: true }], 8).travels.rearRightSpin!);
    });

    test("holds a straight skid's column at zero", () => {
      assert.equal(at([{ ...slip, angle: 0, handbrake: true }], 8).travels.column, 0);
    });
  });
});
