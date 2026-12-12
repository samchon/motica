import { nclose, qclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineMotionRotorcraft } from "@automovie/engine";
import type { IAutoMovieArticulatedRig, IAutoMovieEntity, IAutoMovieVector3 } from "@automovie/interface";
import type { AutoMovieMotionRotorcraft } from "../../../entity/AutoMovieMotionRotorcraft";
import { flight as rotorcraftFlight } from "./flight";

/** Assert a condition, naming the check. */
function predicate(title: string, condition: boolean): void {
  assert.ok(condition, title);
}

/** Assert deep equality, naming the check. */
function equals<T>(title: string, actual: T, expected: T): void {
  assert.deepEqual(actual, expected, title);
}

/**
 * Pins the binding from local quadrotor motion to film-time entity poses.
 *
 * Scenarios:
 *
 * 1. A two-second hover starting at 12 publishes waypoint cues at 12 and 14.
 * 2. Four blades receive the prepared signed angles in course order even
 *    when the rig lists its blade joints in a different order.
 * 3. Endpoint blade poses hold and changing a sampled root leaves replay intact.
 * 4. A vertical arc publishes its authored intermediate waypoint at second 13.
 * 5. A displaced hover with no velocity data returns the kernel's refusal.
 */
describe("entity rotorcraft flight", () => {
  test("pins the binding from local quadrotor motion to film-time entity poses", () => {
    const position: IAutoMovieVector3 = { x: 2, y: 3, z: 4 };
    const props: AutoMovieMotionRotorcraft.IFlight<Link> = {
      entity: quadrotor(),
      start: 12,
      course: {
        waypoints: [
          { time: 0, position, heading: 90 },
          { time: 2, position },
        ],
        mass: 4,
        inertia: { x: 1, y: 1, z: 1 },
        tilt: 30,
        rotors: [
          rotor("rear", 0, -1, "clockwise"),
          rotor("right", 1, 0, "counterclockwise"),
          rotor("front", 0, 1, "clockwise"),
          rotor("left", -1, 0, "counterclockwise"),
        ],
      },
    };
    const prepared = AutoMovieEngineMotionRotorcraft.prepare(props.course);
    if (!prepared.success) throw new Error(prepared.errors[0]?.fix);
    const flight = rotorcraftFlight(props);
    if (!flight.success) throw new Error(flight.errors[0]?.fix);
    assert.ok(prepared.value !== null && flight.value !== null);
    const plan = flight.value;
    equals(
      "hover cue names",
      plan.instants.map(({ name }): string => name),
      ["waypoint1", "waypoint2"],
    );
    predicate(
      "local hover timing is offset to the film clock",
      plan.entity === props.entity &&
        nclose(plan.start, 12) && nclose(plan.end, 14) &&
        nclose(plan.instants[0]!.time, 12) &&
        nclose(plan.instants[1]!.time, 14),
    );

    const sample = plan.pose(13);
    const [rear, right, front, left] = prepared.value.turns(1);
    predicate(
      "prepared blade degrees and body frame reach their named pose channels",
      nclose(sample.travels.rear!, rear!) &&
        nclose(sample.travels.right!, right!) &&
        nclose(sample.travels.front!, front!) &&
        nclose(sample.travels.left!, left!) &&
        qclose(sample.root.rotation, prepared.value.at(1).transform.rotation) &&
        qclose(sample.root.rotation, plan.rate(13)!.transform.rotation),
    );
    sample.root.position.y = 0;
    predicate(
      "blade endpoints hold and the body sample replays after later reads",
      nclose(plan.pose(11).travels.rear!, 0) &&
        nclose(plan.pose(15).travels.rear!, plan.pose(14).travels.rear!) &&
        vclose(plan.pose(13).root.position, position),
    );

    const rising = rotorcraftFlight({
      ...props,
      course: {
        ...props.course,
        waypoints: [
          { time: 0, position, velocity: { x: 0, y: 0, z: 0 } },
          { time: 1, position: { ...position, y: 4 } },
          {
            time: 2,
            position: { ...position, y: 7 },
            velocity: { x: 0, y: 4, z: 0 },
          },
        ],
      },
    });
    if (!rising.success) throw new Error(rising.errors[0]?.fix);
    assert.ok(rising.value !== null);
    const middle = rising.value.instants[1];
    predicate(
      "an intermediate local waypoint cues its film-time root pose",
      middle?.name === "waypoint2" &&
        nclose(middle.time, 13) &&
        vclose(rising.value.pose(13).root.position, { ...position, y: 4 }) &&
        vclose(rising.value.pose(15).root.position, { ...position, y: 7 }),
    );

    const moved = rotorcraftFlight({
      ...props,
      course: {
        ...props.course,
        waypoints: [
          props.course.waypoints[0]!,
          { time: 2, position: { ...position, z: 5 } },
        ],
      },
    });
    predicate(
      "the engine's waypoint diagnostic reaches the caller",
      !moved.success &&
        moved.errors[0]?.cause === "waypoints" &&
        moved.errors[0].axis === "waypoints[1].position" &&
        moved.errors[0].location?.filmTime === 14 &&
        vclose(moved.errors[0].location.point!, { ...position, z: 5 }) &&
        moved.value !== null && vclose(moved.value.pose(14).root.position, position),
    );
  });

  type Link = "body" | "front" | "right" | "rear" | "left";

  type Bone = IAutoMovieArticulatedRig.IBone<Link>;

  /** One paired rotor in the flight's authored order. */
  function rotor(
    link: Link,
    x: number,
    z: number,
    spin: AutoMovieMotionRotorcraft.IRotor<Link>["spin"],
  ): AutoMovieMotionRotorcraft.IRotor<Link> {
    return {
      link,
      position: { x, y: 0, z },
      spin,
      thrust: 10,
      moment: 1,
      speed: 2,
    };
  }

  /** A quadrotor rig whose continuous joints are listed clockwise from front. */
  function quadrotor(): IAutoMovieEntity<Link> {
    const blade: Bone["joint"] = {
      type: "continuous",
      axis: { x: 0, y: 1, z: 0 },
    };
    return {
      id: "quadrotor",
      profile: null,
      rig: {
        id: "quadrotor-rig",
        bones: [
          bone("body", null, 0, 0, { type: "fixed" }),
          bone("front", "body", 0, 1, blade),
          bone("right", "body", 1, 0, blade),
          bone("rear", "body", 0, -1, blade),
          bone("left", "body", -1, 0, blade),
        ],
      },
      bodies: [],
      sites: [],
      slots: [],
      effectors: [],
    };
  }

  /** One root or blade link in the test rig. */
  function bone(
    link: Link,
    parent: Link | null,
    x: number,
    z: number,
    joint: Bone["joint"],
  ): Bone {
    return {
      bone: link,
      parent,
      joint,
      rest: {
        translation: { x, y: 0, z },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
        scale: { x: 1, y: 1, z: 1 },
      },
    };
  }
});
