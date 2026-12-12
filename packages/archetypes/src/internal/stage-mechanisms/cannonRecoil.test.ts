import assert from "node:assert/strict";
import { AutoMovieEngineModelValidation } from "@automovie/engine";
import { test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { cannonRecoil } from "./cannonRecoil";
import { createCannonArchetype } from "./createCannonArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const POUND: number = 0.45359237;
const FOOT: number = 0.3048;

test("starts a field gun's run back at the shot's momentum over the gun's mass", (): void => {
  // The 6-pdr's 6.1 lb shot at 1439 ft/s (1861 Ordnance Manual).
  const gun = requireArchetypeFixture(createCannonArchetype({ kind: "fieldGun" }, 7));
  const track = cannonRecoil(gun, 2);
  assert.equal(track.link, "recoil");
  assert.ok(track.profile.type === "braked");
  assert.equal(track.profile.start, 2);
  assert.equal(track.profile.from, 0);
  assert.ok(Math.abs(track.profile.rate * (gun.dimensions.mass ?? Number.NaN) - 6.1 * POUND * 1439 * FOOT) <= 1e-9);
  // Gibbon's run of 1.5 to 2 yd.
  assert.ok(track.profile.to >= 1.5 * 3 * FOOT && track.profile.to <= 2 * 3 * FOOT);
});

test("refuses a gun without a recoil slider", (): void => {
  assert.throws(() => cannonRecoil(requireArchetypeFixture(createCannonArchetype({ kind: "mortar" })), 0), {
    domain: "archetype",
    kind: "parameter",
    archetype: "cannon",
    axis: "kind",
    feasible: { kind: "alternatives", values: ["fieldGun"] },
  });
});

test("runs the whole carriage and tube back by the gun's recoil at the track's end, an admitted pose", (): void => {
  for (const seed of [0, 3, 7, 12]) {
    const gun = requireArchetypeFixture(createCannonArchetype({ kind: "fieldGun" }, seed));
    const run: number = gun.dimensions.recoil!;
    const track = cannonRecoil(gun, 2);
    assert.ok(track.profile.type === "braked");
    assert.equal(track.profile.to, run);
    const back = requireArchetypeFixture(gun.articulate({ recoil: run }));
    for (const part of ["trail", "chase"]) {
      const moved: number = archetypeExtent(gun, "z", [part]).low - archetypeExtent(back, "z", [part]).low;
      assert.ok(Math.abs(moved - run) <= 1e-6, `@${seed}: the ${part} runs back ${moved} m, not ${run}`);
    }
    assert.ok(AutoMovieEngineModelValidation.validateModel({ model: back }).success, `@${seed}`);
  }
});
