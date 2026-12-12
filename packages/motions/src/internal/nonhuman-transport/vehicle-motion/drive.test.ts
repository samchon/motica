import { nclose, qclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionEntityPlan, IAutoMovieMotionGround, IAutoMovieMotionPose, IAutoMovieMotionTrajectory, IAutoMovieMotionVehicleDrive, IAutoMovieMotionCycle, IAutoMovieRigidTransform, IAutoMovieVector3, IAutoMovieQuaternion, IAutoMovieVehicle, IAutoMovieArticulatedRig, IAutoMovieEntity, IAutoMovieJoint, IAutoMovieTransform, IAutoMovieVehicleTracked, IAutoMovieMotionVehicle } from "@automovie/interface";
import { vehicleEntities } from "../../test/motions/vehicleEntities";
import { drive as vehicleDrive } from "./drive";
import { AutoMovieEngineQuaternion, AutoMovieEngineEntity, AutoMovieEngineFilmTolerance, AutoMovieEngineGravity } from "@automovie/engine";
import { ocean as waveOcean } from "../../nonhuman-propulsion/wave-motion/ocean";
import type { AutoMovieMotionVehicle } from "../../../entity/AutoMovieMotionVehicle";
import { imprint as vehicleImprint } from "./imprint";

/** Assert a condition, naming the check. */
function predicate(title: string, condition: boolean): void {
  assert.ok(condition, title);
}

/** Assert deep equality, naming the check. */
function equals<T>(title: string, actual: T, expected: T): void {
  assert.deepEqual(actual, expected, title);
}

/**
 * `vehicleDrive` steers and rolls an Ackermann car by the
 * closed forms of its geometry, refuses what the car cannot follow, and keeps
 * its steering continuous through eased joins (G12).
 *
 * Scenarios:
 *
 * 1. On a straight the column and the knuckles stay at 0, and every wheel's spin
 *    is the trajectory's progress over the radius in degrees, bit for bit (`θ = s /
 *    r`).
 * 2. Through a left arc of radius `R`, the column is `ratio · atan(L / R_r)` with
 *    `R_r = sqrt(R² − rear²)`, the inner (left) knuckle `atan(L / (R_r − w/2))`
 *    and the outer `atan(L / (R_r + w/2))`.
 * 3. After the arc each wheel has rolled the trajectory's distance times its own
 *    radius about the turn centre `(R_r, −rear)` over `R`: `hypot(R_r − x, z +
 *    rear) / R`. Both roll tracks of all four wheels share each trajectory
 *    quadrature sample.
 * 4. Backing along the same arc turns the column the other way.
 * 5. An arc tighter than the lock allows is refused at its radius field, the least
 *    radius `hypot(L / tan(lock / ratio), rear)` as the feasible minimum.
 * 6. A straight joined to an arc at speed is refused at the step; with a
 *    transition easement the column moves continuously, no 1 ms change above
 *    its rate bound `ratio · L · κ' · v` in degrees times the step.
 * 7. The driver asks for the gain plus the road load `R = 0.012 g + 3e-4 v²` while
 *    moving: the accelerator presses `(a + R) / 3` of its travel, the brake
 *    `−(a + R) / 6`, each held in [0, 1]; so cruising holds the accelerator
 *    partly pressed, and both are released at rest.
 * 8. The body and the struts share one ground read per sampled pose.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the car's column, knuckles, wheels and pedals and the seven behaviours: straight, arc, roll, reverse, lock, easement and road load.
 * @evidence contracts/development/testing.md#behavioral-verification Drives real trajectories through `vehicleDrive` and reads only the planned link values and refusals.
 * @evidence contracts/development/testing.md#independent-expectations The Ackermann angles, each wheel's roll about the turn centre, the least radius and the road load come from the car's geometry and SAE J1263; a swapped knuckle, a slipping wheel or a stepped column fails them.
 */
describe("entity vehicle ackermann", () => {
  test("vehicleDrive steers and rolls an Ackermann car by the", () => {
    const { entity, vehicle } = vehicleEntities.car();
    const L: number = vehicleEntities.WHEELBASE;
    const w: number = vehicleEntities.TRACK;
    const r: number = vehicleEntities.RADIUS;
    const rear: number = L / 2;
    const DEG: number = 180 / Math.PI;

    // 1. A straight.
    const straight: IAutoMovieMotionTrajectory.IPlan = vehicleEntities.plan({
      start: { x: 0, z: 0, heading: 0 },
      legs: [{ kind: "straight", length: 20 }],
      cruise: 5,
      acceleration: 2,
      deceleration: 2,
    });
    const line: IAutoMovieMotionEntityPlan = drive({
      entity,
      vehicle,
      trajectory: straight,
    });
    for (const seconds of sweep(straight)) {
      const pose: IAutoMovieMotionPose = line.pose(seconds);
      const progress: number = straight.at(seconds).progress;
      equals(`column straight ${seconds}`, pose.travels.column, 0);
      equals(
        `knuckle straight ${seconds}`,
        pose.travels.frontLeftWheel,
        0,
      );
      for (const link of ["frontLeftSpin", "rearRightSpin"] as const)
        equals(
          `spin is s / r at ${seconds} (${link})`,
          pose.travels[link],
          (progress / r) * DEG,
        );
    }

    // 2 and 3. A left arc from rest.
    const R: number = 12;
    const arcTrajectory: IAutoMovieMotionTrajectory.IPlan = vehicleEntities.plan({
      start: { x: 0, z: 0, heading: 0 },
      legs: [{ kind: "turn", radius: R, angle: 90 }],
      cruise: 4,
      acceleration: 2,
      deceleration: 2,
    });
    const from: number = arcTrajectory.knots[0]!;
    const to: number = from + (arcTrajectory.knots[1]! - from) / 4;
    const abscissa: number = -Math.sqrt(5 - 2 * Math.sqrt(10 / 7)) / 3;
    const sample: number = (from + to) / 2 + ((to - from) / 2) * abscissa;
    let reads: number = 0;
    const arc: IAutoMovieMotionEntityPlan = drive({
      entity,
      vehicle,
      trajectory: {
        ...arcTrajectory,
        at: (seconds: number): IAutoMovieMotionTrajectory.IState => {
          if (seconds === sample) ++reads;
          return arcTrajectory.at(seconds);
        },
      },
    });
    equals("one trajectory sample across wheel rolls", reads, 1);
    const Rr: number = Math.sqrt(R * R - rear * rear);
    const middle: number = arcTrajectory.end / 2;
    const turning: IAutoMovieMotionPose = arc.pose(middle);
    predicate(
      "column is ratio times the bicycle angle",
      nclose(
        turning.travels.column!,
        vehicleEntities.RATIO * Math.atan(L / Rr) * DEG,
        1e-9,
      ),
    );
    predicate(
      "inner knuckle",
      nclose(
        turning.travels.frontLeftWheel!,
        Math.atan(L / (Rr - w / 2)) * DEG,
        1e-9,
      ),
    );
    predicate(
      "outer knuckle",
      nclose(
        turning.travels.frontRightWheel!,
        Math.atan(L / (Rr + w / 2)) * DEG,
        1e-9,
      ),
    );
    const end: IAutoMovieMotionPose = arc.pose(arcTrajectory.end);
    const distance: number = arcTrajectory.at(arcTrajectory.end).distance;
    for (const [link, x, z] of [
      ["frontLeftSpin", w / 2, rear],
      ["frontRightSpin", -w / 2, rear],
      ["rearLeftSpin", w / 2, -rear],
      ["rearRightSpin", -w / 2, -rear],
    ] as const)
      predicate(
        `${link} rolls its own radius`,
        nclose(
          (end.travels[link]! / DEG) * r,
          (distance * Math.hypot(Rr - x, z + rear)) / R,
          1e-9,
        ),
      );

    // 4. Backing along the same arc.
    const back: IAutoMovieMotionEntityPlan = drive({
      entity,
      vehicle,
      trajectory: vehicleEntities.plan({
        start: { x: 0, z: 0, heading: 0 },
        legs: [{ kind: "turn", radius: R, angle: 90, reverse: true }],
        cruise: 4,
        acceleration: 2,
        deceleration: 2,
      }),
    });
    predicate(
      "reversing turns the column the other way",
      nclose(back.pose(middle).travels.column!, -turning.travels.column!, 1e-9),
    );

    // 5. Tighter than the lock.
    const least: number = Math.hypot(
      L /
        Math.tan((vehicleEntities.LOCK / vehicleEntities.RATIO / 180) * Math.PI),
      rear,
    );
    const tight: IAutoMovieMotionVehicleDrive.IResult =
      vehicleDrive({
        entity,
        vehicle,
        trajectory: vehicleEntities.plan({
          start: { x: 0, z: 0, heading: 0 },
          legs: [{ kind: "turn", radius: least * 0.9, angle: 45 }],
          cruise: 2,
          acceleration: 1,
          deceleration: 1,
        }),
      });
    predicate(
      "a bend past the lock is refused with the least radius",
      !tight.success &&
        tight.errors[0]!.path === "$input.trajectory.legs[0].radius" &&
        tight.errors[0]!.feasible !== null &&
        nclose(tight.errors[0]!.feasible.minimum!, least, 1e-9),
    );

    // 6. A curvature step at speed, then eased.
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
    const stepped: IAutoMovieMotionVehicleDrive.IResult =
      vehicleDrive({
        entity,
        vehicle,
        trajectory: vehicleEntities.plan(joined),
      });
    predicate(
      "a curvature step at speed is refused",
      !stepped.success && stepped.errors[0]!.path.startsWith("$input.trajectory"),
    );
    const easedTrajectory: IAutoMovieMotionTrajectory.IPlan = vehicleEntities.plan(
      {
        ...joined,
        transition: 4,
      },
    );
    const eased: IAutoMovieMotionEntityPlan = drive({
      entity,
      vehicle,
      trajectory: easedTrajectory,
    });
    const dt: number = 1e-3;
    let worst: number = 0;
    for (
      let t: number = easedTrajectory.knots[0]!;
      t + dt <= easedTrajectory.end;
      t += dt
    ) {
      // The column's rate bound, d(ratio atan(L κ / c))/dt ≤ ratio L |κ'| v,
      // at the larger of the step's two ends, since a step may cross a knot.
      const rates: number[] = [t, t + dt].map((s: number): number => {
        const state: IAutoMovieMotionTrajectory.IState = easedTrajectory.at(s);
        return Math.abs(state.curvatureRate) * state.speed;
      });
      const bound: number =
        vehicleEntities.RATIO * L * Math.max(...rates) * DEG * dt;
      const change: number = Math.abs(
        eased.pose(t + dt).travels.column! - eased.pose(t).travels.column!,
      );
      worst = Math.max(worst, change - bound * 1.01 - 1e-9);
    }
    predicate("the eased column moves continuously", worst <= 0);

    // 7. Pedals.
    for (const seconds of sweep(straight)) {
      const state: IAutoMovieMotionTrajectory.IState = straight.at(seconds);
      const load: number =
        state.speed === 0 ? 0 : 0.012 * 9.80665 + 3e-4 * state.speed ** 2;
      const asked: number = state.acceleration + load;
      const pose: IAutoMovieMotionPose = line.pose(seconds);
      predicate(
        `pedals at ${seconds}`,
        nclose(
          pose.travels.accelerator!,
          0.05 * Math.min(1, Math.max(0, asked / 3)),
        ) &&
          nclose(
            pose.travels.brake!,
            0.05 * Math.min(1, Math.max(0, -asked / 6)),
          ),
      );
    }
    const cruise: number = straight.when(10);
    predicate(
      "cruising holds the accelerator partly pressed",
      line.pose(cruise).travels.accelerator! > 0 &&
        line.pose(cruise).travels.brake === 0,
    );
    predicate(
      "both pedals are released at rest",
      line.pose(straight.end + 0.5).travels.accelerator === 0 &&
        line.pose(straight.end + 0.5).travels.brake === 0,
    );

    let surfaceReads: number = 0;
    const surface: IAutoMovieMotionGround = { height: (): number => 0.25 };
    const fitted: IAutoMovieMotionEntityPlan = drive({
      entity,
      vehicle,
      trajectory: straight,
      surface: (): IAutoMovieMotionGround => {
        ++surfaceReads;
        return surface;
      },
    });
    const expectedReads: number = surfaceReads + 1;
    const surfacePose: IAutoMovieMotionPose = fitted.pose(cruise);
    equals("one surface per sample", surfaceReads, expectedReads);
    predicate(
      "the car follows the raised surface",
      nclose(surfacePose.root.position.y, 0.25, 1e-12),
    );
  });


  /* Plan a ride, failing the case on a refusal. */
  function drive(
    props: IAutoMovieMotionVehicleDrive.IProps<vehicleEntities.CarLink>,
  ): IAutoMovieMotionEntityPlan<vehicleEntities.CarLink> {
    const result: IAutoMovieMotionVehicleDrive.IResult<vehicleEntities.CarLink> =
      vehicleDrive(props);
    if (!result.success)
      throw new Error(`the ride is refused: ${result.errors[0]!.path}: ${result.errors[0]!.reason}`);
    return result.value;
  }

  /* Twenty seconds spread over a trajectory's window, its ends included. */
  function sweep(trajectory: IAutoMovieMotionTrajectory.IPlan): number[] {
    const from: number = trajectory.knots[0]!;
    return Array.from(
      { length: 21 },
      (_: unknown, i: number): number =>
        from + ((trajectory.end - from) * i) / 20,
    );
  }
});

/**
 * `vehicleDrive` rows a hull through World Rowing's stroke
 * cycle at a stroke rate its speed sets, and floats it on its surface.
 *
 * Scenarios:
 *
 * 1. Each whole stroke of distance is a `catch<k>` instant, where the oars are at
 *    the catch angle with the blades at the surface.
 * 2. Halfway through the drive, at the rhythm's share `0.0084 r + 0.251` of the
 *    stroke with `r = 60 v / 3` held in [26, 36.5], the oars are halfway
 *    through the arc with the blades at working depth (lift 0).
 * 3. The stroke cycle has turned once per stroke of distance.
 * 4. On a level surface 0.2 m up, the hull's sample points' centroid floats at
 *    that height, level, and its root has no closed-form rate.
 * 5. Through the drive the blade is covered (lift 0) and square wherever the sweep
 *    lies between the catch slip and the release slip; halfway through the
 *    recovery it is clear and feathered flat; at each catch it is square.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the hull's stroke cycle, catches, rhythm, slips and feathering, and its float on a surface.
 * @evidence contracts/development/testing.md#behavioral-verification Rows real trajectories through `vehicleDrive` and reads only the oar link values, the root, the cycle and the instants.
 * @evidence contracts/development/testing.md#independent-expectations The catch at each whole stroke, the drive share `0.0084 r + 0.251` and the surface height come from World Rowing's cycle and Kleshnev's rhythm; a blade out of the water on the drive or square on the recovery fails them.
 */
describe("entity vehicle hull", () => {
  test("vehicleDrive steers and rolls an Ackermann car by the closed forms of its geometry, refuses what the car cannot follow, and keeps its steering continuous through eased joins (G12)", () => {
    const { entity, vehicle } = vehicleEntities.boat();
    const trajectory: IAutoMovieMotionTrajectory.IPlan = vehicleEntities.plan({
      start: { x: 0, z: 0, heading: 0 },
      legs: [{ kind: "straight", length: 31 }],
      cruise: 2,
      acceleration: 1,
      deceleration: 1,
    });
    const ride: IAutoMovieMotionEntityPlan = drive({
      entity,
      vehicle,
      trajectory,
    });

    // 1. The catches.
    const catches: IAutoMovieMotionEntityPlan.IInstant[] = ride.instants.filter(
      (instant: IAutoMovieMotionEntityPlan.IInstant): boolean =>
        instant.name.startsWith("catch"),
    );
    equals("one catch per stroke", catches.length, 10);
    catches.forEach(
      (instant: IAutoMovieMotionEntityPlan.IInstant, i: number): void => {
        equals(
          `catch ${i + 1} name`,
          instant.name,
          `catch${i + 1}`,
        );
        predicate(
          `catch ${i + 1} at its distance`,
          nclose(trajectory.at(instant.time).distance, 3 * (i + 1), 1e-6),
        );
        const travels: IAutoMovieMotionPose<vehicleEntities.BoatLink>["travels"] =
          ride.pose(instant.time).travels;
        predicate(
          `oars at the catch ${i + 1}`,
          nclose(travels.leftOarlock!, 62, 1e-4) &&
            nclose(travels.rightOar!, 5, 1e-4),
        );
      },
    );

    // 2. Halfway through a cruising drive.
    const rate: number = Math.min(Math.max((60 * 2) / 3, 26), 36.5);
    const share: number = 0.0084 * rate + 0.251;
    const halfway: number = trajectory.when(12 + 3 * (share / 2));
    const middle: IAutoMovieMotionPose<vehicleEntities.BoatLink>["travels"] =
      ride.pose(halfway).travels;
    predicate(
      "halfway through the drive",
      nclose(middle.leftOarlock!, 62 - 92 / 2, 1e-6) &&
        nclose(middle.leftOar!, 0, 1e-6),
    );

    // 5. Blade work through a cruising stroke.
    for (let p: number = 0; p < 1; p += 0.01) {
      const travels: IAutoMovieMotionPose<vehicleEntities.BoatLink>["travels"] =
        ride.pose(trajectory.when(12 + 3 * p)).travels;
      const sweep: number = travels.leftOarlock!;
      if (p < share && sweep <= 62 - 8 && sweep >= -30 + 15)
        predicate(
          `blade covered and square at ${p.toFixed(2)}`,
          nclose(travels.leftOar!, 0, 1e-9) && travels.leftBlade === 0,
        );
    }
    const recovering: IAutoMovieMotionPose<vehicleEntities.BoatLink>["travels"] =
      ride.pose(trajectory.when(12 + 3 * (share + (1 - share) / 2))).travels;
    predicate(
      "clear and feathered halfway through the recovery",
      nclose(recovering.rightOar!, 12, 1e-9) &&
        nclose(recovering.rightBlade!, 90, 1e-9),
    );
    for (const instant of catches)
      predicate(
        `square at ${instant.name}`,
        nclose(ride.pose(instant.time).travels.leftBlade!, 0, 1e-3),
      );

    // 3. The stroke cycle.
    const stroke: IAutoMovieMotionCycle = ride.cycles.find(
      (cycle: IAutoMovieMotionCycle): boolean => cycle.name === "stroke",
    )!;
    equals("ten strokes", stroke.count(trajectory.end), 10);

    // 4. Floating on a level surface.
    const surface: IAutoMovieMotionGround = { height: (): number => 0.2 };
    const floating: IAutoMovieMotionEntityPlan = drive({
      entity,
      vehicle,
      trajectory,
      surface: (): IAutoMovieMotionGround => surface,
    });
    const root: IAutoMovieRigidTransform = floating.pose(halfway).root;
    predicate(
      "floats level at the surface",
      nclose(root.position.y, 0.2, 1e-9) &&
        nclose(Math.abs(root.rotation.w), 1, 1e-9),
    );
    equals(
      "a floated root has no closed rate",
      floating.rate(halfway),
      null,
    );
  });


  /* Plan a ride, failing the case on a refusal. */
  function drive(
    props: IAutoMovieMotionVehicleDrive.IProps<vehicleEntities.BoatLink>,
  ): IAutoMovieMotionEntityPlan<vehicleEntities.BoatLink> {
    const result: IAutoMovieMotionVehicleDrive.IResult<vehicleEntities.BoatLink> =
      vehicleDrive(props);
    if (!result.success)
      throw new Error(`the ride is refused: ${result.errors[0]!.path}: ${result.errors[0]!.reason}`);
    return result.value;
  }
});

/**
 * Fit a moving hull to the water at its bow and stern on the film clock.
 *
 * Scenarios:
 * 1. On a longitudinal wave the boat starts bow down, rises level between
 *    two equal supports, then pitches bow up as the wave overtakes it.
 * 2. Visiting the same frame out of order returns the same support pose, and
 *    finite reads outside the plan hold its first and final fitted pose.
 * 3. A hull with no supports is refused, and a nonfinite read throws.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the moving wave, pitch reversal, replay and support boundaries.
 * @evidence contracts/development/testing.md#behavioral-verification Passes the public ocean ground reader to the public vehicle drive and samples the placed hull root.
 * @evidence contracts/development/testing.md#independent-expectations Deep-water dispersion sets the encounter times. The mean of the analytic bow and stern heights and the direction joining them give the hull translation and pitch.
 */
describe("entity vehicle hull wave longitudinal", () => {
  test("fit a moving hull to the water at its bow and stern on the film clock", () => {
    const level: number = 2;
    const amplitude: number = 0.4;
    const wavelength: number = 12;
    const speed: number = 1;
    const halfHull: number = 1.5;
    const quarter: number = Math.PI / 4;
    const wavenumber: number = (2 * Math.PI) / wavelength;
    const frequency: number = Math.sqrt(9.80665 * wavenumber);
    const start: number = quarter / frequency;
    const encounterQuarter: number = quarter / (frequency - wavenumber * speed);
    const ocean = waveOcean({
      type: "gerstner",
      level,
      waves: [
        {
          amplitude,
          length: wavelength,
          steepness: 0,
          direction: { x: 0, y: 0, z: 1 },
          phase: 90,
        },
      ],
    });
    if (!ocean.success) throw new Error(ocean.errors.map(({ reason }) => reason).join("\n"));

    const { entity, vehicle } = vehicleEntities.boat();
    const trajectory = vehicleEntities.plan({
      time: start,
      start: { x: 0, z: 0, heading: 0 },
      legs: [{ kind: "straight", length: 10 }],
      cruise: speed,
      startSpeed: speed,
      endSpeed: speed,
    });
    const surface = ocean.value.ground;
    const ride = vehicleDrive({
      entity,
      vehicle,
      trajectory,
      surface,
    });
    if (!ride.success) throw new Error(ride.errors[0]!.reason);

    for (const step of [2, 0, 1, 2]) {
      const second: number = start + step * encounterQuarter;
      const centre: number = speed * step * encounterQuarter;
      const phase: number = quarter * (1 - step);
      const bow: number = level + amplitude * Math.cos(phase + quarter);
      const stern: number = level + amplitude * Math.cos(phase - quarter);
      const rise: number = bow - stern;
      const span: number = 2 * halfHull;
      const pitchedSpan: number = Math.hypot(rise, span);
      const root: IAutoMovieRigidTransform = ride.value.pose(second).root;
      const forward: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
        root.rotation,
        { x: 0, y: 0, z: 1 },
      );
      predicate(
        `hull centroid and fore-aft pitch at ${second} s`,
        vclose(root.position, { x: 0, y: (bow + stern) / 2, z: centre }, 1e-9) &&
          vclose(forward, { x: 0, y: rise / pitchedSpan, z: span / pitchedSpan }, 1e-9),
      );
    }

    const unsupported = vehicleDrive({
      entity,
      vehicle: { ...vehicle, samples: [] },
      trajectory,
      surface,
    });
    predicate(
      "a hull without support points refuses the fit",
      !unsupported.success && unsupported.errors[0]!.path === "$input.vehicle.samples",
    );
    assert.throws(() => ride.value.pose(Infinity), RangeError);

    const endpointReads = [
      [ride.value.start, ride.value.start / 2],
      [ride.value.end, ride.value.end + start / 2],
    ] as const;
    const misses = endpointReads.flatMap(([boundary, outside]) => {
      const held: IAutoMovieRigidTransform = ride.value.pose(boundary).root;
      const sampled: IAutoMovieRigidTransform = ride.value.pose(outside).root;
      return vclose(sampled.position, held.position, 1e-9) &&
        qclose(sampled.rotation, held.rotation, 1e-9)
        ? []
        : [{ boundary, outside, held, sampled }];
    });
    assert.deepEqual(misses, [], "the hull holds both fitted endpoint poses");
  });
});

/**
 * A vehicle's ride commutes with the symmetries of its trajectory: a mirror, a
 * shift in time and a rigid motion of the start; and it is bitwise
 * deterministic.
 *
 * Scenarios:
 *
 * 1. Mirror: the same trajectory turning right instead of left negates the column,
 *    swaps the knuckles with their signs flipped, and keeps every wheel's roll
 *    with left and right swapped.
 * 2. Time shift: the same trajectory started 3 s later reads the same pose 3 s later.
 * 3. Rigid motion: the same trajectory from another start point and heading gives the
 *    same link values, and a root moved by the one rigid motion that takes the
 *    first start placement to the second.
 * 4. Determinism: two plans from the same input read the same values, bit for bit,
 *    in sequential and in shuffled, repeated order.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the three symmetries of a trajectory and the determinism they rest on.
 * @evidence contracts/development/testing.md#behavioral-verification Drives pairs of real trajectories through `vehicleDrive` and compares only their planned poses.
 * @evidence contracts/development/testing.md#independent-expectations Each expectation is the other plan's value under the symmetry, never a value the law computed for itself; a handed rule, a clock read or an order dependence fails them.
 */
describe("entity vehicle metamorphic", () => {
  test("fit a moving hull to the water at its bow and stern on the film clock", () => {
    const base: IAutoMovieMotionTrajectory.ITrajectory = {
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
    const trajectory: IAutoMovieMotionTrajectory.IPlan = vehicleEntities.plan(
      base,
    );
    const ride: IAutoMovieMotionEntityPlan = drive(trajectory);
    const seconds: number[] = Array.from(
      { length: 17 },
      (_: unknown, i: number): number =>
        trajectory.knots[0]! + (trajectory.end - trajectory.knots[0]!) * (i / 16),
    );

    // 1. Mirror.
    const mirrored: IAutoMovieMotionEntityPlan = drive(
      vehicleEntities.plan({
        ...base,
        legs: [
          { kind: "straight", length: 6 },
          { kind: "turn", radius: 14, angle: -70 },
          { kind: "straight", length: 6 },
        ],
      }),
    );
    for (const t of seconds) {
      const a: IAutoMovieMotionPose = ride.pose(t);
      const b: IAutoMovieMotionPose = mirrored.pose(t);
      predicate(
        `mirror at ${t}`,
        nclose(b.travels.column!, -a.travels.column!, 1e-9) &&
          nclose(b.travels.frontLeftWheel!, -a.travels.frontRightWheel!, 1e-9) &&
          nclose(b.travels.frontRightWheel!, -a.travels.frontLeftWheel!, 1e-9) &&
          nclose(b.travels.rearLeftSpin!, a.travels.rearRightSpin!, 1e-9) &&
          nclose(b.travels.frontRightSpin!, a.travels.frontLeftSpin!, 1e-9) &&
          nclose(b.root.position.x, -a.root.position.x, 1e-9) &&
          nclose(b.root.position.z, a.root.position.z, 1e-9),
      );
    }

    // 2. Time shift.
    const shifted: IAutoMovieMotionEntityPlan = drive(
      vehicleEntities.plan({ ...base, time: 3 }),
    );
    for (const t of seconds)
      predicate(
        `time shift at ${t}`,
        same(shifted.pose(t + 3), ride.pose(t), 1e-9),
      );

    // 3. Rigid motion.
    const moved: IAutoMovieMotionEntityPlan = drive(
      vehicleEntities.plan({ ...base, start: { x: 5, z: -2, heading: 40 } }),
    );
    const t0: number = trajectory.knots[0]!;
    const motion: IAutoMovieRigidTransform = between(
      ride.pose(t0).root,
      moved.pose(t0).root,
    );
    for (const t of seconds) {
      const a: IAutoMovieMotionPose = ride.pose(t);
      const b: IAutoMovieMotionPose = moved.pose(t);
      const expected: IAutoMovieRigidTransform = apply(motion, a.root);
      predicate(
        `rigid motion at ${t}`,
        vclose(b.root.position, expected.position, 1e-9) &&
          qclose(b.root.rotation, expected.rotation, 1e-9) &&
          sameTravels(a, b, 1e-9),
      );
    }

    // 4. Determinism.
    const again: IAutoMovieMotionEntityPlan = drive(trajectory);
    const sequential: string[] = seconds.map((t: number): string =>
      JSON.stringify(ride.pose(t)),
    );
    const shuffled: number[] = [...seconds.keys()].reverse().concat([3, 0, 9, 3]);
    for (const i of shuffled)
      equals(
        `bitwise at ${seconds[i]}`,
        JSON.stringify(again.pose(seconds[i]!)),
        sequential[i],
      );
  });


  /* Plan a car's ride, failing the case on a refusal. */
  function drive(
    trajectory: IAutoMovieMotionTrajectory.IPlan,
  ): IAutoMovieMotionEntityPlan<vehicleEntities.CarLink> {
    const { entity, vehicle } = vehicleEntities.car();
    const result: IAutoMovieMotionVehicleDrive.IResult<vehicleEntities.CarLink> =
      vehicleDrive({ entity, vehicle, trajectory });
    if (!result.success)
      throw new Error(`the ride is refused: ${result.errors[0]!.path}: ${result.errors[0]!.reason}`);
    return result.value;
  }

  /* Whether two poses agree within a tolerance. */
  function same(
    a: IAutoMovieMotionPose,
    b: IAutoMovieMotionPose,
    eps: number,
  ): boolean {
    return (
      vclose(a.root.position, b.root.position, eps) &&
      qclose(a.root.rotation, b.root.rotation, eps) &&
      sameTravels(a, b, eps)
    );
  }

  /* Whether two poses' link values agree within a tolerance. */
  function sameTravels(
    a: IAutoMovieMotionPose,
    b: IAutoMovieMotionPose,
    eps: number,
  ): boolean {
    const keys: string[] = Object.keys(a.travels);
    return (
      keys.length === Object.keys(b.travels).length &&
      keys.every((key: string): boolean =>
        nclose(
          (a.travels as Record<string, number>)[key]!,
          (b.travels as Record<string, number>)[key]!,
          eps,
        ),
      )
    );
  }

  /* The rigid motion that takes one placement to another. */
  function between(
    from: IAutoMovieRigidTransform,
    to: IAutoMovieRigidTransform,
  ): IAutoMovieRigidTransform {
    const rotation: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
      to.rotation,
      AutoMovieEngineQuaternion.inverse(from.rotation),
    );
    const turned: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      rotation,
      from.position,
    );
    return {
      rotation,
      position: {
        x: to.position.x - turned.x,
        y: to.position.y - turned.y,
        z: to.position.z - turned.z,
      },
    };
  }

  /* A rigid motion applied to a placement. */
  function apply(
    motion: IAutoMovieRigidTransform,
    placement: IAutoMovieRigidTransform,
  ): IAutoMovieRigidTransform {
    const turned: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      motion.rotation,
      placement.position,
    );
    return {
      position: {
        x: motion.position.x + turned.x,
        y: motion.position.y + turned.y,
        z: motion.position.z + turned.z,
      },
      rotation: AutoMovieEngineQuaternion.multiply(
        motion.rotation,
        placement.rotation,
      ),
    };
  }
});

/**
 * A later car bears on a released tyre rut in the earlier drive's history.
 *
 * Scenarios:
 * 1. At two film seconds the left tyres bear in the 12 mm rut and the right
 *    tyres bear on the road. The chassis and displayed axles roll with them.
 * 2. The car levels after leaving the rut and on the rigid control road.
 *    Replaying a rut frame leaves the original drive pose read count at one.
 * 3. A later drive with no tyre supports refuses the fit.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the prior released contact, later support pose, rigid comparison, replay and refusal.
 * @evidence contracts/development/testing.md#behavioral-verification Passes the public imprint history to the public vehicle drive and measures its placed wheels through the entity reader.
 * @evidence contracts/development/testing.md#independent-expectations Pressure over the authored rectangle sets the rut depth. The four support heights independently give the mean root height, across-track axle direction and lowest tread heights.
 */
describe("entity vehicle settled rut", () => {
  test("a later car bears on a released tyre rut in the earlier drive's history", () => {
    type Link = vehicleEntities.CarLink;
    const { entity, vehicle } = vehicleEntities.car();
    const ground: IAutoMovieMotionGround = { height: (): number => 0 };
    const halfTrack: number = vehicleEntities.TRACK / 2;
    const halfWheelbase: number = vehicleEntities.WHEELBASE / 2;
    const earlier = vehicleDrive({
      entity,
      vehicle,
      trajectory: vehicleEntities.plan({
        start: { x: 0, z: 0.75 + halfWheelbase, heading: 0 },
        legs: [{ kind: "straight", length: 6 }],
        cruise: 2,
        startSpeed: 2,
        endSpeed: 2,
        time: 2,
      }),
    });
    if (!earlier.success) throw new Error(earlier.errors[0]!.reason);
    let earlierPoseReads: number = 0;
    const imprint: AutoMovieMotionVehicle.IImprint<Link> = {
      plan: {
        ...earlier.value,
        pose(t: number): IAutoMovieMotionPose<Link> {
          ++earlierPoseReads;
          return earlier.value.pose(t);
        },
      },
      vehicle,
      ground,
      material: {
        compliance: 0.00001,
        depth: 0.02,
        compression: 1,
        repose: 45,
        spacing: 0.25,
      },
      contacts: [
        {
          wheel: "rearLeftSpin",
          start: 2,
          end: 4.25,
          load: 6000,
          outline: [
            { x: 0.25, y: 0, z: 0.5 },
            { x: 1.25, y: 0, z: 0.5 },
            { x: 1.25, y: 0, z: 5.5 },
            { x: 0.25, y: 0, z: 5.5 },
          ],
        },
      ],
    };
    const rut = vehicleImprint(imprint);
    if (!rut.success) throw new Error(`${rut.errors[0]!.path}: ${rut.errors[0]!.fix}`);
    const rigid = vehicleImprint({
      ...imprint,
      material: { ...imprint.material, compliance: 0 },
    });
    if (!rigid.success) throw new Error(`${rigid.errors[0]!.path}: ${rigid.errors[0]!.fix}`);

    // 6000 N over 5 square metres at 10 micrometres per pascal.
    const depth: number = 0.012;
    predicate(
      "the prior track retains its depth after release",
      rut.value.sunk(0)(4.25) === 0 &&
        nclose(rut.value.at(10).height(halfTrack, 3), -depth, 1e-12),
    );

    const sprung = vehicleEntities.car({
      pitch: { frequency: 1.5, damping: 1, gradient: 2 },
      roll: { frequency: 1.5, damping: 1, gradient: 4 },
      heave: { frequency: 1.5, damping: 1 },
    });
    const following = {
      entity: { ...sprung.entity, id: "following-car" },
      vehicle: sprung.vehicle,
      trajectory: vehicleEntities.plan({
        start: { x: 0, z: 3, heading: 0 },
        legs: [{ kind: "straight", length: 5 }],
        cruise: 2,
        startSpeed: 2,
        endSpeed: 2,
        time: 10,
      }),
      surface: rut.value.at,
    };
    const bearing = vehicleDrive(following);
    if (!bearing.success) throw new Error(bearing.errors[0]!.reason);
    const level = vehicleDrive({
      ...following,
      surface: rigid.value.at,
    });
    if (!level.success) throw new Error(level.errors[0]!.reason);

    const wheels = [
      "frontLeftSpin",
      "rearLeftSpin",
      "frontRightSpin",
      "rearRightSpin",
    ] as const;
    const place = AutoMovieEngineEntity.prepare(following.entity).links!(wheels);
    check("first rut read", bearing.value, 10.25, 3.5, depth);
    check("after the exit", bearing.value, 12, 7, 0);
    check("earlier rut read", bearing.value, 10, 3, depth);
    check("replayed rut read", bearing.value, 10.25, 3.5, depth);
    check("rigid road", level.value, 10.25, 3.5, 0);

    const unsupported = vehicleDrive({
      ...following,
      vehicle: { ...following.vehicle, wheels: [] },
    });
    predicate(
      "the rutted road cannot carry a car with no tyre supports",
      !unsupported.success && unsupported.errors[0]!.path === "$input.vehicle.samples",
    );
    equals(
      "the original press reads its drive once",
      earlierPoseReads,
      1,
    );

    function check(
      caseName: string,
      plan: IAutoMovieMotionEntityPlan<Link>,
      t: number,
      z: number,
      sink: number,
    ): void {
      const pose: IAutoMovieMotionPose<Link> = plan.pose(t);
      predicate(
        `${caseName} chassis follows the mean support height`,
        vclose(pose.root.position, { x: 0, y: -sink / 2, z }, 1e-10),
      );
      const span: number = Math.hypot(2 * halfTrack, sink);
      const across: IAutoMovieVector3 = {
        x: (2 * halfTrack) / span,
        y: -sink / span,
        z: 0,
      };
      const frames = place(pose);
      for (const [i, wheel] of wheels.entries()) {
        const frame = frames[wheel]!;
        const axle: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
          frame.rotation,
          { x: 1, y: 0, z: 0 },
        );
        const treadY: number =
          frame.position.y - vehicleEntities.RADIUS * Math.hypot(axle.x, axle.z);
        predicate(
          `${caseName} ${wheel} axle and tread match the road`,
          vclose(axle, across, 1e-10) &&
            nclose(treadY, i < 2 ? -sink : 0, AutoMovieEngineFilmTolerance.RIGID),
        );
      }
    }
  });
});

/**
 * A sprung car body pitches under braking and acceleration and rolls out of a
 * turn about its trajectory placement, by the engine's damped oscillator under the
 * chassis's acceleration (G14).
 *
 * Scenarios:
 *
 * 1. Braking at `b` long enough for the critically damped pitch to settle, the
 *    body pitches nose down to its gradient times `b / g` within 1 %.
 * 2. Speeding up, the body pitches nose up (squats).
 * 3. Cruising a straight, the body neither pitches nor rolls.
 * 4. Cruising a left arc at `v`, the body rolls to the right by its roll gradient
 *    times `v² / (g R)` within 1 %, once settled.
 * 5. A sprung plan never settles exactly, so it ends at infinity, and its root has
 *    no closed-form rate.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the sprung body's pitch under braking and squat, its roll in a turn, the still cruise and the unsettled end.
 * @evidence contracts/development/testing.md#behavioral-verification Drives real trajectories through `vehicleDrive` and reads only the planned root, its rate and the plan's end.
 * @evidence contracts/development/testing.md#independent-expectations The settled pitch `gradient · b / g` and roll `gradient · v² / (g R)` come from the suspension's gradients; a body pitching the wrong way or rolling into the turn fails them.
 */
describe("entity vehicle suspension", () => {
  test("a later car bears on a released tyre rut in the earlier drive's history", () => {
    const suspension: IAutoMovieVehicle.ISuspension = {
      pitch: { frequency: 1.5, damping: 1, gradient: 2 },
      roll: { frequency: 1.5, damping: 1, gradient: 4 },
      heave: { frequency: 1.5, damping: 1 },
    };
    const { entity, vehicle } = vehicleEntities.car(suspension);
    const g: number = AutoMovieEngineGravity.STANDARD;

    // 1 to 3. A straight: speed up at 2, cruise at 10, brake at 4.
    const straight: IAutoMovieMotionTrajectory.IPlan = vehicleEntities.plan({
      start: { x: 0, z: 0, heading: 0 },
      legs: [{ kind: "straight", length: 120 }],
      cruise: 10,
      acceleration: 2,
      deceleration: 4,
    });
    const ride: IAutoMovieMotionEntityPlan = drive({
      entity,
      vehicle,
      trajectory: straight,
    });
    const stop: number = straight.end;
    const braking: number = stop - 0.05;
    predicate(
      "braking pitches nose down to the gradient",
      nclose(pitch(ride, straight, braking), (2 * 4) / g, (0.01 * 8) / g),
    );
    predicate(
      "speeding up squats",
      pitch(ride, straight, straight.knots[0]! + 2) < 0,
    );
    const cruising: number = straight.when(60);
    predicate(
      "cruising is level",
      nclose(pitch(ride, straight, cruising), 0, 1e-6) &&
        nclose(roll(ride, straight, cruising), 0, 1e-9),
    );

    // 4. A left arc at 6 m/s.
    const R: number = 30;
    const arc: IAutoMovieMotionTrajectory.IPlan = vehicleEntities.plan({
      start: { x: 0, z: 0, heading: 0 },
      legs: [{ kind: "turn", radius: R, angle: 180 }],
      cruise: 6,
      acceleration: 3,
      deceleration: 3,
    });
    const turning: IAutoMovieMotionEntityPlan = drive({
      entity,
      vehicle,
      trajectory: arc,
    });
    const settled: number = arc.when(arc.length / 2);
    const steady: number = (4 * 36) / (g * R);
    predicate(
      "a left turn rolls the body to the right",
      nclose(roll(turning, arc, settled), steady, 0.01 * steady),
    );

    // 5. The plan's window and rate.
    equals("a sprung plan never settles", ride.end, Infinity);
    equals(
      "a sprung root has no closed rate",
      ride.rate(cruising),
      null,
    );
  });


  /* Plan a ride, failing the case on a refusal. */
  function drive(
    props: IAutoMovieMotionVehicleDrive.IProps<vehicleEntities.CarLink>,
  ): IAutoMovieMotionEntityPlan<vehicleEntities.CarLink> {
    const result: IAutoMovieMotionVehicleDrive.IResult<vehicleEntities.CarLink> =
      vehicleDrive(props);
    if (!result.success)
      throw new Error(`the ride is refused: ${result.errors[0]!.path}: ${result.errors[0]!.reason}`);
    return result.value;
  }

  /* The body's turn from its trajectory placement at a second. */
  function offset(
    ride: IAutoMovieMotionEntityPlan,
    trajectory: IAutoMovieMotionTrajectory.IPlan,
    seconds: number,
  ): IAutoMovieQuaternion {
    return AutoMovieEngineQuaternion.multiply(
      AutoMovieEngineQuaternion.inverse(trajectory.at(seconds).placement.rotation),
      ride.pose(seconds).root.rotation,
    );
  }

  /* The body's pitch at a second, degrees, positive nose down. */
  function pitch(
    ride: IAutoMovieMotionEntityPlan,
    trajectory: IAutoMovieMotionTrajectory.IPlan,
    seconds: number,
  ): number {
    const forward: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      offset(ride, trajectory, seconds),
      { x: 0, y: 0, z: 1 },
    );
    return (Math.atan2(-forward.y, forward.z) * 180) / Math.PI;
  }

  /* The body's roll at a second, degrees, positive to the right. */
  function roll(
    ride: IAutoMovieMotionEntityPlan,
    trajectory: IAutoMovieMotionTrajectory.IPlan,
    seconds: number,
  ): number {
    const up: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      offset(ride, trajectory, seconds),
      { x: 0, y: 1, z: 0 },
    );
    return (Math.atan2(-up.x, up.y) * 180) / Math.PI;
  }
});

/**
 * Drive a small tracked camera carrier through public vehicle and entity
 * playback. Its rectangular belt has two shoes, two one-metre vertical sides and
 * two two-metre horizontal sides.
 *
 * Scenarios:
 *
 * 1. The shoes start at their authored stations, wind forward over the top
 *    and hold a ground shoe fixed while the chassis passes above it.
 * 2. Reversing winds both shoes backward. Advancing a full loop reaches the
 *    starting material frame, independent of playback read order.
 * 3. On a level bend the wheels turn by the inside and outside arc lengths,
 *    and the displayed shoes occupy different stations on their belts.
 * 4. The root retains the authored height and orientation. A fixed shoe
 *    receives a refusal at the exact entrance field.
 * 5. The two belts share the root read and five quadrature reads. At held
 *    endpoints both belts use the prepared data and the root read alone.
 * 6. A turn tighter than half the belt spacing winds the inside belt backward
 *    while its cycle counts the positive distance covered.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the displayed geometry, track direction, bend distances, seeking and refusal.
 * @evidence contracts/development/testing.md#behavioral-verification Drives prepared trajectories through the public vehicle and articulated entity paths.
 * @evidence contracts/development/testing.md#independent-expectations Uses the six-metre loop, a fixed ground point and the separate signed and covered arc lengths as geometric oracles.
 */
describe("entity vehicle tracked", () => {
  test("drive a small tracked camera carrier through public vehicle and entity", () => {
    const { entity, vehicle }: IFixture = fixture();
    const placed: IAutoMovieEntity.IPrepared = AutoMovieEngineEntity.prepare(
      entity,
    );
    const route: Omit<IAutoMovieMotionTrajectory.ITrajectory, "legs"> = {
      start: { x: 0, z: 0, heading: 0 },
      time: 2,
      cruise: 2,
      acceleration: 2,
      deceleration: 2,
    };
    const straight: IAutoMovieMotionTrajectory.IPlan = vehicleEntities.plan({
      ...route,
      legs: [{ kind: "straight", length: 7 }],
    });
    const forward: IAutoMovieMotionEntityPlan = drive(straight);
    const first = placed.pose(forward.pose(forward.start)).links;
    predicate(
      "rest shoe stations",
      vclose(first.leftUpper!.position, { x: 1, y: 1, z: -1 }) &&
        vclose(first.leftLower!.position, { x: 1, y: 0, z: 1 }) &&
        vclose(first.rightUpper!.position, { x: -1, y: 1, z: -1 }) &&
        vclose(first.rightLower!.position, { x: -1, y: 0, z: 1 }),
    );
    const half: number = straight.when(0.5);
    const rolled = placed.pose(forward.pose(half)).links;
    predicate(
      "upper travels ahead and lower shoe holds the ground",
      vclose(rolled.leftUpper!.position, { x: 1, y: 1, z: 0 }) &&
        vclose(rolled.rightUpper!.position, { x: -1, y: 1, z: 0 }) &&
        vclose(rolled.leftLower!.position, first.leftLower!.position) &&
        vclose(rolled.rightLower!.position, first.rightLower!.position),
    );
    const corner: IAutoMovieRigidTransform = local(
      forward,
      straight.when(2.25),
      "leftUpper",
    );
    predicate(
      "shoe winds down around the leading corner",
      vclose(corner.position, { x: 1, y: 0.75, z: 1 }) &&
        vclose(AutoMovieEngineQuaternion.rotateVector(corner.rotation, FORWARD), {
          x: 0,
          y: -1,
          z: 0,
        }),
    );
    const unwrapped: IAutoMovieRigidTransform = local(forward, half, "leftUpper");
    const wrapped: IAutoMovieRigidTransform = local(
      forward,
      straight.when(6.5),
      "leftUpper",
    );
    predicate(
      "a whole belt loop returns the shoe to the same material frame",
      vclose(wrapped.position, unwrapped.position) &&
        qclose(wrapped.rotation, unwrapped.rotation),
    );
    const pose: IAutoMovieMotionPose = forward.pose(half);
    forward.pose(forward.end);
    forward.pose(forward.start - 1);
    equals("reverse seek", forward.pose(half), pose);

    const backing: IAutoMovieMotionTrajectory.IPlan = vehicleEntities.plan({
      ...route,
      legs: [{ kind: "straight", length: 3, reverse: true }],
    });
    const reverse: IAutoMovieMotionEntityPlan = drive(backing);
    const before: IAutoMovieRigidTransform = local(
      reverse,
      backing.when(0.5),
      "leftUpper",
    );
    predicate(
      "reverse travel winds the shoe onto the rear vertical",
      vclose(before.position, { x: 1, y: 0.5, z: -1 }) &&
        nclose(reverse.pose(backing.when(0.5)).travels.leftSpin!, -180 / Math.PI),
    );

    const arc: IAutoMovieMotionTrajectory.IPlan = vehicleEntities.plan({
      ...route,
      legs: [{ kind: "turn", angle: 90, radius: 2 }],
    });
    let reads: number = 0;
    const bend: IAutoMovieMotionEntityPlan = drive({
      ...arc,
      at(t: number): IAutoMovieMotionTrajectory.IState {
        ++reads;
        return arc.at(t);
      },
    });
    const start: number = arc.knots[0]!;
    const partial: number = start + (arc.knots[1]! - start) / 8;
    for (const [t, expected] of [
      [partial, 6],
      [bend.end + 1, 1],
      [start - 1, 1],
      [partial, 6],
    ] as const) {
      reads = 0;
      bend.pose(t);
      equals("shared belt reads at " + t, reads, expected);
    }
    const moving: IAutoMovieMotionPose = bend.pose(partial);
    const degrees: number = (arc.at(partial).distance * 180) / Math.PI;
    predicate(
      "partial bend applies each belt's own arc before the prefix ends",
      nclose(moving.travels.leftSpin!, degrees) &&
        nclose(moving.travels.rightSpin!, (-3 * degrees) / 2),
    );
    const end: IAutoMovieMotionPose = bend.pose(bend.end);
    const leftRun: number = Math.PI / 2;
    const rightRun: number = (3 * Math.PI) / 2;
    const leftCycle: IAutoMovieMotionCycle = bend.cycles.find(
      ({ name }: IAutoMovieMotionCycle): boolean => name === "spin:leftSpin",
    )!;
    const rightCycle: IAutoMovieMotionCycle = bend.cycles.find(
      ({ name }: IAutoMovieMotionCycle): boolean => name === "spin:rightSpin",
    )!;
    predicate(
      "wheel cycle phase counts the travel of its own belt",
      nclose(leftCycle.phase(bend.end), 0.5) &&
        nclose(rightCycle.phase(bend.end), 0.75),
    );
    predicate(
      "one belt travel drives both the shoe and its wheel radius",
      nclose(end.travels.leftSpin!, 180) &&
        nclose(end.travels.rightSpin!, -270) &&
        vclose(local(bend, bend.end, "leftUpper").position, {
          x: 1,
          y: 1,
          z: leftRun - 1,
        }) &&
        vclose(local(bend, bend.end, "rightUpper").position, {
          x: -1,
          y: 0,
          z: 4 - rightRun,
        }),
    );
    predicate(
      "the authored radius and heading place the chassis",
      vclose(end.root.position, { x: 2, y: 0, z: 2 }) &&
        vclose(AutoMovieEngineQuaternion.rotateVector(end.root.rotation, FORWARD), X),
    );

    const tight: IAutoMovieMotionEntityPlan = drive(
      vehicleEntities.plan({
        ...route,
        legs: [{ kind: "turn", angle: 90, radius: 0.5 }],
      }),
    );
    const tightCycle: IAutoMovieMotionCycle = tight.cycles.find(
      ({ name }: IAutoMovieMotionCycle): boolean => name === "spin:leftSpin",
    )!;
    predicate(
      "the inside belt rolls backward but covers a quarter wheel turn",
      nclose(tight.pose(tight.end).travels.leftSpin!, -90) &&
        nclose(tightCycle.phase(tight.end), 0.25),
    );

    const slope: IAutoMovieMotionEntityPlan = drive(
      vehicleEntities.plan({
        ...route,
        legs: [{ kind: "straight", length: 3, rise: 1 }],
      }),
    );
    const climbed: IAutoMovieRigidTransform = slope.pose(slope.end).root;
    predicate(
      "the authored rise places and pitches the chassis",
      vclose(climbed.position, { x: 0, y: 1, z: 3 }) &&
        vclose(AutoMovieEngineQuaternion.rotateVector(climbed.rotation, FORWARD), {
          x: 0,
          y: 1 / Math.sqrt(10),
          z: 3 / Math.sqrt(10),
        }),
    );
    const refused = vehicleDrive({
      entity,
      trajectory: straight,
      vehicle: {
        ...vehicle,
        belts: [{ ...vehicle.belts[0], shoes: ["body"] }, vehicle.belts[1]],
      },
    });
    predicate(
      "fixed shoe refusal at its authored field",
      !refused.success && refused.errors[0]!.path === "$input.vehicle.belts[0].shoes[0]",
    );

    function drive(
      trajectory: IAutoMovieMotionTrajectory.IPlan,
    ): IAutoMovieMotionEntityPlan {
      const result = vehicleDrive({
        trajectory,
        entity,
        vehicle,
      });
      if (!result.success) throw new Error(result.errors[0]!.path + ": " + result.errors[0]!.reason);
      return result.value;
    }
    function local(
      plan: IAutoMovieMotionEntityPlan,
      t: number,
      link: string,
    ): IAutoMovieRigidTransform {
      return placed.pose({
        ...plan.pose(t),
        root: { position: ORIGIN.translation, rotation: ORIGIN.rotation },
      }).links[link]!;
    }
  });


  interface IFixture {
    entity: IAutoMovieEntity;
    vehicle: IAutoMovieVehicleTracked;
  }

  function fixture(): IFixture {
    const bones: IAutoMovieArticulatedRig.IBone[] = [
      { bone: "body", parent: null, rest: ORIGIN, joint: { type: "fixed" } },
    ];
    const slide = (axis: IAutoMovieVector3): IAutoMovieJoint => ({
      type: "prismatic",
      axis,
      limit: { type: "range", min: -2, max: 2 },
    });
    const belt = (side: string, x: number): IAutoMovieVehicleTracked.IBelt => {
      const axis: IAutoMovieVector3 = { x, y: 0, z: 0 };
      const spin: IAutoMovieJoint = { type: "continuous", axis };
      bones.push({
        bone: side + "Spin",
        parent: "body",
        rest: at(x, 0.5, 0),
        joint: spin,
      });
      const shoes: string[] = [side + "Upper", side + "Lower"];
      for (const [i, shoe] of shoes.entries()) {
        const rest: IAutoMovieTransform = i === 0 ? at(x, 1, -1) : at(x, 0, 1);
        if (i !== 0) rest.rotation = { x: 1, y: 0, z: 0, w: 0 };
        bones.push(
          { bone: shoe + "Y", parent: "body", rest: ORIGIN, joint: slide(Y) },
          {
            bone: shoe + "Z",
            parent: shoe + "Y",
            rest: ORIGIN,
            joint: slide(FORWARD),
          },
          { bone: shoe, parent: shoe + "Z", rest, joint: spin },
        );
      }
      return {
        shoes,
        path: [
          { x, y: 1, z: -1 },
          { x, y: 1, z: 1 },
          { x, y: 0, z: 1 },
          { x, y: 0, z: -1 },
        ],
      };
    };
    const belts = [belt("left", 1), belt("right", -1)] as const;
    return {
      entity: {
        id: "camera-crawler",
        profile: null,
        rig: { id: "camera-crawler-rig", bones },
        bodies: [],
        sites: [],
        slots: [],
        effectors: [],
      },
      vehicle: {
        type: "tracked",
        rear: 0,
        track: 2,
        belts,
        wheels: [
          { spin: "leftSpin", radius: 0.5 },
          { spin: "rightSpin", radius: 1 },
        ],
      },
    };
  }

  function at(x: number, y: number, z: number): IAutoMovieTransform {
    return {
      translation: { x, y, z },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      scale: { x: 1, y: 1, z: 1 },
    };
  }

  const ORIGIN: IAutoMovieTransform = at(0, 0, 0);
  const X: IAutoMovieVector3 = { x: 1, y: 0, z: 0 };
  const Y: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };
  const FORWARD: IAutoMovieVector3 = { x: 0, y: 0, z: 1 };
});

/**
 * `vehicleDrive` leans a single-track vehicle into its turns at
 * the steady balance, steers its fork by the caster-corrected kinematic angle,
 * and turns its crank by the driven wheel's roll over the gear's development.
 *
 * Scenarios:
 *
 * 1. Cruising a left arc of radius `R` at `v`, the root's up leans toward its left
 *    by `φ = atan(v² / (g R))` (knife-edge tyre).
 * 2. The fork turns `atan(L κ cos φ / cos ε)`.
 * 3. The rear wheel, under the root, rolls the trajectory's distance, and the front
 *    wheel `hypot(1, L κ)` times it through the steady arc.
 * 4. The crank is `360 s / (2π r · 34 / 17)` degrees; each top dead centre instant
 *    falls where the crank reaches a multiple of 180 degrees, the left arm's at
 *    whole turns, and the crank cycle has turned that many halves. The crank
 *    shares the root read and partial quadrature with the wheels.
 * 5. Through a coast the crank holds its value at the coast's start, resumes from
 *    that value, and reads no fixed coast boundaries while sampling.
 * 6. A reversed leg under a chain is refused at the leg's `reverse`.
 * 7. A bend too tight for the lean limit at the cruising speed is refused at its
 *    radius, with `v² / (g tan 50°)` as the least radius.
 * 8. With five gears, the rider pedals at a cadence within the half-step band of
 *    the preferred 80 rpm whenever the wheel is fast enough for the top gear's
 *    band and slow enough for the bottom one's, shifts at `shift<k>`, and the
 *    crank never jumps across a shift. The shift levels share one read per
 *    grid knot, and a shift landing at the knot uses its exact second.
 * 9. Leaned past a 20 degree strike angle in a left bend, the rider stops
 *    pedalling: the crank stands still from `cornerStart` to `cornerEnd` with
 *    the right (outside) pedal down, a whole number of turns, and it never
 *    turns backward while reaching it.
 * 10. With its centre of mass 1 m up, cruising into a left bend on a Bloss
 *     easement, the fork follows the contact path `κ − h φ'' / (v² cos φ)` with
 *     `φ = atan(u)`, `u = v² κ / g`, `φ'' = u'' / (1 + u²) − 2 u u'² / (1 +
 *     u²)²`, `u' = v³ κ' / g` and `u'' = v⁴ κ'' / g` at constant speed: it
 *     turns right just after the easement begins (the countersteer), where the
 *     fork without a height turns left, and on the steady arc it is the fork
 *     without a height.
 * 11. Speeding up through a Bloss easement on a tyre of 3 cm crown, the fork
 *     follows the contact path whose roll acceleration is the central
 *     difference of the crown-corrected lean `atan(u) + asin(c sin atan(u))`
 *     read from the trajectory, within 1e-5 degrees.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the single-track vehicle's lean, fork, wheels, crank, coasts, gears, cornering stop and countersteer, and the reverse and lean refusals.
 * @evidence contracts/development/testing.md#behavioral-verification Rides real trajectories through `vehicleDrive` and reads only the planned root, link values, cycles, instants and refusals.
 * @evidence contracts/development/testing.md#independent-expectations The lean `atan(v² / (g R))`, the fork angle, the gear's development, the cadence band and the countersteer's closed form come from single-track dynamics; a fork turning the wrong way at the easement's start or a crank jumping at a shift fails them.
 */
describe("entity vehicle two wheel", () => {
  test("drive a small tracked camera carrier through public vehicle and entity playback", () => {
    const { entity, vehicle } = vehicleEntities.bicycle();
    const g: number = AutoMovieEngineGravity.STANDARD;
    const DEG: number = 180 / Math.PI;
    const R: number = 20;
    const v: number = 5;
    const kappa: number = 1 / R;
    const trajectory: IAutoMovieMotionTrajectory.IPlan = vehicleEntities.plan({
      start: { x: 0, z: 0, heading: 0 },
      legs: [{ kind: "turn", radius: R, angle: 180 }],
      cruise: v,
      acceleration: 2,
      deceleration: 2,
    });
    let reads: number = 0;
    const ride: IAutoMovieMotionEntityPlan = drive({
      entity,
      vehicle,
      trajectory: {
        ...trajectory,
        at(t: number): IAutoMovieMotionTrajectory.IState {
          ++reads;
          return trajectory.at(t);
        },
      },
    });
    const start: number = trajectory.knots[0]!;
    const partial: number = start + (trajectory.knots[1]! - start) / 8;
    for (const [t, expected] of [
      [partial, 6],
      [ride.end + 1, 1],
      [start - 1, 1],
      [partial, 6],
    ] as const) {
      reads = 0;
      ride.pose(t);
      equals(
        "shared wheel and crank reads at " + t,
        reads,
        expected,
      );
    }
    const cruising: number[] = [0.35, 0.5, 0.65].map(
      (share: number): number => trajectory.knots[0]! + (trajectory.end - trajectory.knots[0]!) * share,
    );
    const phi: number = Math.atan((v * v) / (g * R));
    for (const seconds of cruising) {
      const state: IAutoMovieMotionTrajectory.IState = trajectory.at(seconds);
      equals(`cruising at ${seconds}`, state.speed, v);
      const root: IAutoMovieRigidTransform = ride.pose(seconds).root;
      const up: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
        root.rotation,
        Y,
      );
      const left: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
        state.placement.rotation,
        X,
      );
      // 1. The lean toward the left.
      predicate(
        `lean equilibrium at ${seconds}`,
        nclose(Math.asin(dot(up, left)), phi, 1e-9),
      );
      // 2. The fork.
      predicate(
        `fork at ${seconds}`,
        nclose(
          ride.pose(seconds).travels.fork!,
          Math.atan(
            (vehicleEntities.BICYCLE_WHEELBASE * kappa * Math.cos(phi)) /
              Math.cos((vehicleEntities.CASTER / 180) * Math.PI),
          ) * DEG,
          1e-9,
        ),
      );
    }

    // 3. The wheels' rolls.
    const r: number = vehicleEntities.RADIUS;
    const [early, late] = [cruising[0]!, cruising[2]!];
    const run: number = trajectory.at(late).distance - trajectory.at(early).distance;
    function rolled(link: "frontSpin" | "rearSpin"): number {
      return (
        ((ride.pose(late).travels[link]! - ride.pose(early).travels[link]!) /
          DEG) *
        r
      );
    }
    predicate(
      "rear wheel rolls the distance",
      nclose(rolled("rearSpin"), run, 1e-9),
    );
    predicate(
      "front wheel rolls its own path",
      nclose(
        rolled("frontSpin"),
        run * Math.hypot(1, vehicleEntities.BICYCLE_WHEELBASE * kappa),
        1e-9,
      ),
    );

    // 4. The crank and its top dead centres.
    const development: number = 2 * Math.PI * r * (34 / 17);
    for (const seconds of cruising)
      predicate(
        `crank at ${seconds}`,
        nclose(
          ride.pose(seconds).travels.crank!,
          (360 * trajectory.at(seconds).progress) / development,
          1e-9,
        ),
      );
    const crank: IAutoMovieMotionCycle = ride.cycles.find(
      (cycle: IAutoMovieMotionCycle): boolean => cycle.name === "crank",
    )!;
    const centres: IAutoMovieMotionEntityPlan.IInstant[] = ride.instants.filter(
      (instant: IAutoMovieMotionEntityPlan.IInstant): boolean =>
        instant.name.endsWith("TopDeadCentre"),
    );
    equals(
      "one top dead centre per half development",
      centres.length,
      Math.floor((2 * trajectory.length) / development),
    );
    centres.forEach(
      (instant: IAutoMovieMotionEntityPlan.IInstant, i: number): void => {
        const k: number = i + 1;
        equals(
          `centre ${k} names its arm`,
          instant.name,
          k % 2 === 0 ? "leftTopDeadCentre" : "rightTopDeadCentre",
        );
        predicate(
          `crank at centre ${k}`,
          nclose(ride.pose(instant.time).travels.crank!, 180 * k, 1e-6),
        );
        predicate(
          `crank cycle at centre ${k}`,
          nclose(
            crank.count(instant.time) + crank.phase(instant.time),
            k / 2,
            1e-6,
          ),
        );
      },
    );

    // 5. A coast.
    const coastStart: number = trajectory.when(20);
    const coastEnd: number = trajectory.when(30);
    let boundaryReads: number = 0;
    const coasting: IAutoMovieMotionEntityPlan = drive({
      entity,
      vehicle,
      trajectory: {
        ...trajectory,
        at: (seconds: number): IAutoMovieMotionTrajectory.IState => {
          if (seconds === coastStart || seconds === coastEnd) ++boundaryReads;
          return trajectory.at(seconds);
        },
      },
      coasts: [{ from: 20, to: 30 }],
    });
    const held: number = coasting.pose(coastStart).travels.crank!;
    boundaryReads = 0;
    for (const metres of [21, 25, 29.9])
      predicate(
        `crank holds through the coast at ${metres} m`,
        nclose(coasting.pose(trajectory.when(metres)).travels.crank!, held, 1e-9),
      );
    predicate(
      "crank resumes from its parked angle after covering a metre",
      nclose(
        coasting.pose(trajectory.when(31)).travels.crank!,
        held + 360 / development,
        1e-9,
      ),
    );
    equals(
      "sampling reuses coast boundary rolls",
      boundaryReads,
      0,
    );

    // 6. A reversed leg.
    const backward: IAutoMovieMotionVehicleDrive.IResult =
      vehicleDrive({
        entity,
        vehicle,
        trajectory: vehicleEntities.plan({
          start: { x: 0, z: 0, heading: 0 },
          legs: [{ kind: "straight", length: 5, reverse: true }],
          cruise: 1,
          acceleration: 1,
          deceleration: 1,
        }),
      });
    predicate(
      "a reversed leg under a chain is refused",
      !backward.success && backward.errors[0]!.path === "$input.trajectory.legs[0].reverse",
    );

    // 7. Too tight for the lean limit.
    const tight: IAutoMovieMotionVehicleDrive.IResult =
      vehicleDrive({
        entity,
        vehicle,
        trajectory: vehicleEntities.plan({
          start: { x: 0, z: 0, heading: 0 },
          legs: [{ kind: "turn", radius: 3, angle: 90 }],
          cruise: 8,
          acceleration: 4,
          deceleration: 4,
        }),
      });
    predicate(
      "a bend past the lean limit is refused with the least radius",
      !tight.success &&
        tight.errors[0]!.path === "$input.trajectory.legs[0].radius" &&
        tight.errors[0]!.feasible !== null &&
        nclose(
          tight.errors[0]!.feasible.minimum!,
          64 / (g * Math.tan((50 / 180) * Math.PI)),
          1e-9,
        ),
    );

    // 8. Gears.
    const gears: IAutoMovieVehicle.IGear[] = [
      { chainring: 34, sprocket: 28 },
      { chainring: 34, sprocket: 21 },
      { chainring: 34, sprocket: 17 },
      { chainring: 50, sprocket: 17 },
      { chainring: 50, sprocket: 13 },
    ];
    const geared: ReturnType<typeof vehicleEntities.bicycle> =
      vehicleEntities.bicycle(gears);
    const road: IAutoMovieMotionTrajectory.IPlan = vehicleEntities.plan({
      start: { x: 0, z: 0, heading: 0 },
      legs: [{ kind: "straight", length: 120 }],
      cruise: 9,
      acceleration: 0.8,
      deceleration: 1,
    });
    const sharedKnot: number =
      road.knots[0]! + (road.knots[1]! - road.knots[0]!) / 4;
    let sharedKnotReads: number = 0;
    const shifting: IAutoMovieMotionEntityPlan = drive({
      entity: geared.entity,
      vehicle: geared.vehicle,
      trajectory: {
        ...road,
        at: (seconds: number): IAutoMovieMotionTrajectory.IState => {
          if (seconds === sharedKnot) ++sharedKnotReads;
          return road.at(seconds);
        },
      },
      cadence: 80,
    });
    equals(
      "all shift levels share one read of a grid knot",
      sharedKnotReads,
      1,
    );
    const developments: number[] = gears
      .map(
        (gear: IAutoMovieVehicle.IGear): number =>
          (2 * Math.PI * r * gear.chainring) / gear.sprocket,
      )
      .sort((a: number, b: number): number => a - b);
    const seamCadence: number =
      60 *
      (road.at(sharedKnot).speed /
        Math.sqrt(developments[0]! * developments[1]!));
    const seamShift: IAutoMovieMotionEntityPlan = drive({
      entity: geared.entity,
      vehicle: geared.vehicle,
      trajectory: road,
      cadence: seamCadence,
    });
    equals(
      "a shift landing on the grid seam owns that exact second",
      seamShift.instants.find(
        (instant: IAutoMovieMotionEntityPlan.IInstant): boolean =>
          instant.name === "shift1",
      )?.time,
      sharedKnot,
    );
    let step: number = 1;
    for (let i: number = 1; i < developments.length; ++i)
      step = Math.max(step, developments[i]! / developments[i - 1]!);
    const band: number = Math.sqrt(step);
    const lowest: number = ((80 / 60) * developments[0]!) / band;
    const highest: number = (80 / 60) * developments.at(-1)! * band;
    let checked: number = 0;
    for (
      let t: number = road.knots[0]! + 0.05;
      t < road.end - 0.05;
      t += 0.05
    ) {
      const speed: number = road.at(t).speed;
      if (speed < lowest || speed > highest) continue;
      const h: number = 1e-4;
      const rpm: number =
        ((shifting.pose(t + h).travels.crank! -
          shifting.pose(t - h).travels.crank!) /
          (2 * h) /
          360) *
        60;
      predicate(
        `cadence near 80 rpm at ${t.toFixed(2)} s (${rpm.toFixed(1)})`,
        rpm >= 80 / band - 1e-3 && rpm <= 80 * band + 1e-3,
      );
      ++checked;
    }
    predicate("cadence was checked", checked > 20);
    const shifts: IAutoMovieMotionEntityPlan.IInstant[] =
      shifting.instants.filter(
        (instant: IAutoMovieMotionEntityPlan.IInstant): boolean =>
          instant.name.startsWith("shift"),
      );
    predicate(
      "the rider shifts through the gears",
      shifts.length >= 4,
    );
    for (const shift of shifts)
      predicate(
        `no jump across ${shift.name}`,
        Math.abs(
          shifting.pose(shift.time + 1e-6).travels.crank! -
            shifting.pose(shift.time - 1e-6).travels.crank!,
        ) < 1e-2,
      );

    // 9. Freewheeling a leaned corner, outside pedal down.
    const cornering: ReturnType<typeof vehicleEntities.bicycle> =
      vehicleEntities.bicycle(undefined, 20);
    const bend: IAutoMovieMotionTrajectory.IPlan = vehicleEntities.plan({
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
    const corner: IAutoMovieMotionEntityPlan = drive({
      entity: cornering.entity,
      vehicle: cornering.vehicle,
      trajectory: bend,
    });
    const begins: IAutoMovieMotionEntityPlan.IInstant | undefined =
      corner.instants.find(
        (instant: IAutoMovieMotionEntityPlan.IInstant): boolean =>
          instant.name === "cornerStart",
      );
    const ends: IAutoMovieMotionEntityPlan.IInstant | undefined =
      corner.instants.find(
        (instant: IAutoMovieMotionEntityPlan.IInstant): boolean =>
          instant.name === "cornerEnd",
      );
    predicate(
      "the corner is freewheeled",
      begins !== undefined && ends !== undefined,
    );
    const parked: number = corner.pose(begins!.time).travels.crank!;
    predicate(
      "the outside (right) pedal is down",
      nclose(parked / 360, Math.round(parked / 360), 1e-9),
    );
    for (const share of [0.2, 0.5, 0.8])
      predicate(
        `the crank stands still at ${share} of the corner`,
        nclose(
          corner.pose(begins!.time + (ends!.time - begins!.time) * share)
            .travels.crank!,
          parked,
          1e-9,
        ),
      );
    let reversal: number = 0;
    let last: number = corner.pose(bend.knots[0]!).travels.crank!;
    for (let t: number = bend.knots[0]!; t <= bend.end; t += 0.01) {
      const value: number = corner.pose(t).travels.crank!;
      reversal = Math.max(reversal, last - value);
      last = value;
    }
    predicate("the crank never turns backward", reversal <= 1e-9);

    // 10. Countersteer.
    const arc: number = 15;
    const T: number = 8;
    const pace: number = 5;
    const entering: IAutoMovieMotionTrajectory.IPlan = vehicleEntities.plan({
      start: { x: 0, z: 0, heading: 0 },
      legs: [
        { kind: "straight", length: 30 },
        { kind: "turn", radius: arc, angle: 90 },
        { kind: "straight", length: 30 },
      ],
      cruise: pace,
      acceleration: 1,
      deceleration: 1,
      transition: T,
      easement: "bloss",
    });
    const plain: IAutoMovieMotionEntityPlan = drive({
      entity,
      vehicle,
      trajectory: entering,
    });
    const leaning: IAutoMovieMotionEntityPlan = drive({
      entity,
      vehicle: { ...vehicle, height: 1 },
      trajectory: entering,
    });
    const entry: number = 30 - T / 2;
    for (const t of [0.05, 0.2, 0.35]) {
      const seconds: number = entering.when(entry + t * T);
      const state: IAutoMovieMotionTrajectory.IState = entering.at(seconds);
      // Closed form at constant speed on the Bloss easement.
      const kappa: number = (t * t * (3 - 2 * t)) / arc;
      const rate: number = (6 * t * (1 - t)) / (arc * T);
      const second: number = (6 * (1 - 2 * t)) / (arc * T * T);
      const u: number = (pace * pace * kappa) / g;
      const u1: number = (pace * pace * pace * rate) / g;
      const u2: number = (pace * pace * pace * pace * second) / g;
      const roll: number =
        u2 / (1 + u * u) - (2 * u * u1 * u1) / ((1 + u * u) * (1 + u * u));
      const phi: number = Math.atan(u);
      const contact: number = kappa - roll / (pace * pace * Math.cos(phi));
      const expected: number =
        Math.atan(
          (vehicleEntities.BICYCLE_WHEELBASE * contact * Math.cos(phi)) /
            Math.cos((vehicleEntities.CASTER / 180) * Math.PI),
        ) * DEG;
      equals(`constant speed at ${t}`, state.speed, pace);
      predicate(
        `fork on the contact path at ${t}`,
        nclose(leaning.pose(seconds).travels.fork!, expected, 1e-9),
      );
    }
    const onset: number = entering.when(entry + 0.05 * T);
    predicate(
      "countersteer at the bend's entry",
      leaning.pose(onset).travels.fork! < 0 &&
        plain.pose(onset).travels.fork! > 0,
    );
    const steady: number = entering.when(30 + (arc * Math.PI) / 4);
    predicate(
      "the steady arc's fork",
      nclose(
        leaning.pose(steady).travels.fork!,
        plain.pose(steady).travels.fork!,
        1e-6,
      ),
    );

    // 11. Countersteer while speeding up, on a tyre.
    const tyre: IAutoMovieMotionVehicle.ITyre = { crown: 0.03, height: 1 };
    const rising: IAutoMovieMotionTrajectory.IPlan = vehicleEntities.plan({
      start: { x: 0, z: 0, heading: 0 },
      legs: [
        { kind: "straight", length: 12 },
        { kind: "turn", radius: arc, angle: 90 },
      ],
      cruise: 8,
      acceleration: 0.5,
      deceleration: 1,
      transition: T,
      easement: "bloss",
    });
    const tyred: IAutoMovieMotionEntityPlan = drive({
      entity,
      vehicle: { ...vehicle, height: 1, tyre },
      trajectory: rising,
    });
    // The lean with the tyre's crown correction, read from the trajectory alone.
    function leanAt(seconds: number): number {
      const state: IAutoMovieMotionTrajectory.IState = rising.at(seconds);
      const ideal: number = Math.atan(
        (state.speed * state.speed * state.curvature) / g,
      );
      return (
        ideal +
        Math.asin((tyre.crown * Math.sin(ideal)) / (tyre.height - tyre.crown))
      );
    }
    const h: number = 1e-3;
    for (const t of [0.15, 0.5, 0.8]) {
      const seconds: number = rising.when(12 - T / 2 + t * T);
      const state: IAutoMovieMotionTrajectory.IState = rising.at(seconds);
      const phi: number = leanAt(seconds);
      const roll: number =
        (leanAt(seconds + h) - 2 * phi + leanAt(seconds - h)) / (h * h);
      const contact: number =
        state.curvature - roll / (state.speed * state.speed * Math.cos(phi));
      predicate(
        `speeding up through the easement at ${t}`,
        state.acceleration === 0.5,
      );
      predicate(
        `fork on the accelerating contact path at ${t}`,
        nclose(
          tyred.pose(seconds).travels.fork!,
          Math.atan(
            (vehicleEntities.BICYCLE_WHEELBASE * contact * Math.cos(phi)) /
              Math.cos((vehicleEntities.CASTER / 180) * Math.PI),
          ) * DEG,
          1e-5,
        ),
      );
    }
  });


  /* Plan a ride, failing the case on a refusal. */
  function drive(
    props: IAutoMovieMotionVehicleDrive.IProps<vehicleEntities.BicycleLink>,
  ): IAutoMovieMotionEntityPlan<vehicleEntities.BicycleLink> {
    const result: IAutoMovieMotionVehicleDrive.IResult<vehicleEntities.BicycleLink> =
      vehicleDrive(props);
    if (!result.success)
      throw new Error(`the ride is refused: ${result.errors[0]!.path}: ${result.errors[0]!.reason}`);
    return result.value;
  }

  /* The dot product. */
  function dot(a: IAutoMovieVector3, b: IAutoMovieVector3): number {
    return a.x * b.x + a.y * b.y + a.z * b.z;
  }

  /* The unit X axis, the vehicle's left. */
  const X: IAutoMovieVector3 = { x: 1, y: 0, z: 0 };

  /* The unit Y axis, up. */
  const Y: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };
});

/**
 * Four wheels share the trajectory samples in one pose while keeping their
 * signed spins and unsigned clocks on their own rolling paths.
 *
 * Scenarios:
 *
 * 1. On a graded turn, forward and reverse spins and cycle clocks match the
 *    closed form for each wheel's radius about the rear axle's turn centre.
 * 2. At partial pieces, a pose reads the root state and five quadrature
 *    states. At knots and held endpoints it reads only the root state.
 *    Repeated seeks repeat the same reads.
 *
 * @evidence contracts/development/common.md#meaningful-documentation States the direction, grade, wheel geometry and clock reads exercised by the sweep.
 * @evidence contracts/development/testing.md#behavioral-verification Wraps a planned trajectory's state reader in the fixture and observes poses and cycles through vehicleDrive.
 * @evidence contracts/development/testing.md#independent-expectations Uses circular turn geometry and constant grade for the four roll ratios, with one shared five-node rule inside each partial piece.
 */
describe("entity vehicle wheel sampling", () => {
  test("four wheels share the trajectory samples in one pose while keeping their", () => {
    const { entity, vehicle } = vehicleEntities.car();
    const radius: number = 12;
    const rise: number = 4;
    const grade: number = rise / ((Math.PI * radius) / 2);
    const rear: number = vehicle.rear;
    const side: number = vehicle.track / 2;
    const centre: number = Math.sqrt(radius * radius - rear * rear);
    const circumference: number = 2 * Math.PI * vehicleEntities.RADIUS;

    for (const reverse of [false, true]) {
      const direction: number = reverse ? -1 : 1;
      const trajectory: IAutoMovieMotionTrajectory.IPlan =
        vehicleEntities.plan({
          start: { x: 0, z: 0, heading: 0 },
          legs: [{ kind: "turn", radius, angle: 90, rise, reverse }],
          cruise: 4,
          acceleration: 2,
          deceleration: 2,
          time: 3,
        });
      let reads: number = 0;
      const drive: IAutoMovieMotionVehicleDrive.IResult<vehicleEntities.CarLink> =
        vehicleDrive({
          entity,
          vehicle,
          trajectory: {
            ...trajectory,
            at: (t: number): IAutoMovieMotionTrajectory.IState => {
              ++reads;
              return trajectory.at(t);
            },
          },
        });
      if (!drive.success) throw new Error(drive.errors[0]!.reason);

      const wheels = ([
        ["frontLeftSpin", side, vehicle.wheelbase],
        ["frontRightSpin", -side, vehicle.wheelbase],
        ["rearLeftSpin", side, 0],
        ["rearRightSpin", -side, 0],
      ] as const).map(([link, x, ahead]) => ({
        link,
        cycle: drive.value.cycles.find(
          (cycle: IAutoMovieMotionCycle): boolean =>
            cycle.name === "spin:" + link,
        )!,
        ratio:
          Math.hypot(Math.hypot(centre - direction * x, ahead) / radius, grade) /
          Math.hypot(1, grade),
      }));
      const start: number = trajectory.knots[0]!;
      const end: number = trajectory.end;
      const seeks: [time: number, reads: number][] = [[start - 1, 1]];
      for (let i: number = 1; i < trajectory.knots.length; ++i) {
        const from: number = trajectory.knots[i - 1]!;
        const to: number = trajectory.knots[i]!;
        seeks.push(
          [from + (to - from) * 0.125, 6],
          [from, 1],
          [from + (to - from) * 0.875, 6],
        );
      }
      seeks.push([end, 1], [end + 1, 1], seeks[1]!);
      for (const [t, expectedReads] of seeks.reverse()) {
        const label: string = (reverse ? "reverse " : "forward ") + t;
        const state: IAutoMovieMotionTrajectory.IState = trajectory.at(t);
        reads = 0;
        const pose: IAutoMovieMotionPose<vehicleEntities.CarLink> =
          drive.value.pose(t);
        equals(label + " trajectory reads", reads, expectedReads);
        for (const { link, cycle, ratio } of wheels) {
          const turns: number = (state.distance * ratio) / circumference;
          predicate(
            label + " signed spin " + link,
            nclose(pose.travels[link]!, direction * turns * 360, 1e-9),
          );
          predicate(
            label + " unsigned turns " + link,
            nclose(cycle.count(t) + cycle.phase(t), turns, 1e-12),
          );
          const period: number = cycle.period(t);
          predicate(
            label + " cycle period " + link,
            t >= start && t < end && state.speed > 0
              ? nclose(period, circumference / (state.speed * ratio), 1e-12)
              : period === Infinity,
          );
        }
      }
    }
  });
});
