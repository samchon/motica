import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";

import {
  AutoMovieEngineMotionPath,
  AutoMovieEngineMotionTraffic as Traffic,
} from "../index";

function run(props: Traffic.IProps): Traffic.IDrive[] {
  const result = Traffic.prepare(props);
  if (!result.success) throw new Error(`${result.errors[0]!.axis} ${result.errors[0]!.fix}`);
  assert.ok(result.value !== null);
  return result.value;
}

function lane(id: string, x: number, z: number, endX: number, endZ: number): Traffic.ILane {
  const path = AutoMovieEngineMotionPath.prepare({
    points: [
      { x, y: 0, z },
      { x: endX, y: 0, z: endZ },
    ],
    join: "straight",
  });
  if (!path.success) throw new Error(path.errors[0]!.fix);
  assert.ok(path.value !== null);
  return { id, path: path.value, width: 3, limit: 20 };
}

function car(id: string, lane: string, distance: number, speed: number, extra: Partial<Traffic.IVehicle> = {}): Traffic.IVehicle {
  return {
    id,
    lane,
    distance,
    speed,
    start: 0,
    length: 4,
    width: 1.8,
    ...extra,
  };
}

describe("AutoMovieEngineMotionTraffic.prepare", (): void => {
  /**
   * Verify traffic decisions and occupancy on small authored networks.
   *
   * Scenarios:
   * 1. IDM at equal speeds holds its analytical equilibrium gap.
   * 2. A fast approach to a red-light queue preserves bumper order. Inserting
   *    an overlapping vehicle refuses with a measured entry distance.
   * 3. MOBIL takes a clear passing lane and rejects a change that would force
   *    a close follower to brake too hard.
   * 4. A red light stops at its line and a priority crossing serializes travel.
   * 5. A connected fork selects the authored branch without a position jump.
   * 6. The same seed and reversed reads reproduce the prepared drive.
   */
  test("verify traffic decisions and occupancy on small authored networks", (): void => {
    const main: Traffic.ILane = lane("main", 0, 0, 0, 250);
    const pace: number = 10;
    const desired: number = Traffic.DRIVER.gap + pace * Traffic.DRIVER.headway;
    // With equal speeds the closing term is zero. Set a = 0 in IDM and
    // solve for the net bumper gap using the follower's 20 m/s desired speed.
    const gap: number = desired / Math.sqrt(1 - (pace / 20) ** 4);
    const leader: Traffic.IVehicle = car("leader", "main", 80, pace, {
      haste: 0.5,
    });
    const follower: Traffic.IVehicle = car("follower", "main", 76 - gap, pace);
    const equilibrium: Traffic.IDrive[] = run({
      lanes: [main],
      vehicles: [leader, follower],
      start: 0,
      end: 2.3,
      step: 0.2,
    });
    assert.ok([0, 1.35, 2.3].every((t: number): boolean =>
      nclose(equilibrium[1]!.distance(t), follower.distance + pace * t, 1e-8) &&
      nclose(equilibrium[1]!.gap(t), gap, 1e-8),
    ), "IDM equilibrium");
    assert.equal(equilibrium[0]!.gap(1), Infinity, "no vehicle ahead");

    const queue: Traffic.IDrive[] = run({
      lanes: [main],
      vehicles: [
        car("stopped", "main", 40, 0),
        car("approaching", "main", 28, 25),
      ],
      signals: [{ lane: "main", distance: 40, light: () => "red" }],
      start: 0,
      end: 2,
      step: 0.5,
    });
    assert.ok(Array.from({ length: 16 }, (_, i: number) => i / 8).every((t: number): boolean =>
      queue[1]!.distance(t) <= queue[0]!.distance(t) - 4 + 1e-12 && queue[1]!.gap(t) >= -1e-12,
    ), "no bumper overlap between keys");
    const overlapping = Traffic.prepare({
      lanes: [main],
      vehicles: [leader, { ...follower, distance: 78 }],
      start: 0,
      end: 1,
    });
    assert.ok(!overlapping.success && overlapping.errors[0]!.cause === "overlap" &&
      overlapping.errors[0]!.axis === "vehicles[0].distance" && overlapping.errors[0]!.value === 80 && overlapping.errors[0]?.feasible?.minimum === 82, "overlapping entry is refused");

    const left: Traffic.ILane = lane("left", -4, 0, -4, 250);
    const ego: Traffic.IVehicle = car("ego", "main", 20, 10, {
      driver: { ...Traffic.DRIVER, change: 1.2 },
    });
    const moving: Traffic.IProps = {
      lanes: [{ ...main, left: "left" }, left],
      vehicles: [car("lead", "main", 47, 10, { haste: 0.5 }), ego],
      start: 0,
      end: 1.6,
      step: 0.2,
    };
    const changing: Traffic.IDrive = run(moving)[1]!;
    assert.ok(changing.events[0]?.type === "changeLeft" && changing.events[0].time === 0 &&
      changing.lane(0.6) === "main" && nclose(changing.at(0.6).transform.position.x, -2, 1e-10) &&
      changing.lane(1.2) === "left" && nclose(changing.at(1.2).transform.position.x, -4, 1e-10), "a passing blend has the geometric halfway pose and completes on its key");
    const unsafe: Traffic.IDrive = run({
      ...moving,
      end: 1.2,
      vehicles: [...moving.vehicles, car("fast", "left", 12.8, 17)],
    })[1]!;
    assert.ok(!unsafe.events.some(({ type }): boolean => type === "changeLeft") && unsafe.lane(1) === "main", "an unsafe target-lane follower vetoes the change");

    const stopped: Traffic.IDrive = run({
      lanes: [main],
      vehicles: [car("stopping", "main", 17, 10)],
      signals: [
        {
          lane: "main",
          distance: 20,
          light: (t: number) => t < 2 ? "red" : "green",
        },
      ],
      start: 0,
      end: 3,
      step: 0.5,
    })[0]!;
    assert.ok(nclose(stopped.distance(1.75), 20, 1e-9) &&
      nclose(stopped.at(1.75).velocity.z, 0, 1e-9) && stopped.distance(2.5) > 20 &&
      stopped.events.some(({ type, time }): boolean => type === "stop" && time < 2) &&
      stopped.events.some(({ type, time }): boolean => type === "go" && time === 2), "red stop and green departure");

    const east: Traffic.ILane = lane("east", -20, 20, 80, 20);
    const crossing: Traffic.IDrive[] = run({
      lanes: [main, east],
      vehicles: [car("north", "main", 18, 6), car("east", "east", 18, 6)],
      crossings: [
        {
          priority: true,
          spans: [
            { lane: "main", from: 18, to: 22 },
            { lane: "east", from: 18, to: 22 },
          ],
        },
      ],
      start: 0,
      end: 4,
      step: 0.5,
    });
    assert.ok(crossing[0]!.distance(0.25) > 18 && nclose(crossing[1]!.distance(0.25), 18, 1e-9) &&
      crossing[1]!.distance(3.5) > 18 && Array.from({ length: 79 }, (_, i: number) => i * 0.05).every((t: number): boolean =>
        crossing.filter((drive: Traffic.IDrive): boolean => drive.distance(t) > 18 && drive.distance(t) - 4 < 22).length <= 1,
      ), "priority protects the whole occupied crossing span");

    const start: Traffic.ILane = lane("approach", 0, 0, 0, 20);
    const straight: Traffic.ILane = lane("straight", 0, 20, 0, 100);
    const fork: Traffic.ILane = lane("fork", 0, 20, 80, 20);
    const routed: Traffic.IDrive = run({
      lanes: [{ ...start, next: ["straight", "fork"] }, straight, fork],
      vehicles: [
        car("routed", "approach", 19, 10, { haste: 0.5, route: ["fork"] }),
      ],
      start: 0,
      end: 1,
      step: 0.25,
    })[0]!;
    assert.ok(routed.lane(0.125) === "approach" && routed.lane(0.25) === "fork" &&
      nclose(routed.at(0.125).transform.position.z, 19.5, 1e-9) &&
      nclose(routed.at(0.25).transform.position.z, 20, 1e-9) && nclose(routed.distance(0.25), 0, 1e-9), "the joined branch is selected at its shared end");

    const seeded: Traffic.IProps = {
      lanes: [main],
      vehicles: [car("seeded", "main", 0, 0, { start: 0.375 })],
      start: 0,
      end: 1.5,
      step: 0.25,
      seed: "traffic",
    };
    const forward: Traffic.IDrive = run(seeded)[0]!;
    const backward: Traffic.IDrive = run(seeded)[0]!;
    assert.ok(forward.start === 0.375 && nclose(forward.distance(0.25), 0, 1e-12) &&
      [1.2, 0.58, 0.375].every((t: number): boolean => nclose(forward.distance(t), backward.distance(t), 1e-12)), "the seed and random-access reader are deterministic");
  });
});
