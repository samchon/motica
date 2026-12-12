import { AutoMovieEngineEntity } from "@automovie/engine";
import type { IAutoMovieArticulatedRig, IAutoMovieEntity } from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { createFish } from "./createFish";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

test("holds the rainbow trout's band middle straight along -Z with FishBase's mass for its length", (): void => {
  const fish = requireArchetypeFixture(createFish({}));
  // Missouri Department of Conservation: 254 to 381 mm total length.
  const length: number = (0.254 + 0.381) / 2;
  assert.ok(Math.abs((fish.dimensions.length ?? Number.NaN) - length) <= 1e-12);
  // FishBase: W = 0.00933 L^3.03, grams from centimetres.
  const mass: number = fish.dimensions.mass ?? Number.NaN;
  assert.ok(Math.abs(mass - (0.00933 * (length * 100) ** 3.03) / 1000) <= 1e-12);
  const hinges = fish.affordances.filter(({ kind }) => kind === "hinge");
  assert.deepEqual(
    hinges.map(({ id }) => id),
    ["segment1", "segment2", "segment3", "segment4", "segment5"],
  );
  // Six equal links from the snout to the peduncle at 0.85 of the length.
  hinges.forEach(({ frame }, i) =>
    assert.ok(Math.abs(frame.translation.z + ((i + 1) * 0.85 * length) / 6) <= 1e-12),
  );
  assert.deepEqual(
    fish.affordance("segment5").parts,
    ["segment-5", "caudal-fin"],
  );
});

test("is an entity whose links chain head to tail and bend 45 degrees either way", (): void => {
  const entity: IAutoMovieEntity = AutoMovieEngineEntity.fromModel(requireArchetypeFixture(createFish({})));
  const bone = (id: string): IAutoMovieArticulatedRig.IBone<string> =>
    entity.rig.bones.find(({ bone }) => bone === id)!;
  for (let k: number = 1; k <= 5; k++) {
    const link = bone(`segment${k}`);
    assert.equal(link.parent, k === 1 ? "root" : `segment${k - 1}`);
    assert.deepEqual(
      link.joint.type === "revolute" ? link.joint.limit : null,
      { type: "range", min: -45, max: 45 },
    );
  }
});
