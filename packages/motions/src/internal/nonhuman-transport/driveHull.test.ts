import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieMotionGround,
  IAutoMovieMotionPose,
  IAutoMovieMotionTrajectory,
  IAutoMovieMotionVehicleDrive,
  IAutoMovieVector3,
} from "@automovie/interface";

import { vehicleEntities } from "../test/motions/vehicleEntities";

import { ocean } from "../nonhuman-propulsion/wave";
import { driveHull } from "./driveHull";
import type { IVehicleRide } from "./vehicleRide";

type Link = vehicleEntities.BoatLink;

/** The fixture boat. */
const BOAT = vehicleEntities.boat();

/** A 31 m straight at 2 m/s: ten 3 m strokes. */
const COURSE: IAutoMovieMotionTrajectory.IPlan = vehicleEntities.plan({
  start: { x: 0, z: 0, heading: 0 },
  legs: [{ kind: "straight", length: 31 }],
  cruise: 2,
  acceleration: 1,
  deceleration: 1,
});

/** The stroke rate at 2 m/s, `60 v / 3` held in World Rowing's [26, 36.5]. */
const RATE: number = Math.min(Math.max((60 * 2) / 3, 26), 36.5);

/** Kleshnev's drive share of the stroke at that rate. */
const SHARE: number = 0.0084 * RATE + 0.251;

/** The boat's ride, failing the test on a refusal. */
function ride(props: Partial<IAutoMovieMotionVehicleDrive.IProps<Link>> = {}): IVehicleRide<Link> {
  const result = driveHull({ ...BOAT, trajectory: COURSE, ...props }, BOAT.vehicle);
  assert.ok(!("success" in result), "success" in result ? result.errors[0]!.reason : "");
  return result;
}

/** The oars' travels a share of the way through the fifth (cruising) stroke. */
function stroke(rowed: IVehicleRide<Link>, share: number): IAutoMovieMotionPose<Link>["travels"] {
  const t: number = COURSE.when(12 + 3 * share);
  return rowed.pose(COURSE.at(t), t).travels;
}

/** Whether two numbers agree within a tolerance. */
function near(actual: number, expected: number, tolerance: number): boolean {
  return Math.abs(actual - expected) <= tolerance;
}

describe("driveHull", () => {
  test("names a catch at each whole stroke with the oars at the catch", () => {
    const rowed = ride();
    const catches = rowed.instants.filter(({ name }) => name.startsWith("catch"));
    assert.equal(catches.length, 10);
    catches.forEach(({ name, time }, i: number): void => {
      assert.equal(name, `catch${i + 1}`);
      assert.ok(near(COURSE.at(time).distance, 3 * (i + 1), 1e-6));
      const { travels } = rowed.pose(COURSE.at(time), time);
      assert.ok(near(travels.leftOarlock!, 62, 1e-4));
      assert.ok(near(travels.rightOar!, 5, 1e-4));
      assert.ok(near(travels.leftBlade!, 0, 1e-3));
    });
  });

  test("sweeps half the arc at working depth halfway through the drive", () => {
    const travels = stroke(ride(), SHARE / 2);
    assert.ok(near(travels.leftOarlock!, 62 - 92 / 2, 1e-6));
    assert.ok(near(travels.leftOar!, 0, 1e-6));
  });

  test("keeps the blade covered and square between the catch and release slips", () => {
    const rowed = ride();
    for (let p: number = 0; p < SHARE; p += 0.01) {
      const travels = stroke(rowed, p);
      const sweep: number = travels.leftOarlock!;
      if (sweep <= 62 - 8 && sweep >= -30 + 15) {
        assert.ok(near(travels.leftOar!, 0, 1e-9), `lift at ${p}`);
        assert.equal(travels.leftBlade, 0, `feather at ${p}`);
      }
    }
  });

  test("clears and feathers the blade halfway through the recovery", () => {
    const travels = stroke(ride(), SHARE + (1 - SHARE) / 2);
    assert.ok(near(travels.rightOar!, 12, 1e-9));
    assert.ok(near(travels.rightBlade!, 90, 1e-9));
  });

  test("turns the stroke cycle once per stroke of distance", () => {
    const cycle = ride().cycles.find(({ name }) => name === "stroke")!;
    assert.equal(cycle.count(COURSE.end), 10);
  });

  test("floats the hull level on its surface with one surface read per pose", () => {
    let reads: number = 0;
    const surface: IAutoMovieMotionGround = { height: (): number => 0.2 };
    const floating = ride({
      surface: (): IAutoMovieMotionGround => {
        ++reads;
        return surface;
      },
    });
    assert.equal(floating.analytic, false);
    const prepared: number = reads;
    // Repeated, reversed and interleaved times.
    const times: number[] = [8, 3, 8, 12.5, 1, 8];
    for (const t of times) {
      const { root } = floating.pose(COURSE.at(t), t);
      assert.ok(near(root.position.y, 0.2, 1e-9));
      assert.ok(near(Math.abs(root.rotation.w), 1, 1e-9));
    }
    assert.equal(reads - prepared, times.length);
  });

  describe("on a Gerstner sea", () => {
    /** A one-component sea 2 m up. */
    function sea(length: number, direction: IAutoMovieVector3, phase: number = 0) {
      const water = ocean({
        type: "gerstner",
        level: 2,
        waves: [{ amplitude: 0.4, length, steepness: 0, direction, phase }],
      });
      assert.ok(water.success);
      return water.value.ground;
    }

    test("floats on a beam sea reading each support's height once per fit", () => {
      const water = sea(3.6, { x: 1, y: 0, z: 0 });
      let heights: number = 0;
      let points: number = 0;
      // The hull's points, counting reads of their coordinates.
      const samples: IAutoMovieVector3[] = BOAT.vehicle.samples.map(
        (point: IAutoMovieVector3): IAutoMovieVector3 => ({
          get x(): number {
            ++points;
            return point.x;
          },
          y: point.y,
          z: point.z,
        }),
      );
      const result = driveHull(
        {
          ...BOAT,
          trajectory: COURSE,
          surface: (t: number): IAutoMovieMotionGround => {
            const ground: IAutoMovieMotionGround = water(t);
            return {
              height: (x: number, z: number): number => {
                ++heights;
                return ground.height(x, z);
              },
            };
          },
        },
        { ...BOAT.vehicle, samples },
      );
      assert.ok(!("success" in result));
      assert.equal(heights, 4);
      // Both rails at x = ±0.6 read half the amplitude, and half a period
      // later drop as much; a replay recovers the crest.
      const half: number = Math.PI / Math.sqrt((9.80665 * 2 * Math.PI) / 3.6);
      for (const [t, height] of [
        [0, 2.2],
        [half, 1.8],
        [0, 2.2],
      ] as const) {
        const before: number = heights;
        assert.ok(near(result.pose(COURSE.at(t), t).root.position.y, height, 1e-9));
        assert.equal(heights - before, 4);
      }
      assert.equal(points, 4);
    });

    test("pitches with a following sea and holds its fitted ends", () => {
      const wavelength: number = 12;
      const k: number = (2 * Math.PI) / wavelength;
      const omega: number = Math.sqrt(9.80665 * k);
      const quarter: number = Math.PI / 4;
      const start: number = quarter / omega;
      // At 1 m/s the wave meets the hull at ω − k v.
      const encounter: number = quarter / (omega - k);
      const course = vehicleEntities.plan({
        time: start,
        start: { x: 0, z: 0, heading: 0 },
        legs: [{ kind: "straight", length: 10 }],
        cruise: 1,
        startSpeed: 1,
        endSpeed: 1,
      });
      const floating = ride({ trajectory: course, surface: sea(wavelength, { x: 0, y: 0, z: 1 }, 90) });
      const at = (t: number) => floating.pose(course.at(t), t).root;
      // Bow down, level between equal supports, then bow up; out of order.
      for (const step of [2, 0, 1, 2]) {
        const t: number = start + step * encounter;
        const phase: number = quarter * (1 - step);
        const bow: number = 2 + 0.4 * Math.cos(phase + quarter);
        const stern: number = 2 + 0.4 * Math.cos(phase - quarter);
        const span: number = Math.hypot(bow - stern, 3);
        const root = at(t);
        const forward = AutoMovieEngineQuaternion.rotateVector(root.rotation, { x: 0, y: 0, z: 1 });
        assert.ok(near(root.position.x, 0, 1e-9) && near(root.position.z, step * encounter, 1e-9));
        assert.ok(near(root.position.y, (bow + stern) / 2, 1e-9), `height at ${step}`);
        assert.ok(near(forward.y, (bow - stern) / span, 1e-9) && near(forward.z, 3 / span, 1e-9), `pitch at ${step}`);
      }
      // Reads before the start and after the end hold the fitted end poses.
      for (const [edge, outside] of [
        [start, start / 2],
        [course.end, course.end + start / 2],
      ] as const)
        assert.deepEqual(at(outside), at(edge));
    });

    test("refuses a hull without support points", () => {
      const refused = driveHull(
        { ...BOAT, trajectory: COURSE, surface: sea(3.6, { x: 1, y: 0, z: 0 }) },
        { ...BOAT.vehicle, samples: [] },
      );
      assert.ok("success" in refused && !refused.success);
      assert.equal(refused.errors[0]!.path, "$input.vehicle.samples");
    });
  });

  test("keeps the trajectory's placement as a closed root without a surface", () => {
    const rowed = ride();
    assert.equal(rowed.analytic, true);
    const state = COURSE.at(6);
    assert.deepEqual(rowed.pose(state, 6).root, {
      position: state.placement.translation,
      rotation: state.placement.rotation,
    });
  });
});
