import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { AutoMovieArchetypeEquineFoal } from "../../animals/AutoMovieArchetypeEquineFoal";
import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { AutoMovieArchetypeRide } from "../../core/AutoMovieArchetypeRide";
import { createFoalArchetype } from "../equine-animation-data/createFoalArchetype";
import { posedQuadrupedBarrel } from "../quadruped-anatomy/posedQuadrupedBarrel";
import { foalingEquineFoalArchetype } from "./foalingEquineFoalArchetype";
import { nursedEquineFoalArchetype } from "./nursedEquineFoalArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { readArchetypeOperation } from "../seeded-parameters/readArchetypeOperation";

describe("nursedEquineFoalArchetype", (): void => {
  const mare = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "bare" }, 69));
  const foal = requireArchetypeFixture(createFoalArchetype({}, 70));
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
    behind: 2.5,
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
  const both: number = Math.max(born.duration, lying.duration);

  test("waits for both to stand, then walks the foal round to the flank", (): void => {
    const nursed = requireArchetypeFixture(nursedEquineFoalArchetype(foal, born, lying, { side: "left", duration: 4 }));
    assert.ok(nursed.duration > both);
    for (const t of [0, timing.delivery, both - 0.5]) assert.deepEqual(nursed.at(t).placement, born.at(t).placement, `t = ${t}`);
    // Every born instant is kept; the walk's own follow after both stand.
    for (const instant of born.instants) assert.ok(nursed.instants.some((each): boolean => each.label === instant.label && each.time === instant.time), instant.label);
    for (const instant of nursed.instants.slice(born.instants.length)) assert.ok(instant.time >= both, instant.label);
  });

  test("refuses a foal standing too near the udder to walk round", (): void => {
    const near = requireArchetypeFixture(foalingEquineFoalArchetype(mare, ride, foal, { ...timing, behind: -0.5 })).foal;
    const refused = nursedEquineFoalArchetype(foal, near, lying, { side: "left", duration: 4 });
    assert.ok(!refused.success);
    assert.equal(refused.errors[0]?.path, "$input.suckle");
    assert.equal(refused.value, near);
  });
});
