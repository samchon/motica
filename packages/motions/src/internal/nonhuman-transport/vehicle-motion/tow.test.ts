import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieEngineEntity,
  AutoMovieEngineMotionTrajectoryPlanner,
  AutoMovieEngineMotionVehicle,
  AutoMovieEngineQuaternion,
} from "@automovie/engine";
import type {
  IAutoMovieArticulatedRig,
  IAutoMovieEntity,
  IAutoMovieJoint,
  IAutoMovieMotionEntityPlan,
  IAutoMovieMotionEntityReader,
  IAutoMovieMotionFrameSample,
  IAutoMovieMotionTrajectory,
  IAutoMovieRigidTransform,
  IAutoMovieTransform,
  IAutoMovieVector3,
  IAutoMovieVehicle,
} from "@automovie/interface";


import { tow } from "./tow";

/** A rest transform at a point, unrotated. */
function at(x: number, y: number, z: number): IAutoMovieTransform {
  return { translation: { x, y, z }, rotation: { x: 0, y: 0, z: 0, w: 1 }, scale: { x: 1, y: 1, z: 1 } };
}

const SPIN: IAutoMovieJoint = { type: "continuous", axis: { x: 1, y: 0, z: 0 } };

/** An entity of the bones, with no bodies or sites. */
function entity<Link extends string>(id: string, bones: IAutoMovieArticulatedRig.IBone<Link>[]): IAutoMovieEntity<Link> {
  return { id, profile: null, rig: { id, bones }, bodies: [], sites: [], slots: [], effectors: [] };
}

type CartLink = "body" | "left" | "right";

/** A two-wheeled cart on 0.6 m wheels, its coupling 2 m ahead of the axle and 0.3 m above it. */
const CART = {
  entity: entity<CartLink>("cart", [
    { bone: "body", parent: null, rest: at(0, 0, 0), joint: { type: "fixed" } },
    { bone: "left", parent: "body", rest: at(0.7, 0.6, 0), joint: SPIN },
    { bone: "right", parent: "body", rest: at(-0.7, 0.6, 0), joint: SPIN },
  ]),
  vehicle: {
    type: "towed",
    coupling: { x: 0, y: 0.9, z: 2 },
    axle: { x: 0, y: 0.6, z: 0 },
    wheels: [
      { spin: "left", radius: 0.6 },
      { spin: "right", radius: 0.6 },
    ],
  } satisfies IAutoMovieVehicle.ITowed<CartLink>,
};

type CarriageLink = "body" | "turn" | "drawbar" | "frontLeft" | "frontRight" | "rearLeft" | "rearRight";

/** A four-wheeled carriage on 0.5 m wheels: a 30-degree front axle 1.5 m ahead of the rear, its drawbar reaching 1.5 m on. */
const CARRIAGE = {
  entity: entity<CarriageLink>("carriage", [
    { bone: "body", parent: null, rest: at(0, 0, 0), joint: { type: "fixed" } },
    {
      bone: "turn",
      parent: "body",
      rest: at(0, 0.5, 1.5),
      joint: { type: "revolute", axis: { x: 0, y: 1, z: 0 }, limit: { type: "range", min: -30, max: 30 } },
    },
    {
      bone: "drawbar",
      parent: "turn",
      rest: at(0, 0, 0),
      joint: { type: "revolute", axis: { x: 1, y: 0, z: 0 }, limit: { type: "range", min: -60, max: 60 } },
    },
    { bone: "frontLeft", parent: "turn", rest: at(0.6, 0, 0), joint: SPIN },
    { bone: "frontRight", parent: "turn", rest: at(-0.6, 0, 0), joint: SPIN },
    { bone: "rearLeft", parent: "body", rest: at(0.6, 0.5, 0), joint: SPIN },
    { bone: "rearRight", parent: "body", rest: at(-0.6, 0.5, 0), joint: SPIN },
  ]),
  vehicle: {
    type: "towed",
    coupling: { x: 0, y: 0.5, z: 3 },
    axle: { x: 0, y: 0.5, z: 0 },
    wheels: [
      { spin: "rearLeft", radius: 0.5 },
      { spin: "rearRight", radius: 0.5 },
    ],
    front: {
      pivot: { x: 0, y: 0.5, z: 1.5 },
      turn: "turn",
      lock: 30,
      pitch: "drawbar",
      wheels: [
        { spin: "frontLeft", radius: 0.5 },
        { spin: "frontRight", radius: 0.5 },
      ],
    },
  } satisfies IAutoMovieVehicle.ITowed<CarriageLink>,
};

/** A steady 2 m/s course: 8 m straight, then a left arc. */
function planned(radius: number, angle: number = 40): IAutoMovieMotionTrajectory.IPlan {
  const result = AutoMovieEngineMotionTrajectoryPlanner.plan({
    start: { x: 0, z: 0, heading: 0 },
    legs: [
      { kind: "straight", length: 8 },
      { kind: "turn", radius, angle },
    ],
    cruise: 2,
    startSpeed: 2,
    endSpeed: 2,
  });
  assert.ok(result.success);
  return result.value;
}

/** A trajectory state's placement as a rigid frame. */
function placement(state: IAutoMovieMotionTrajectory.IState): IAutoMovieRigidTransform {
  return { position: state.placement.translation, rotation: state.placement.rotation };
}

/** A point leader on a trajectory: its root, links and every site at the trajectory point. */
function point(trajectory: IAutoMovieMotionTrajectory.IPlan): IAutoMovieMotionEntityReader {
  const frame = (t: number): IAutoMovieRigidTransform => placement(trajectory.at(t));
  return {
    entity: "leader",
    root: frame,
    link: () => frame,
    site: () => frame,
    segment: () => frame,
    // The trajectory's own derivatives, as a planned vehicle's reader gives them.
    rate: () => (t: number): IAutoMovieMotionFrameSample => {
      const state = trajectory.at(t);
      const forward = AutoMovieEngineQuaternion.rotateVector(state.placement.rotation, { x: 0, y: 0, z: 1 });
      const bend: number = state.speed * state.speed * state.curvature;
      return {
        transform: placement(state),
        velocity: { x: state.speed * forward.x, y: 0, z: state.speed * forward.z },
        angularVelocity: { x: 0, y: state.speed * state.curvature, z: 0 },
        acceleration: {
          x: state.acceleration * forward.x + bend * forward.z,
          y: 0,
          z: state.acceleration * forward.z - bend * forward.x,
        },
      };
    },
    cycle: (): undefined => undefined,
    instant: (): undefined => undefined,
    claims: (): [] => [],
    restsThrough: (): boolean => false,
  };
}

/** A towed plan, failing the test on a refusal. */
function towed<Link extends string>(
  model: { entity: IAutoMovieEntity<Link>; vehicle: IAutoMovieVehicle.ITowed<Link> },
  leader: IAutoMovieMotionEntityReader,
  end: number,
): IAutoMovieMotionEntityPlan<Link> {
  const result = tow({ ...model, leader, site: "", start: 0, end });
  assert.ok(result.success, result.success ? "" : result.errors[0]!.reason);
  return result.value;
}

/** A frame's heading about +Y, radians from +Z. */
function yaw(frame: IAutoMovieRigidTransform): number {
  const forward = AutoMovieEngineQuaternion.rotateVector(frame.rotation, { x: 0, y: 0, z: 1 });
  return Math.atan2(forward.x, forward.z);
}

/** A point in a frame, carried to the world. */
function carry(frame: IAutoMovieRigidTransform, point: IAutoMovieVector3): IAutoMovieVector3 {
  const turned = AutoMovieEngineQuaternion.rotateVector(frame.rotation, point);
  return { x: frame.position.x + turned.x, y: frame.position.y + turned.y, z: frame.position.z + turned.z };
}

/** Whether two points agree within a tolerance. */
function same(a: IAutoMovieVector3, b: IAutoMovieVector3, tolerance: number): boolean {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) <= tolerance;
}

/** Degrees wrapped into one turn from 0. */
function wrap(degrees: number): number {
  return ((degrees % 360) + 360) % 360;
}

const COURSE = planned(8);
const LEADER = point(COURSE);
const END: number = COURSE.knots.at(-1)!;

describe("tow", () => {
  describe("a two-wheeled cart", () => {
    const plan = towed(CART, LEADER, END);

    test("holds its coupling on the leader's site", () => {
      for (const t of [0.5, 2, 3.9, 5.5, 6.7])
        assert.ok(same(carry(plan.pose(t).root, CART.vehicle.coupling), LEADER.site("")(t).position, 1e-9), `at ${t}`);
    });

    test("keeps its drawbar on the straight and rolls each wheel the distance", () => {
      for (const t of [0.5, 2, 3.9]) {
        const pose = plan.pose(t);
        assert.ok(Math.abs(yaw(pose.root)) <= 1e-9);
        const rolled: number = (COURSE.at(t).distance * 180) / Math.PI / 0.6;
        for (const spin of ["left", "right"] as const)
          assert.ok(Math.abs(wrap(pose.travels[spin]!) - wrap(rolled)) <= 1e-6, `${spin} at ${t}`);
      }
    });

    test("trails the arc at the closed-form tractrix angle", () => {
      // The site is on the ground, so the drawbar reaches down to it.
      const lever: number = Math.hypot(0.3, 2);
      const tractrix = AutoMovieEngineMotionVehicle.prepareTow({
        drawbar: Math.sqrt(lever * lever - 0.6 * 0.6),
        angle: 0,
        curvature: 1 / 8,
      });
      const into: number = COURSE.at(4).distance;
      for (const t of [5, 6, 6.7]) {
        const state = COURSE.at(t);
        const hitch: number = ((yaw(placement(state)) - yaw(plan.pose(t).root)) * 180) / Math.PI;
        assert.ok(Math.abs(hitch - tractrix(state.distance - into)) <= 1e-4, `at ${t}`);
      }
    });

    test("reads bit-identical poses from two plans in any order", () => {
      const again = towed(CART, LEADER, END);
      const times: number[] = [7.1, 0.3, 4.4, 7.1, 2.2];
      assert.deepEqual(
        times.map((t: number): string => JSON.stringify(plan.pose(t))),
        [...times].reverse().map((t: number): string => JSON.stringify(again.pose(t))).reverse(),
      );
    });

    test("refuses a site that climbs out of the drawbar's reach, not before it does", () => {
      // The site rises 1 m/s off the ground. The drawbar spans hypot(0.3, 2)
      // from a pivot 0.6 m up, so its reach ends once the site stands that
      // far above the pivot.
      const climb: number = 1;
      const crossing: number = 0.6 + Math.hypot(0.3, 2);
      const lifted = (frame: IAutoMovieRigidTransform, t: number): IAutoMovieRigidTransform => ({
        position: { ...frame.position, y: frame.position.y + climb * t },
        rotation: frame.rotation,
      });
      const rising: IAutoMovieMotionEntityReader = {
        ...LEADER,
        site: () => (t: number): IAutoMovieRigidTransform => lifted(LEADER.site("")(t), t),
        rate: (target) => {
          const flat = LEADER.rate(target);
          if (target.type !== "site") return flat;
          return (t: number): IAutoMovieMotionFrameSample => {
            const sample = flat(t)!;
            return { ...sample, transform: lifted(sample.transform, t), velocity: { ...sample.velocity, y: climb } };
          };
        },
      };
      const refused = tow({ ...CART, leader: rising, site: "", start: 0, end: END });
      assert.ok(!refused.success);
      assert.equal(refused.errors[0]!.path, "$input.site");
      assert.equal(refused.value, null);
      const outside: unknown = refused.errors[0]!.value;
      assert.ok(typeof outside === "number" && outside >= crossing && outside <= END, String(outside));
    });

    test("refuses a window that ends before it begins", () => {
      const backward = tow({ ...CART, leader: LEADER, site: "", start: 2, end: 1 });
      assert.ok(!backward.success);
      assert.equal(backward.errors[0]!.path, "$input.end");
    });
  });

  describe("a four-wheeled carriage", () => {
    const plan = towed(CARRIAGE, LEADER, END);

    test("turns its front axle into the arc and holds the coupling on the drawbar", () => {
      const pose = plan.pose(END);
      assert.ok(pose.travels.turn! > 0);
      const { drawbar } = AutoMovieEngineEntity.prepare(CARRIAGE.entity).links!(["drawbar"])(pose);
      // The coupling sits 1.5 m ahead of the drawbar's hinge at the pivot.
      assert.ok(same(carry(drawbar!, { x: 0, y: 0, z: 1.5 }), LEADER.site("")(END).position, 1e-9));
    });

    test("rolls the outer front wheel farther than the inner through the arc", () => {
      /** A wheel's unwrapped roll, degrees, over 200 steps. */
      const roll = (spin: CarriageLink): number => {
        let total: number = 0;
        let last: number = plan.pose(0).travels[spin]!;
        for (let k: number = 1; k <= 200; ++k) {
          const next: number = plan.pose((END * k) / 200).travels[spin]!;
          total += ((next - last + 540) % 360) - 180;
          last = next;
        }
        return total;
      };
      assert.ok(roll("frontRight") > roll("frontLeft"));
    });

    test("refuses a bend that turns the front axle past its lock", () => {
      const tight = planned(1.2, 180);
      const refused = tow({ ...CARRIAGE, leader: point(tight), site: "", start: 0, end: tight.end });
      assert.ok(!refused.success);
      assert.equal(refused.errors[0]!.path, "$input.vehicle.front.lock");
    });
  });
});
