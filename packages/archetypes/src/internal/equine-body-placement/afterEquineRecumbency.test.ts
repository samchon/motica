import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";

import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { AutoMovieArchetypeRide } from "../../core/AutoMovieArchetypeRide";
import { afterEquineRecumbency } from "./afterEquineRecumbency";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { readArchetypeOperation } from "../seeded-parameters/readArchetypeOperation";

describe("afterEquineRecumbency", (): void => {
  const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "bare" }, 61));
  const ride = readArchetypeOperation(AutoMovieArchetypeRide.along(horse, {
    start: { x: 0, z: 0, heading: 0 },
    startSpeed: 0,
    cruise: 1,
    endSpeed: 0,
    acceleration: 1,
    deceleration: 1,
    legs: [{ kind: "straight", length: 3 }],
  }));
  const from: number = ride.duration + 1;
  const lie = requireArchetypeFixture(afterEquineRecumbency(horse, ride, { from, side: "left", down: 2, hold: 3 }));

  test("lies down, holds and rises over its seconds, marking each", (): void => {
    assert.equal(lie.duration, from + 2 + 3 + 2);
    const marks = lie.instants.filter((instant): boolean => instant.label.startsWith("lie:"));
    assert.deepEqual(marks, [
      { time: from + 2, label: "lie:down" },
      { time: from + 5, label: "lie:rise" },
      { time: from + 7, label: "lie:standing" },
    ]);
    assert.equal(lie.plan, ride.plan);
  });

  test("shows the halted ride before and after the recumbency", (): void => {
    for (const t of [0, ride.duration / 2, from])
      assert.deepEqual(lie.at(t).placement, ride.at(Math.min(t, ride.duration)).placement, `t = ${t}`);
    assert.deepEqual(lie.at(lie.duration + 1).placement, ride.at(ride.duration).placement);
  });

  test("lies the horse a quarter turn onto its side about its long axis, resting on the floor", (): void => {
    const halt = ride.at(ride.duration).placement;
    const held = lie.at(from + 3).placement;
    const turn = AutoMovieEngineQuaternion.multiply(held.rotation, AutoMovieEngineQuaternion.inverse(halt.rotation));
    const degrees: number = (2 * Math.acos(Math.min(1, Math.abs(turn.w))) * 180) / Math.PI;
    assert.ok(Math.abs(degrees - 90) <= 1e-9);
    // About the horizontal heading: no vertical component in the axis.
    assert.ok(Math.abs(turn.y) <= 1e-12);
    // Lying holds one placement through the whole recumbency.
    assert.deepEqual(lie.at(from + 0.5).placement, held);
    assert.deepEqual(lie.at(from + 6).placement, held);
  });

  test("lies on the other side for the right", (): void => {
    const right = requireArchetypeFixture(afterEquineRecumbency(horse, ride, { from, side: "right", down: 2, hold: 3 }));
    const left = lie.at(from + 3).placement.rotation;
    const other = right.at(from + 3).placement.rotation;
    assert.ok(Math.abs(Math.abs(left.x * other.x + left.y * other.y + left.z * other.z + left.w * other.w) - 1) > 1e-6);
  });

  test("refuses a start before the halt, a transition that is not positive and a negative hold", (): void => {
    for (const cue of [
      { from: ride.duration / 2, side: "left", down: 2, hold: 3 },
      { from, side: "left", down: 0, hold: 3 },
      { from, side: "left", down: 2, hold: -1 },
    ] satisfies Parameters<typeof afterEquineRecumbency>[2][])
    {
      const refused = afterEquineRecumbency(horse, ride, cue);
      assert.ok(!refused.success);
      assert.equal(refused.value, ride);
      assert.equal(refused.errors[0]?.domain, "archetype");
    }
    assert.equal(requireArchetypeFixture(afterEquineRecumbency(horse, ride, { from, side: "left", down: 2, hold: 0 })).duration, from + 4);
  });
});
