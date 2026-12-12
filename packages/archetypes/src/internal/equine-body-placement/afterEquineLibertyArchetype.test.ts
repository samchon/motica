import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { AutoMovieArchetypeEquineLibertyCue } from "../../animals/AutoMovieArchetypeEquineLibertyCue";
import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { AutoMovieArchetypeRide } from "../../core/AutoMovieArchetypeRide";
import { afterEquineStanceArchetype } from "../equine-footing/afterEquineStanceArchetype";
import { posedQuadrupedBarrel } from "../quadruped-anatomy/posedQuadrupedBarrel";
import { afterEquineLibertyArchetype } from "./afterEquineLibertyArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { readArchetypeOperation } from "../seeded-parameters/readArchetypeOperation";

describe("afterEquineLibertyArchetype", (): void => {
  const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "bare" }, 59));
  const front = posedQuadrupedBarrel(horse, "trunk").to;
  const rear = posedQuadrupedBarrel(horse, "hindquarters").to;
  const restPitch: number = (Math.atan2(front.y - rear.y, front.z - rear.z) * 180) / Math.PI;
  const ride = readArchetypeOperation(AutoMovieArchetypeRide.along(horse, {
    start: { x: 0, z: 0, heading: 0 },
    startSpeed: 0,
    cruise: 1,
    endSpeed: 0,
    acceleration: 1,
    deceleration: 1,
    legs: [{ kind: "straight", length: 3 }],
  }));
  const rest: AutoMovieArchetypeEquineLibertyCue.Rest = {
    loweringSeconds: 2,
    restingSeconds: 1,
    risingSeconds: 2,
    restPitch,
    windows: {
      body: { startShare: 0, endShare: 1 },
      fore: { startShare: 0, endShare: 1 },
      hind: { startShare: 0, endShare: 1 },
    },
    folded: {
      fore: { thirdDegrees: -110, fourthDegrees: 5, support: "projected" },
      hind: { thirdDegrees: -105, fourthDegrees: 55, support: "projected" },
    },
  };

  test("plays the stance alone without a recline", (): void => {
    const liberty = requireArchetypeFixture(afterEquineLibertyArchetype(horse, ride, []));
    const stance = requireArchetypeFixture(afterEquineStanceArchetype(horse, ride, []));
    assert.equal(liberty.duration, stance.duration);
    assert.deepEqual(liberty.instants, stance.instants);
  });

  test("reclines after the halt for the rest's whole clip, marking its events", (): void => {
    const from: number = ride.duration + 1;
    const liberty = requireArchetypeFixture(afterEquineLibertyArchetype(horse, ride, [], { from, rest }));
    assert.equal(liberty.duration, from + 5);
    const labels: string[] = liberty.instants.filter((instant): boolean => instant.label.startsWith("rest:")).map((instant): string => instant.label);
    assert.deepEqual(labels, ["rest:bellyOn", "rest:riseStart", "rest:bellyOff", "rest:standing"]);
    const times: number[] = liberty.instants.map((instant): number => instant.time);
    assert.deepEqual(times, [...times].sort((p: number, q: number): number => p - q));
    // Before the recline, the halted stance shows.
    const stance = requireArchetypeFixture(afterEquineStanceArchetype(horse, ride, []));
    assert.deepEqual(liberty.at(from - 0.5).placement, stance.at(from - 0.5).placement);
    // The sternal rest keeps the halt's placement.
    assert.deepEqual(liberty.at(from + 2.5).placement, ride.at(ride.duration).placement);
  });

  test("refuses a recline before the halt or the last row", (): void => {
    const duringRide = afterEquineLibertyArchetype(horse, ride, [], { from: ride.duration / 2, rest });
    assert.ok(!duringRide.success);
    assert.equal(duringRide.errors[0]?.path, "$input.from");
    assert.deepEqual(duringRide.value.instants, ride.instants);
    const row: AutoMovieArchetypeEquineLibertyCue.IKneel = { kind: "kneel", from: ride.duration, entry: 1, hold: 1, exit: 1 };
    const duringStance = afterEquineLibertyArchetype(horse, ride, [row], { from: ride.duration + 2, rest });
    assert.ok(!duringStance.success);
    assert.equal(duringStance.errors[0]?.path, "$input.from");
    const stance = requireArchetypeFixture(afterEquineStanceArchetype(horse, ride, [row]));
    assert.deepEqual(duringStance.value.instants, stance.instants);
  });

  test("keeps the base ride and reports independent malformed stance and recline times", (): void => {
    const row: AutoMovieArchetypeEquineLibertyCue.IKneel = { kind: "kneel", from: ride.duration, entry: 0, hold: 1, exit: 1 };
    const duringStance = afterEquineLibertyArchetype(horse, ride, [row], { from: ride.duration + 1, rest });
    assert.ok(!duringStance.success);
    assert.deepEqual(duringStance.errors.map((error) => error.path), ["$input.phases", "$input.from"]);
    assert.equal(duringStance.value, ride);
  });
});
