import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeRide } from "../../core/AutoMovieArchetypeRide";
import { createFoalArchetype } from "../equine-animation-data/createFoalArchetype";
import { EQUINE_FOAL_FOLLOW_STEP } from "./EQUINE_FOAL_FOLLOW_STEP";
import { followEquineFoalArchetype } from "./followEquineFoalArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { readArchetypeOperation } from "../seeded-parameters/readArchetypeOperation";

describe("followEquineFoalArchetype", (): void => {
  const mare = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "bare" }, 67));
  const foal = requireArchetypeFixture(createFoalArchetype({ age: 60 }, 68));
  const ride = readArchetypeOperation(AutoMovieArchetypeRide.along(mare, {
    start: { x: 0, z: 0, heading: 0 },
    startSpeed: 0,
    cruise: 1,
    endSpeed: 0,
    acceleration: 1,
    deceleration: 1,
    legs: [{ kind: "straight", length: 6 }],
  }));

  test("keeps the foal at its offset beside and behind the mare at every sampled step", (): void => {
    for (const side of ["left", "right"] satisfies ("left" | "right")[]) {
      const sign: number = side === "left" ? 1 : -1;
      const follow = requireArchetypeFixture(followEquineFoalArchetype(foal, ride, { side, out: 1, back: 2 }));
      for (let k: number = 0; k * EQUINE_FOAL_FOLLOW_STEP <= ride.duration; k++) {
        const time: number = k * EQUINE_FOAL_FOLLOW_STEP;
        const wanted = AutoMovieArchetypeFrame.point(ride.at(time).placement, { x: sign, y: 0, z: -2 });
        const shown = follow.at(time).placement.translation;
        assert.ok(Math.hypot(shown.x - wanted.x, shown.z - wanted.z) <= 1e-6, `${side} t = ${time}`);
      }
    }
  });

  test("lasts as long as the mare's ride", (): void => {
    const follow = requireArchetypeFixture(followEquineFoalArchetype(foal, ride, { side: "left", out: 1, back: 2 }));
    assert.ok(Math.abs(follow.duration - ride.duration) <= 1e-9);
  });
});
