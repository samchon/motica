import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeDoor } from "../../architecture/AutoMovieArchetypeDoor";
import { AutoMovieArchetypeDrinkware } from "../../props/AutoMovieArchetypeDrinkware";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const momentum: IAutoMovieVector3 = { x: 0, y: 0, z: 2 };

function partIds(model: AutoMovieArchetype): string[] {
  return model.parts.map(({ id }) => id).sort();
}

for (const [fill, threshold] of [[0, 40], [1, 30]] satisfies [number, number][]) {
  test(`beer-bottle fill ${fill} separates at its declared energy`, (): void => {
    const bottle = requireArchetypeFixture(AutoMovieArchetypeDrinkware.create({ kind: "beerBottle", fill }));

    assert.equal(requireArchetypeFixture(bottle.broken({ energy: threshold - 1, momentum })), null);
    const split: ReturnType<typeof bottle.broken>["value"] = requireArchetypeFixture(
      bottle.broken({ energy: threshold, momentum }),
    );
    assert(split?.remainder);
    assert.equal(split.fragments.length, 1);
    const [piece] = split.fragments;
    assert(piece);
    assert.equal(piece.id, "shards");
    assert.deepEqual(partIds(piece.archetype), ["body"]);
    assert.deepEqual(
      [...partIds(split.remainder), ...partIds(piece.archetype)].sort(),
      partIds(bottle),
    );

    const remaining = split.remainder.affordances.map(({ id }) => id);
    for (const retained of ["neck", "mouth", "lip"] satisfies AutoMovieArchetypeDrinkware.Affordance[])
      assert(remaining.includes(retained));
    assert(!remaining.includes("body"));
    assert.equal(piece.archetype.affordance("body").kind, "handle");
    assert.deepEqual(piece.archetype.affordances.map(({ id }) => id), ["body"]);

    const fragmentMass = piece.archetype.body.mass;
    assert(Math.abs(
      split.remainder.body.mass + fragmentMass - bottle.body.mass,
    ) < 1e-9);
    assert.equal(piece.velocity.x, 0);
    assert.equal(piece.velocity.y, 0);
    assert(Math.abs(piece.velocity.z - momentum.z / fragmentMass) < 1e-9);
  });
}

test("keeps the hinged door intact at 79 J and separates the leaf at 80 J", (): void => {
  const closed = requireArchetypeFixture(AutoMovieArchetypeDoor.create({ kind: "hinged" }));

  assert.equal(requireArchetypeFixture(closed.broken({ energy: 79, momentum })), null);
  const split: ReturnType<typeof closed.broken>["value"] = requireArchetypeFixture(closed.broken({ energy: 80, momentum }));
  assert(split?.remainder);
  const leaf = split.fragments.find(({ id }) => id === "leaf");
  assert(leaf);
  assert(partIds(leaf.archetype).includes("leaf"));
  assert.deepEqual(split.remainder.affordances.map(({ id }) => id), ["aperture"]);
  assert(Math.abs(
    split.remainder.body.mass + leaf.archetype.body.mass - closed.body.mass,
  ) < 1e-9);
});

test("leaves an undeclared bottle fill and mug intact even at a high energy", (): void => {
  const hit = { energy: 1000, momentum };
  const bottle = requireArchetypeFixture(AutoMovieArchetypeDrinkware.create({
    kind: "beerBottle",
    fill: 0.5,
  }));
  const mug = requireArchetypeFixture(AutoMovieArchetypeDrinkware.create({ kind: "mug" }));

  assert.equal(requireArchetypeFixture(bottle.broken(hit)), null);
  assert.equal(requireArchetypeFixture(mug.broken(hit)), null);
});
