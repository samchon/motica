import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieTransform, IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeRide } from "../../core/AutoMovieArchetypeRide";
import { EQUINE_ENCOUNTER_REGIONS } from "./EQUINE_ENCOUNTER_REGIONS";
import { barEquineEncounter } from "./barEquineEncounter";
import { bittenEquineEncounter } from "./bittenEquineEncounter";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { readArchetypeOperation } from "../seeded-parameters/readArchetypeOperation";

describe("bittenEquineEncounter", (): void => {
  const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "bare", tempo: 0 }, 17));
  const stand = (x: number, heading: number) =>
    readArchetypeOperation(AutoMovieArchetypeRide.along(horse, {
      start: { x, z: 0, heading },
      startSpeed: 0,
      cruise: 0.2,
      endSpeed: 0,
      acceleration: 2,
      deceleration: 2,
      legs: [{ kind: "straight", length: 0.05 }],
    })).at(0);
  // The biter faces the other's flank from 1.6 m to its left.
  const biter = stand(-1.6, 90);
  const other = stand(0, 0);

  test("bites the region's surface, within the bar and on the biter's side", (): void => {
    const target: IAutoMovieVector3 = bittenEquineEncounter(biter, other, "barrel");
    const bar = barEquineEncounter(other.archetype, EQUINE_ENCOUNTER_REGIONS.barrel.bar);
    const start: IAutoMovieVector3 = AutoMovieArchetypeFrame.point(other.placement, bar.from);
    const end: IAutoMovieVector3 = AutoMovieArchetypeFrame.point(other.placement, bar.to);
    const axis: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(end, start);
    const share: number = AutoMovieEngineVector3.dot(AutoMovieEngineVector3.subtract(target, start), axis) / AutoMovieEngineVector3.dot(axis, axis);
    assert.ok(share >= 0.1 - 1e-9 && share <= 0.9 + 1e-9);
    // The other's barrel runs along +z at x = 0, so the biter's side is -x.
    assert.ok(target.x < other.placement.translation.x);
  });

  test("moves rigidly with both horses", (): void => {
    const motion: IAutoMovieTransform = {
      translation: { x: 5, y: 0, z: -3 },
      rotation: AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(40),
      scale: { x: 1, y: 1, z: 1 },
    };
    const move = (sample: typeof biter) => ({ ...sample, placement: AutoMovieArchetypeFrame.compose(motion, sample.placement) });
    const still: IAutoMovieVector3 = bittenEquineEncounter(biter, other, "neck");
    const moved: IAutoMovieVector3 = bittenEquineEncounter(move(biter), move(other), "neck");
    assert.ok(AutoMovieEngineVector3.distance(moved, AutoMovieArchetypeFrame.point(motion, still)) <= 1e-9);
  });
});
