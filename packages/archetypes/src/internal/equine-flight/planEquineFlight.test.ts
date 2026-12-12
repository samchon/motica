import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import type { AutoMovieArchetypeQuadrupedFooting } from "../../animals/AutoMovieArchetypeQuadrupedFooting";
import { admitEquineJump } from "./admitEquineJump";
import type { IEquineJumpRequest } from "./IEquineJumpRequest";
import { shortfallEquineObstacle } from "./shortfallEquineObstacle";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { readArchetypeOperation } from "../seeded-parameters/readArchetypeOperation";

describe("planEquineFlight", (): void => {
  const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "bare" }, 87));
  /** A level floor and one 0.8 m rail across the leg at the given distance. */
  function footing(z: number): AutoMovieArchetypeQuadrupedFooting.IScene {
    return {
      planes: [{ id: "floor", origin: { x: 0, y: 0, z: 0 }, x: [-10, 10], z: [-10, 60], slope: { x: 0, z: 0 } }],
      poles: [{ id: "rail", from: { x: -1.5, y: 0.8, z }, to: { x: 1.5, y: 0.8, z }, radius: 0.05 }],
    };
  }
  /** A constant 5 m/s canter along +Z over a 40 m leg that jumps its obstacles. */
  function route(z: number): AutoMovieArchetypeQuadruped.IRideTrajectory {
    return {
      start: { x: 0, z: 0, heading: 0 },
      startSpeed: 5,
      cruise: 5,
      endSpeed: 5,
      acceleration: 1,
      deceleration: 1,
      legs: [{ kind: "straight", length: 40, gait: "canter", equineFootwork: { kind: "jump", clearance: 0.1 } }],
      footing: footing(z),
    };
  }

  test("flies the displayed body over the rail by the clearance, naming the jump's events in order", (): void => {
    const trajectory = route(20);
    const ride = readArchetypeOperation(AutoMovieArchetypeQuadruped.ride(horse, trajectory));
    const second = (label: string): number => {
      const instant = ride.instants.find((each): boolean => each.label === label);
      assert.ok(instant !== undefined, label);
      return instant.time;
    };
    const [approach, takeoff, landing, recovery] = ["jumpApproach", "jumpTakeoff", "jumpLanding", "jumpRecovery"].map(second);
    assert.ok(approach !== undefined && takeoff !== undefined && landing !== undefined && recovery !== undefined);
    assert.ok(approach < takeoff && takeoff < landing && landing < recovery);
    const leg = trajectory.legs[0];
    assert.ok(leg !== undefined && leg.equineFootwork?.kind === "jump");
    const request: IEquineJumpRequest | undefined = requireArchetypeFixture(
      admitEquineJump("Horse", 0, leg, leg.equineFootwork, ride.plan, trajectory.footing),
    );
    assert.ok(request !== undefined);
    const extra: number = shortfallEquineObstacle(ride.plan, request.start, request.obstacles, request.clearance, takeoff, landing, (t: number) => {
      const sample = ride.at(t);
      return { parts: sample.archetype.parts, placement: sample.placement };
    });
    assert.ok(extra <= 1e-9, `short by ${extra} s`);
  });

  test("refuses a rail no canter stride can take off before", (): void => {
    assert.ok(!AutoMovieArchetypeQuadruped.ride(horse, route(0.5)).success);
  });
});
