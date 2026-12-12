import type { IAutoMovieResult } from "@automovie/interface";

import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeBandSweep } from "../test/archetypes/archetypeBandSweep";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import { AutoMovieArchetypeTree } from "../../nature/AutoMovieArchetypeTree";
import { createTreeArchetype } from "./createTreeArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

type Kind = "whiteOak" | "douglasFir";
type Tree = Extract<ReturnType<typeof createTreeArchetype>, IAutoMovieResult.ISuccess<unknown>>["value"];

test("keeps an omitted count distinct from a refused branch count", (): void => {
  assert.equal(requireArchetypeFixture(AutoMovieArchetypeTree.branchCount(undefined)), 0);
  const count: ReturnType<typeof AutoMovieArchetypeTree.branchCount> =
    AutoMovieArchetypeTree.branchCount(0.5);
  assert.ok(!count.success);
  assert.equal(count.value, null);
  assert.equal(count.errors[0]?.path, "$input.branches");
  const tree: ReturnType<typeof createTreeArchetype> =
    createTreeArchetype({ kind: "whiteOak", branches: 0.5 });
  assert.ok(!tree.success);
  assert.deepEqual(tree.errors, count.errors);
});

const SOURCE: string = "USDA silvics, Spiecker 2021, Ishii and Wilson 2001, Hummel 2009";

/**
 * Each species' published allometry: dry mass ln(m) = b0 + b1 ln(dbh cm), the
 * wood and bark shares exp(c0 + c1 / dbh cm), and the green moisture band.
 */
const ALLOMETRY: Readonly<
  Record<
    Kind,
    {
      b: readonly [number, number];
      wood: readonly [number, number];
      bark: readonly [number, number];
      moisture: readonly [number, number];
    }
  >
> = {
  whiteOak: {
    b: [-2.0127, 2.4342],
    wood: [-0.3065, -5.424],
    bark: [-2.0129, -1.6805],
    moisture: [0.64, 0.78],
  },
  douglasFir: {
    b: [-2.2304, 2.4435],
    wood: [-0.3737, -1.8055],
    bark: [-2.098, -1.1432],
    moisture: [0.37, 1.15],
  },
};

function tree(kind: Kind, seed: number): Tree {
  return requireArchetypeFixture(createTreeArchetype({ kind }, seed));
}

/** The crown base as a share of the whole height: the trunk part's top. */
function crownBase(made: Tree): number {
  return archetypeExtent(made, "y", ["trunk"]).high / archetypeExtent(made, "y").high;
}

describe("createTreeArchetype", (): void => {
  test("draws height, stem diameter and crown base inside each species' band", (): void => {
    assert.deepEqual(
      archetypeBandSweep(
        (
          [
            ["oak height", 24, 30, (s: number) => archetypeExtent(tree("whiteOak", s), "y").size],
            ["oak dbh", 0.91, 1.22, (s: number) => archetypeExtent(tree("whiteOak", s), "x", ["trunk"]).size],
            ["oak crown base", 0.5, 0.6, (s: number) => crownBase(tree("whiteOak", s))],
            ["fir height", 50.8, 61.6, (s: number) => archetypeExtent(tree("douglasFir", s), "y").size],
            ["fir dbh", 0.871, 1.535, (s: number) => archetypeExtent(tree("douglasFir", s), "x", ["trunk"]).size],
            ["fir crown base", 1 - 0.64, 1 - 0.45, (s: number) => crownBase(tree("douglasFir", s))],
          ] satisfies [string, number, number, (s: number) => number][]
        ).map(([name, minimum, maximum, measure]) => ({ name, minimum, maximum, source: SOURCE, measure })),
      ),
      [],
    );
  });

  test("weighs and balances each tree by its species' allometry", (): void => {
    for (const kind of ["whiteOak", "douglasFir"] satisfies Kind[])
      for (const seed of [0, 1, 2]) {
        const made: Tree = tree(kind, seed);
        const read = ALLOMETRY[kind];
        const dbh: number = made.dimensions.dbh! / AutoMovieArchetypeUnits.CENTIMETRE;
        const moisture: number = made.dimensions.moisture!;
        assert.ok(moisture >= read.moisture[0] && moisture <= read.moisture[1]);
        const mass: number = Math.exp(read.b[0] + read.b[1] * Math.log(dbh)) * (1 + moisture);
        assert.ok(Math.abs(made.body.mass - mass) <= 1e-6 * mass, `${kind}@${seed} mass`);
        // The stem's share sits at half the bole and the crown's at its middle.
        const stem: number =
          Math.exp(read.wood[0] + read.wood[1] / dbh) + Math.exp(read.bark[0] + read.bark[1] / dbh);
        const base: number = archetypeExtent(made, "y", ["trunk"]).high;
        const top: number = archetypeExtent(made, "y").high;
        const balance: number = stem * (base / 2) + (1 - stem) * ((base + top) / 2);
        assert.ok(Math.abs(made.body.centerOfMass!.y - balance) <= 1e-6 * top, `${kind}@${seed} balance`);
      }
  });

  test("stands on the ground and offers its trunk at breast height on the bark", (): void => {
    for (const kind of ["whiteOak", "douglasFir"] satisfies Kind[]) {
      const made: Tree = tree(kind, 0);
      const contact = made.affordance("trunk").frame.translation;
      assert.ok(Math.abs(archetypeExtent(made, "y").low) <= 1e-9);
      assert.ok(Math.abs(contact.y - 4.5 * AutoMovieArchetypeUnits.FOOT) <= 1e-9);
      assert.ok(Math.abs(contact.z - archetypeExtent(made, "z", ["trunk"]).high) <= 1e-9);
    }
  });
});
