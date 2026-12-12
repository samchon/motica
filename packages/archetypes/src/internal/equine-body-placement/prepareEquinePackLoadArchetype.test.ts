import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetypeEquinePackLoad } from "../../animals/AutoMovieArchetypeEquinePackLoad";
import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeRide } from "../../core/AutoMovieArchetypeRide";
import { prepareEquinePackLoadArchetype } from "./prepareEquinePackLoadArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { readArchetypeOperation } from "../seeded-parameters/readArchetypeOperation";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

describe("prepareEquinePackLoadArchetype", (): void => {
  const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "pack" }, 77));
  const pad = horse.affordance("leftLoad");
  const width: number = pad.width ?? Number.NaN;
  const depth: number = pad.depth ?? Number.NaN;
  const load: AutoMovieArchetypeEquinePackLoad.ILoad = { length: width / 2, height: depth / 2, thickness: 0.2, mass: 30 };

  test("builds a box per side, its inner face's centre on its origin", (): void => {
    const prepared = requireArchetypeFixture(prepareEquinePackLoadArchetype(horse, load));
    for (const side of ["leftLoad", "rightLoad"] satisfies AutoMovieArchetypeEquinePackLoad.Side[]) {
      const model = prepared.models[side];
      assert.equal(model.parts.length, 1);
      const box = model.parts[0];
      assert.ok(box !== undefined && box.transform !== null && box.geometry.type === "primitive" && box.geometry.shape.type === "box");
      assert.ok(AutoMovieEngineVector3.distance(box.transform.translation, { x: 0, y: 0.1, z: 0 }) <= 1e-12);
      assert.equal(model.properties.mass, 30);
    }
  });

  test("carries each box on its load contact through the ride", (): void => {
    const prepared = requireArchetypeFixture(prepareEquinePackLoadArchetype(horse, load));
    const ride = readArchetypeOperation(AutoMovieArchetypeRide.along(horse, {
      start: { x: 0, z: 0, heading: 0 },
      startSpeed: 0,
      cruise: 1,
      endSpeed: 0,
      acceleration: 1,
      deceleration: 1,
      legs: [{ kind: "straight", length: 4 }],
    }));
    for (const t of [0, 1.3, ride.duration]) {
      const sample = ride.at(t);
      const at = prepared.at(sample);
      assert.deepEqual(at.leftLoad, AutoMovieArchetypeFrame.compose(sample.placement, sample.archetype.affordance("leftLoad").frame));
      assert.deepEqual(at.rightLoad, AutoMovieArchetypeFrame.compose(sample.placement, sample.archetype.affordance("rightLoad").frame));
    }
  });

  test("refuses a load that is not positive or does not fit the pad", (): void => {
    for (const each of [
      { ...load, length: 0 },
      { ...load, height: -1 },
      { ...load, thickness: 0 },
      { ...load, mass: 0 },
      { ...load, length: width + 0.01 },
      { ...load, height: depth + 0.01 },
    ])
      assertArchetypeRefused(prepareEquinePackLoadArchetype(horse, each));
  });

  test("admits a load that exactly fits the narrower pad and refuses a millimetre over on its own axis", (): void => {
    const right = horse.affordance("rightLoad");
    const fit: AutoMovieArchetypeEquinePackLoad.ILoad = {
      ...load,
      length: Math.min(width, right.width ?? Number.NaN),
      height: Math.min(depth, right.depth ?? Number.NaN),
    };
    assert.equal(prepareEquinePackLoadArchetype(horse, fit).success, true);
    for (const axis of ["length", "height"] as const)
      assertArchetypeRefused(
        prepareEquinePackLoadArchetype(horse, { ...fit, [axis]: fit[axis] + 0.001 }),
        { axis: `load.${axis}` },
      );
    assertArchetypeRefused(
      prepareEquinePackLoadArchetype(horse, { ...fit, mass: 0 }),
      { axis: "load.mass" },
    );
  });

  test("refuses a horse under no pack saddle", (): void => {
    const saddle = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "saddle" }, 77));
    assertArchetypeRefused(prepareEquinePackLoadArchetype(saddle, load), { axis: "tack" });
  });
});
