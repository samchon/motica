import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeBandSweep } from "../test/archetypes/archetypeBandSweep";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createTablewareArchetype } from "./createTablewareArchetype";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFood } from "../../props/AutoMovieArchetypeFood";
import { AutoMovieArchetypeTableware } from "../../props/AutoMovieArchetypeTableware";
import { createFoodArchetype } from "../handheld-accessories/createFoodArchetype";
import { AutoMovieEnginePhysics, AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieResult, IAutoMovieAffordance, IAutoMovieRigidTransform, IAutoMovieVector3 } from "@automovie/interface";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

type Kind = "plate" | "platter" | "saucer";

const IKEA_365: string = "IKEA 365+ side plate, plate and serving plates";
/** IKEA's 27 by 15 by 3 cm, Rosenthal's Heritage Midas 33.20 by 21.20 by 3.80 cm, Thomas's Loft 33.80 by 24.00 by 3.10 cm. */
const PLATTERS: string = "IKEA 365+ serving plate, Rosenthal Heritage Midas and Thomas Loft platters";
const SONETTO: string = "Rosenthal Sonetto saucer";

function ware(kind: Kind, seed: number): Extract<ReturnType<typeof createTablewareArchetype>, IAutoMovieResult.ISuccess<unknown>>["value"] {
  return requireArchetypeFixture(createTablewareArchetype({ kind }, seed));
}

describe("createTablewareArchetype", (): void => {
  test("draws plates, platters and saucers inside their makers' sizes", (): void => {
    assert.deepEqual(
      archetypeBandSweep(
        (
          [
            ["plate diameter", 0.2, 0.27, IKEA_365, (s: number) => archetypeExtent(ware("plate", s), "x").size],
            ["plate face height", 0.02, 0.03, IKEA_365, (s: number) => ware("plate", s).affordance("top").frame.translation.y],
            ["platter length", 0.27, 0.338, PLATTERS, (s: number) => archetypeExtent(ware("platter", s), "x").size],
            ["platter width", 0.15, 0.24, PLATTERS, (s: number) => archetypeExtent(ware("platter", s), "z").size],
            ["platter face height", 0.03, 0.038, PLATTERS, (s: number) => archetypeExtent(ware("platter", s), "y").high],
            ["saucer diameter", 0.12, 0.12, SONETTO, (s: number) => archetypeExtent(ware("saucer", s), "x").size],
            ["saucer height", 0.014, 0.014, SONETTO, (s: number) => archetypeExtent(ware("saucer", s), "y").size],
          ] satisfies [string, number, number, string, (s: number) => number][]
        ).map(([name, minimum, maximum, source, measure]) => ({ name, minimum, maximum, source, measure })),
      ),
      [],
    );
  });

  test("pinches a plate's rims at its opposite edges across its whole height", (): void => {
    for (const seed of [0, 1, 2]) {
      const plate = ware("plate", seed);
      const left = plate.affordance("leftRim");
      const right = plate.affordance("rightRim");
      assert.ok(
        Math.abs(left.frame.translation.x - right.frame.translation.x - archetypeExtent(plate, "x").size) <= 1e-9,
      );
      assert.ok(Math.abs((left.aperture ?? 0) - archetypeExtent(plate, "y").size) <= 1e-9);
    }
  });
});

describe("createTablewareArchetype stacking", (): void => {
  /** How far one collider may enter another and still count as resting on it: #3501's 1e-6 m. */
  const OVERLAP: number = 1e-6;

  /** The least signed distance between any collider of two placed archetypes, negative on overlap. */
  function apart(a: AutoMovieArchetype, at: IAutoMovieVector3, b: AutoMovieArchetype, bt: IAutoMovieVector3): number {
    const pose = (position: IAutoMovieVector3): IAutoMovieRigidTransform => ({ position, rotation: { x: 0, y: 0, z: 0, w: 1 } });
    let least: number = Infinity;
    for (const p of a.shapes()) for (const q of b.shapes()) least = Math.min(least, AutoMovieEnginePhysics.preparePhysicalShapePairDistance(p, q)(pose(at), pose(bt)));
    return least;
  }

  /** Seat each thing's origin on the `top` of the one below; every pair stays apart and each rests on the one beneath. */
  function assertStack(name: string, things: readonly AutoMovieArchetype[]): void {
    const seats: IAutoMovieVector3[] = [{ x: 0, y: 0, z: 0 }];
    for (let k: number = 1; k < things.length; k++) {
      const top: IAutoMovieAffordance = things[k - 1]!.affordances.find(({ id }) => id === "top")!;
      seats.push(AutoMovieEngineVector3.add(seats[k - 1]!, top.frame.translation));
    }
    for (let i: number = 0; i < things.length; i++)
      for (let j: number = i + 1; j < things.length; j++) {
        const gap: number = apart(things[i]!, seats[i]!, things[j]!, seats[j]!);
        assert.ok(gap >= -OVERLAP, `${name}: ${i} and ${j} overlap by ${-gap} m`);
        if (j === i + 1) assert.ok(gap <= OVERLAP, `${name}: ${j} floats ${gap} m above ${i}`);
      }
  }

  test("stacks five pieces of each kind on one another's top without entering or floating", (): void => {
    for (const kind of AutoMovieArchetypeTableware.KINDS) assertStack(kind, [0, 1, 2, 3, 4].map((seed) => requireArchetypeFixture(createTablewareArchetype({ kind }, seed))));
  });

  test("rests each food on a platter's top", (): void => {
    for (const kind of AutoMovieArchetypeFood.KINDS) assertStack(`${kind} on a platter`, [requireArchetypeFixture(createTablewareArchetype({ kind: "platter" }, 5)), requireArchetypeFixture(createFoodArchetype({ kind }, 5))]);
  });

  test("sees a plate set a millimetre below the top it should stand on enter the plate beneath", (): void => {
    const lower = requireArchetypeFixture(createTablewareArchetype({ kind: "plate" }, 6));
    const sunk: IAutoMovieVector3 = AutoMovieEngineVector3.add(lower.affordance("top").frame.translation, { x: 0, y: -0.001, z: 0 });
    assert.ok(apart(lower, { x: 0, y: 0, z: 0 }, requireArchetypeFixture(createTablewareArchetype({ kind: "plate" }, 7)), sunk) < -OVERLAP);
  });
});
