import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineEntity, AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieArticulatedRig,
  IAutoMovieEntity,
  IAutoMovieJoint,
  IAutoMovieMotionPose,
  IAutoMovieMotionTrajectory,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieTransform,
  IAutoMovieVector3,
  IAutoMovieVehicleTracked,
} from "@automovie/interface";

import { vehicleEntities } from "../test/motions/vehicleEntities";

import { driveTracked } from "./driveTracked";
import type { IVehicleRide } from "./vehicleRide";

/** A rest transform at a point, unrotated. */
function at(x: number, y: number, z: number): IAutoMovieTransform {
  return { translation: { x, y, z }, rotation: { x: 0, y: 0, z: 0, w: 1 }, scale: { x: 1, y: 1, z: 1 } };
}

const ORIGIN: IAutoMovieTransform = at(0, 0, 0);
const X: IAutoMovieVector3 = { x: 1, y: 0, z: 0 };
const Y: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };
const FORWARD: IAutoMovieVector3 = { x: 0, y: 0, z: 1 };

/**
 * A small camera crawler: each side's rectangular belt has two shoes, two 1 m
 * vertical sides and two 2 m horizontal sides; the left wheel is 0.5 m, the
 * right 1 m, and the belts 2 m apart.
 */
const CRAWLER = ((): { entity: IAutoMovieEntity; vehicle: IAutoMovieVehicleTracked } => {
  const bones: IAutoMovieArticulatedRig.IBone[] = [{ bone: "body", parent: null, rest: ORIGIN, joint: { type: "fixed" } }];
  const slide = (axis: IAutoMovieVector3): IAutoMovieJoint => ({
    type: "prismatic",
    axis,
    limit: { type: "range", min: -2, max: 2 },
  });
  const belt = (side: string, x: number): IAutoMovieVehicleTracked.IBelt => {
    const spin: IAutoMovieJoint = { type: "continuous", axis: { x, y: 0, z: 0 } };
    bones.push({ bone: `${side}Spin`, parent: "body", rest: at(x, 0.5, 0), joint: spin });
    const shoes: string[] = [`${side}Upper`, `${side}Lower`];
    shoes.forEach((shoe: string, i: number): void => {
      const rest: IAutoMovieTransform = i === 0 ? at(x, 1, -1) : { ...at(x, 0, 1), rotation: { x: 1, y: 0, z: 0, w: 0 } };
      bones.push(
        { bone: `${shoe}Y`, parent: "body", rest: ORIGIN, joint: slide(Y) },
        { bone: `${shoe}Z`, parent: `${shoe}Y`, rest: ORIGIN, joint: slide(FORWARD) },
        { bone: shoe, parent: `${shoe}Z`, rest, joint: spin },
      );
    });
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
})();

const PLACED = AutoMovieEngineEntity.prepare(CRAWLER.entity);

/** A course from 2 s at 2 m/s over its legs. */
function course(legs: IAutoMovieMotionTrajectory.ILeg[]): IAutoMovieMotionTrajectory.IPlan {
  return vehicleEntities.plan({ start: { x: 0, z: 0, heading: 0 }, time: 2, cruise: 2, acceleration: 2, deceleration: 2, legs });
}

/** The crawler's ride, failing the test on a refusal. */
function ride(trajectory: IAutoMovieMotionTrajectory.IPlan): IVehicleRide<string> {
  const result = driveTracked({ ...CRAWLER, trajectory }, CRAWLER.vehicle);
  assert.ok(!("success" in result), "success" in result ? result.errors[0]!.reason : "");
  return result;
}

/** The ride's pose at a time, on the trajectory's own state then. */
function pose(driven: IVehicleRide<string>, trajectory: IAutoMovieMotionTrajectory.IPlan, t: number): IAutoMovieMotionPose {
  return driven.pose(trajectory.at(t), t);
}

/** A link's frame in the chassis frame at a time. */
function local(driven: IVehicleRide<string>, trajectory: IAutoMovieMotionTrajectory.IPlan, t: number, link: string): IAutoMovieRigidTransform {
  return PLACED.pose({ ...pose(driven, trajectory, t), root: { position: ORIGIN.translation, rotation: ORIGIN.rotation } }).links[link]!;
}

/** Whether two points agree within 1e-6. */
function same(a: IAutoMovieVector3, b: IAutoMovieVector3): boolean {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) <= 1e-6;
}

/** Whether two turns agree within 1e-6, either sign. */
function sameTurn(a: IAutoMovieQuaternion, b: IAutoMovieQuaternion): boolean {
  return Math.abs(Math.abs(a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w) - 1) <= 1e-6;
}

/** Whether two numbers agree within 1e-6. */
function near(actual: number, expected: number): boolean {
  return Math.abs(actual - expected) <= 1e-6;
}

describe("driveTracked", () => {
  describe("on a straight", () => {
    const STRAIGHT = course([{ kind: "straight", length: 7 }]);
    const FORWARD_RIDE = ride(STRAIGHT);

    test("starts the shoes at their stations and holds the ground shoe as the chassis passes", () => {
      const first = PLACED.pose(pose(FORWARD_RIDE, STRAIGHT, STRAIGHT.knots[0]!)).links;
      assert.ok(same(first.leftUpper!.position, { x: 1, y: 1, z: -1 }));
      assert.ok(same(first.leftLower!.position, { x: 1, y: 0, z: 1 }));
      assert.ok(same(first.rightUpper!.position, { x: -1, y: 1, z: -1 }));
      assert.ok(same(first.rightLower!.position, { x: -1, y: 0, z: 1 }));
      const rolled = PLACED.pose(pose(FORWARD_RIDE, STRAIGHT, STRAIGHT.when(0.5))).links;
      assert.ok(same(rolled.leftUpper!.position, { x: 1, y: 1, z: 0 }));
      assert.ok(same(rolled.rightUpper!.position, { x: -1, y: 1, z: 0 }));
      assert.ok(same(rolled.leftLower!.position, first.leftLower!.position));
      assert.ok(same(rolled.rightLower!.position, first.rightLower!.position));
    });

    test("winds a shoe down around the leading corner", () => {
      const corner = local(FORWARD_RIDE, STRAIGHT, STRAIGHT.when(2.25), "leftUpper");
      assert.ok(same(corner.position, { x: 1, y: 0.75, z: 1 }));
      assert.ok(same(AutoMovieEngineQuaternion.rotateVector(corner.rotation, FORWARD), { x: 0, y: -1, z: 0 }));
    });

    test("returns a shoe to its material frame after a whole loop, in any read order", () => {
      const half: number = STRAIGHT.when(0.5);
      const unwrapped = local(FORWARD_RIDE, STRAIGHT, half, "leftUpper");
      const wrapped = local(FORWARD_RIDE, STRAIGHT, STRAIGHT.when(6.5), "leftUpper");
      assert.ok(same(wrapped.position, unwrapped.position) && sameTurn(wrapped.rotation, unwrapped.rotation));
      const first = pose(FORWARD_RIDE, STRAIGHT, half);
      pose(FORWARD_RIDE, STRAIGHT, STRAIGHT.end);
      pose(FORWARD_RIDE, STRAIGHT, STRAIGHT.knots[0]! - 1);
      assert.deepEqual(pose(FORWARD_RIDE, STRAIGHT, half), first);
    });

    test("winds a shoe backward onto the rear vertical while reversing", () => {
      const backing = course([{ kind: "straight", length: 3, reverse: true }]);
      const reverse = ride(backing);
      const t: number = backing.when(0.5);
      assert.ok(same(local(reverse, backing, t, "leftUpper").position, { x: 1, y: 0.5, z: -1 }));
      assert.ok(near(pose(reverse, backing, t).travels.leftSpin!, -180 / Math.PI));
    });

    test("refuses a fixed shoe at its authored field", () => {
      const { vehicle } = CRAWLER;
      const refused = driveTracked(
        { ...CRAWLER, trajectory: STRAIGHT },
        { ...vehicle, belts: [{ ...vehicle.belts[0]!, shoes: ["body"] }, vehicle.belts[1]!] },
      );
      assert.ok("success" in refused && !refused.success);
      assert.equal(refused.errors[0]!.path, "$input.vehicle.belts[0].shoes[0]");
    });
  });

  describe("on a 2 m bend", () => {
    const ARC = course([{ kind: "turn", angle: 90, radius: 2 }]);

    test("shares one quadrature among both belts, or none at held ends", () => {
      let reads: number = 0;
      const bend = ride({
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
        bend.pose(ARC.at(t), t);
        assert.equal(reads - before, expected, `at ${t}`);
      }
    });

    test("turns each wheel by its own belt's arc and counts it on its clock", () => {
      const bend = ride(ARC);
      const start: number = ARC.knots[0]!;
      const partial: number = start + (ARC.knots[1]! - start) / 8;
      const degrees: number = (ARC.at(partial).distance * 180) / Math.PI;
      const moving = pose(bend, ARC, partial);
      // The inner belt runs 1 m from the centre, the outer 3 m, on wheels of 0.5 and 1 m.
      assert.ok(near(moving.travels.leftSpin!, degrees));
      assert.ok(near(moving.travels.rightSpin!, (-3 * degrees) / 2));
      const end = pose(bend, ARC, ARC.end);
      assert.ok(near(end.travels.leftSpin!, 180) && near(end.travels.rightSpin!, -270));
      const phase = (spin: string): number => bend.cycles.find(({ name }) => name === `spin:${spin}`)!.phase(ARC.end);
      assert.ok(near(phase("leftSpin"), 0.5) && near(phase("rightSpin"), 0.75));
      assert.ok(same(local(bend, ARC, ARC.end, "leftUpper").position, { x: 1, y: 1, z: Math.PI / 2 - 1 }));
      assert.ok(same(local(bend, ARC, ARC.end, "rightUpper").position, { x: -1, y: 0, z: 4 - (3 * Math.PI) / 2 }));
    });

    test("places the chassis on the authored radius and heading", () => {
      const { root } = pose(ride(ARC), ARC, ARC.end);
      assert.ok(same(root.position, { x: 2, y: 0, z: 2 }));
      assert.ok(same(AutoMovieEngineQuaternion.rotateVector(root.rotation, FORWARD), X));
    });
  });

  test("rolls the inside belt backward on a bend tighter than half the spacing, counting its distance", () => {
    const tight = course([{ kind: "turn", angle: 90, radius: 0.5 }]);
    const driven = ride(tight);
    assert.ok(near(pose(driven, tight, tight.end).travels.leftSpin!, -90));
    assert.ok(near(driven.cycles.find(({ name }) => name === "spin:leftSpin")!.phase(tight.end), 0.25));
  });

  test("places and pitches the chassis up an authored rise", () => {
    const slope = course([{ kind: "straight", length: 3, rise: 1 }]);
    const { root } = pose(ride(slope), slope, slope.end);
    assert.ok(same(root.position, { x: 0, y: 1, z: 3 }));
    assert.ok(same(AutoMovieEngineQuaternion.rotateVector(root.rotation, FORWARD), { x: 0, y: 1 / Math.sqrt(10), z: 3 / Math.sqrt(10) }));
  });
});
