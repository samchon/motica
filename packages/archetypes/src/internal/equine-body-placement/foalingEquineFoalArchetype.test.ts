import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetypeEquineFoal } from "../../animals/AutoMovieArchetypeEquineFoal";
import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeRide } from "../../core/AutoMovieArchetypeRide";
import { createFoalArchetype } from "../equine-animation-data/createFoalArchetype";
import { posedQuadrupedBarrel } from "../quadruped-anatomy/posedQuadrupedBarrel";
import { foalingEquineFoalArchetype } from "./foalingEquineFoalArchetype";
import { afterEquineLibertyArchetype } from "./afterEquineLibertyArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { readArchetypeOperation } from "../seeded-parameters/readArchetypeOperation";

describe("foalingEquineFoalArchetype", (): void => {
  const mare = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "bare" }, 65));
  const foal = requireArchetypeFixture(createFoalArchetype({}, 66));
  const front = posedQuadrupedBarrel(foal, "trunk").to;
  const rear = posedQuadrupedBarrel(foal, "hindquarters").to;
  const restPitch: number = (Math.atan2(front.y - rear.y, front.z - rear.z) * 180) / Math.PI + 8;
  const ride = readArchetypeOperation(AutoMovieArchetypeRide.along(mare, {
    start: { x: 0, z: 0, heading: 0 },
    startSpeed: 0,
    cruise: 1,
    endSpeed: 0,
    acceleration: 1,
    deceleration: 1,
    legs: [{ kind: "straight", length: 3 }],
  }));
  const from: number = ride.duration + 1;
  const timing: AutoMovieArchetypeEquineFoal.IFoaling = {
    from,
    mare: { side: "left", down: 2, hold: 6 },
    delivery: from + 2.5,
    behind: 1.5,
    foal: {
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
        hind: { thirdDegrees: -80, fourthDegrees: 40, support: "projected" },
      },
    },
  };
  const { mare: lying, foal: born } = requireArchetypeFixture(foalingEquineFoalArchetype(mare, ride, foal, timing));

  test("keeps the admitted sternal rest without emitting a refused lateral roll", (): void => {
    const foalRide = requireArchetypeFixture(AutoMovieArchetypeRide.along(foal, ride.plan));
    const from: number = foalRide.duration + 1;
    const result = afterEquineLibertyArchetype(foal, foalRide, [], {
      from,
      rest: timing.foal,
      lateral: { side: "left", turnSeconds: 0, holdSeconds: 1, offset: 0, rollDegrees: 90, tuckDegrees: 30 },
    });
    assert.ok(!result.success);
    assert.deepEqual(result.errors.map((error) => error.path), ["$input.turnSeconds"]);
    assert.equal(result.value.duration, from + 5);
    assert.deepEqual(
      result.value.instants.filter((event) => event.label.startsWith("rest:")).map((event) => event.label),
      ["rest:bellyOn", "rest:riseStart", "rest:bellyOff", "rest:standing"],
    );
  });

  test("keeps the mare's admitted movement without adding delivery events when the foal's rest is refused", (): void => {
    const refused = foalingEquineFoalArchetype(mare, ride, foal, {
      ...timing,
      foal: { ...timing.foal, loweringSeconds: 0 },
    });
    assert.ok(!refused.success);
    assert.equal(refused.errors[0]?.path, "$input.loweringSeconds");
    assert.equal(refused.value.foal, null);
    assert.deepEqual(refused.value.mare.instants, lying.instants);
  });

  test("lies the mare down from the cue's start", (): void => {
    assert.equal(lying.duration, from + 2 + 6 + 2);
    assert.ok(lying.instants.some((instant): boolean => instant.label === "lie:down" && instant.time === from + 2));
  });

  test("delivers the foal lying, then plays the rest from the belly on", (): void => {
    // The rest's belly lands at its 2 s lowering; the foal plays the 3 s after it.
    assert.equal(born.duration, timing.delivery + 3);
    assert.deepEqual(born.instants, [
      { time: timing.delivery, label: "foal:delivered" },
      { label: "rest:riseStart", time: timing.delivery + 1 },
      { label: "rest:bellyOff", time: timing.delivery + 1 },
      { label: "rest:standing", time: timing.delivery + 3 },
    ]);
  });

  test("places the foal behind the halted mare", (): void => {
    const halt = ride.at(ride.duration).placement;
    const behind = AutoMovieArchetypeFrame.point(halt, { x: 0, y: 0, z: -1.5 });
    for (const t of [0, timing.delivery, born.duration])
      assert.ok(AutoMovieEngineVector3.distance(born.at(t).placement.translation, behind) <= 1e-12, `t = ${t}`);
  });
});
