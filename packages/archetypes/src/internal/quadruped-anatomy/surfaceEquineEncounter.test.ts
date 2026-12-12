import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieTransform, IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetypeEquineEncounterCue } from "../../animals/AutoMovieArchetypeEquineEncounterCue";
import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeRide } from "../../core/AutoMovieArchetypeRide";
import { EQUINE_ENCOUNTER_REGIONS } from "./EQUINE_ENCOUNTER_REGIONS";
import { barEquineEncounter } from "./barEquineEncounter";
import { surfaceEquineEncounter } from "./surfaceEquineEncounter";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { readArchetypeOperation } from "../seeded-parameters/readArchetypeOperation";

describe("surfaceEquineEncounter", (): void => {
  const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "bare", tempo: 0 }, 43));
  const ride = readArchetypeOperation(AutoMovieArchetypeRide.along(horse, {
    start: { x: 0, z: 0, heading: 30 },
    startSpeed: 0,
    cruise: 0.2,
    endSpeed: 0,
    acceleration: 2,
    deceleration: 2,
    legs: [{ kind: "straight", length: 0.05 }],
  }));
  const sample = ride.at(ride.duration);
  /** The region's bar ends in the world. */
  function ends(region: AutoMovieArchetypeEquineEncounterCue.Region): { start: IAutoMovieVector3; end: IAutoMovieVector3 } {
    const bar = barEquineEncounter(sample.archetype, EQUINE_ENCOUNTER_REGIONS[region].bar);
    return { start: AutoMovieArchetypeFrame.point(sample.placement, bar.from), end: AutoMovieArchetypeFrame.point(sample.placement, bar.to) };
  }
  /** The share of the bar a point projects onto, from its start. */
  function share(region: AutoMovieArchetypeEquineEncounterCue.Region, point: IAutoMovieVector3): number {
    const { start, end } = ends(region);
    const axis: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(end, start);
    return AutoMovieEngineVector3.dot(AutoMovieEngineVector3.subtract(point, start), axis) / AutoMovieEngineVector3.dot(axis, axis);
  }
  const beside: IAutoMovieVector3 = AutoMovieEngineVector3.add(sample.placement.translation, { x: 3, y: 1, z: 0.5 });

  test("lands on each region's own share of its bar, on the side toward the point", (): void => {
    const regions: readonly AutoMovieArchetypeEquineEncounterCue.Region[] = ["neck", "head", "shoulder", "barrel", "hindquarters"];
    for (const region of regions) {
      const surface = surfaceEquineEncounter(sample, region, beside, false);
      assert.ok(Math.abs(share(region, surface.point) - EQUINE_ENCOUNTER_REGIONS[region].along) <= 1e-9, region);
      assert.ok(Math.abs(AutoMovieEngineVector3.length(surface.normal) - 1) <= 1e-9, region);
      assert.ok(AutoMovieEngineVector3.dot(surface.normal, AutoMovieEngineVector3.subtract(beside, surface.point)) > 0, region);
    }
  });

  test("faces a point along the bar, kept a tenth inside either end", (): void => {
    const { start, end } = ends("barrel");
    const past: IAutoMovieVector3 = AutoMovieEngineVector3.add(AutoMovieEngineVector3.prepareLerp(start, end)(3), { x: 0, y: 2, z: 0 });
    const before: IAutoMovieVector3 = AutoMovieEngineVector3.add(AutoMovieEngineVector3.prepareLerp(start, end)(-2), { x: 0, y: 2, z: 0 });
    const inside: IAutoMovieVector3 = AutoMovieEngineVector3.add(AutoMovieEngineVector3.prepareLerp(start, end)(0.3), { x: 0, y: 2, z: 0 });
    assert.ok(Math.abs(share("barrel", surfaceEquineEncounter(sample, "barrel", past, true).point) - 0.9) <= 1e-9);
    assert.ok(Math.abs(share("barrel", surfaceEquineEncounter(sample, "barrel", before, true).point) - 0.1) <= 1e-9);
    assert.ok(Math.abs(share("barrel", surfaceEquineEncounter(sample, "barrel", inside, true).point) - 0.3) <= 1e-9);
  });

  test("moves with the sample's placement", (): void => {
    const turn = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(70);
    const moved: IAutoMovieTransform = AutoMovieArchetypeFrame.compose(
      { translation: { x: 1, y: 0, z: -2 }, rotation: turn, scale: { x: 1, y: 1, z: 1 } },
      sample.placement,
    );
    const carry = (point: IAutoMovieVector3): IAutoMovieVector3 =>
      AutoMovieEngineVector3.add({ x: 1, y: 0, z: -2 }, AutoMovieEngineQuaternion.rotateVector(turn, point));
    const original = surfaceEquineEncounter(sample, "neck", beside, false);
    const carried = surfaceEquineEncounter({ ...sample, placement: moved }, "neck", carry(beside), false);
    assert.ok(AutoMovieEngineVector3.distance(carried.point, carry(original.point)) <= 1e-9);
    assert.ok(AutoMovieEngineVector3.distance(carried.normal, AutoMovieEngineQuaternion.rotateVector(turn, original.normal)) <= 1e-9);
  });
});
