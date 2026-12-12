import type { IAutoMovieResult } from "@automovie/interface";

import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeBandSweep } from "../test/archetypes/archetypeBandSweep";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { assertArchetypeSurfaces } from "../test/archetypes/assertArchetypeSurfaces";
import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import type { AutoMovieArchetypeProjectile } from "../../weapons/AutoMovieArchetypeProjectile";
import { createProjectileArchetype } from "./createProjectileArchetype";
import { requireArchetypeFixture } from "./requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

type Projectile = Extract<ReturnType<typeof createProjectileArchetype>, IAutoMovieResult.ISuccess<unknown>>["value"];

const INCH: number = AutoMovieArchetypeUnits.INCH;

function make(kind: AutoMovieArchetypeProjectile.Kind, seed: number): Projectile {
  return requireArchetypeFixture(createProjectileArchetype({ kind }, seed));
}

function length(kind: AutoMovieArchetypeProjectile.Kind, axis: "x" | "y"): (seed: number) => number {
  return (seed: number): number => archetypeExtent(make(kind, seed), axis).size;
}

function mass(kind: AutoMovieArchetypeProjectile.Kind): (seed: number) => number {
  return (seed: number): number => make(kind, seed).body.mass;
}

function aperture(kind: AutoMovieArchetypeProjectile.Kind, id: "body" | "shaft"): (seed: number) => number {
  return (seed: number): number => make(kind, seed).affordance(id).aperture!;
}

/**
 * The lightest bolt: a 13.6 mm ash shaft 0.36 m long less its 77 mm steel
 * point, at 680 and 7850 kg/m³, the point a cone.
 */
const LIGHTEST_BOLT: number =
  Math.PI * 0.0068 * 0.0068 * (0.36 - 0.077) * 680 + ((0.0136 * 0.0136 * 0.077) / 3) * 7850;

describe("createProjectileArchetype", (): void => {
  test("draws every projectile inside its cited size and weight", (): void => {
    assert.deepEqual(
      archetypeBandSweep(
        (
          [
            ["ball diameter", 0.66 * INCH, 0.72 * INCH, length("ball", "x")],
            ["ball pinch", 0.66 * INCH, 0.72 * INCH, aperture("ball", "body")],
            ["ball mass", AutoMovieArchetypeUnits.POUND / 14, AutoMovieArchetypeUnits.POUND / 14, mass("ball")],
            ["arrow length", 0.715, 0.854, length("arrow", "y")],
            ["arrow shaft", 0.011, 0.013, aperture("arrow", "shaft")],
            ["arrow mass", 0.05, 0.0625, mass("arrow")],
            ["bolt length", 0.36, 0.437, length("bolt", "y")],
            ["bolt shaft", 0.0136, 0.0136, aperture("bolt", "shaft")],
            ["bolt mass", LIGHTEST_BOLT, 0.074, mass("bolt")],
            ["grenade body", 2.5 * INCH, 2.5 * INCH, length("grenade", "x")],
            ["grenade length", 3.53 * INCH, 3.53 * INCH, length("grenade", "y")],
            ["grenade mass", 14 * AutoMovieArchetypeUnits.OUNCE, 14 * AutoMovieArchetypeUnits.OUNCE, mass("grenade")],
            ["shot diameter", 3.58 * INCH, 4.52 * INCH, length("roundShot", "x")],
          ] satisfies [string, number, number, (seed: number) => number][]
        ).map(([name, minimum, maximum, measure]) => ({
          name,
          minimum,
          maximum,
          source: "the cited records",
          measure,
        })),
      ),
      [],
    );
  });

  test("rests balls on the floor and puts nock and tip at a shaft's ends", (): void => {
    for (const seed of [0, 1, 2]) {
      for (const kind of ["ball", "roundShot"] satisfies AutoMovieArchetypeProjectile.Kind[])
        assert.ok(Math.abs(archetypeExtent(make(kind, seed), "y").low) <= 1e-12, `${kind}@${seed}`);
      for (const kind of ["arrow", "bolt"] satisfies AutoMovieArchetypeProjectile.Kind[]) {
        const shaft: Projectile = make(kind, seed);
        assert.ok(Math.abs(shaft.affordance("nock").frame.translation.y) <= 1e-12, `${kind}@${seed}`);
        assert.ok(
          Math.abs(shaft.affordance("tip").frame.translation.y - archetypeExtent(shaft, "y").high) <= 1e-12,
          `${kind}@${seed}`,
        );
      }
    }
  });

  test("casts each round shot model at its bore and weight", (): void => {
    for (const [model, diameter, pounds] of [
      ["sixPounder", 3.58, 6.1],
      ["twelvePounder", 4.52, 12.3],
    ] satisfies [AutoMovieArchetypeProjectile.IKindModels["roundShot"], number, number][]) {
      const shot: Projectile = requireArchetypeFixture(createProjectileArchetype({ kind: "roundShot", model }, 1));
      assert.ok(Math.abs(archetypeExtent(shot, "x").size - diameter * INCH) <= 1e-12, model);
      assert.ok(Math.abs(shot.body.mass - pounds * AutoMovieArchetypeUnits.POUND) <= 1e-12, model);
    }
  });

  test("declares each recorded material and its resting pair on concrete", (): void => {
    // Wood rests at 0.61 to 0.88 with no kinetic source; steel at 0.52 and 0.46;
    // lead has no measured pair, and no record states a fuze's material.
    const wood: [number, undefined] = [(0.61 + 0.88) / 2, undefined];
    const steel: [number, number] = [0.52, 0.46];
    assertArchetypeSurfaces(requireArchetypeFixture(createProjectileArchetype({ kind: "arrow" }, 1)), { shaft: "wood" }, wood);
    assertArchetypeSurfaces(requireArchetypeFixture(createProjectileArchetype({ kind: "bolt" }, 1)), { shaft: "wood", head: "steel" }, wood);
    assertArchetypeSurfaces(requireArchetypeFixture(createProjectileArchetype({ kind: "ball" }, 1)), { ball: null }, [undefined, undefined]);
    assertArchetypeSurfaces(requireArchetypeFixture(createProjectileArchetype({ kind: "roundShot" }, 1)), { roundShot: "steel" }, steel);
    assertArchetypeSurfaces(requireArchetypeFixture(createProjectileArchetype({ kind: "grenade" }, 1)), { grenade: "steel", fuze: null }, steel);
  });

  test("pinches a paper cartridge at its middle and tears it at its powder end", (): void => {
    // The 1862 Ordnance Manual's 2.6 in cartridge on Mordecai's .65 in ball, a tenth of its ten's 13.2 oz.
    const cartridge: Projectile = requireArchetypeFixture(createProjectileArchetype({ kind: "cartridge" }));
    const grip = cartridge.affordance("grip");
    assert.equal(grip.kind, "handle");
    assert.equal(grip.grip, "precision");
    assert.ok(Math.abs(grip.frame.translation.y - 1.3 * INCH) <= 1e-12);
    assert.ok(Math.abs(cartridge.affordance("end").frame.translation.y - 2.6 * INCH) <= 1e-12);
    for (const seed of [0, 1, 1046]) assert.equal(JSON.stringify(requireArchetypeFixture(createProjectileArchetype({ kind: "cartridge" }, seed))), JSON.stringify(cartridge), `${seed}`);
  });

  test("balances a bolt ahead of its middle, so its steel point leads its flight", (): void => {
    for (const seed of [0, 1, 2]) {
      const bolt: Projectile = make("bolt", seed);
      assert.ok(bolt.properties.centerOfMass.y > bolt.dimensions.length! / 2, `${seed}`);
    }
  });

  test("refuses a cartridge figure fixed a micro-unit off its one read value on that dimension", (): void => {
    const OUNCE: number = AutoMovieArchetypeUnits.OUNCE;
    for (const [axis, value] of [
      ["length", 2.6 * INCH + 1e-6],
      ["diameter", 0.65 * INCH - 1e-6],
      ["mass", (13.2 * OUNCE) / 10 + 1e-6],
    ] satisfies ["length" | "diameter" | "mass", number][])
      assertArchetypeRefused(createProjectileArchetype({ kind: "cartridge", [axis]: value }), { axis }, axis);
  });
});
