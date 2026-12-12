import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieBodyMeasure } from "@automovie/interface";

import { isArchetypeError } from "../seeded-parameters/isArchetypeError";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { requireArchetypeFinding } from "../test/archetypes/requireArchetypeFinding";
import type { AutoMovieArchetypeArmour } from "../../weapons/AutoMovieArchetypeArmour";
import type { IArmourProfileProfile } from "./IArmourProfileProfile";
import { createArmourProfile } from "./createArmourProfile";

const BODY: Partial<IAutoMovieBodyMeasure> = {
  headRadius: 0.1,
  chestBreadth: 0.34,
  chestDepth: 0.24,
  shoulderHeight: 1.45,
  waistHeight: 1.05,
  forearmRadius: 0.04,
  hand: 0.19,
  forearm: 0.27,
  shankRadius: 0.05,
  shank: 0.42,
};

function profileOf(...args: Parameters<typeof createArmourProfile>): IArmourProfileProfile {
  return requireArchetypeFixture(createArmourProfile(...args));
}

describe("createArmourProfile", (): void => {
  test("keeps an unfitted record as its outer envelope and walls it inward by the plate", (): void => {
    const profile: IArmourProfileProfile = profileOf("cuirass", "met22359", {
      height: 0.362,
      width: 0.305,
      depth: 0.305,
      mass: 4.536,
      thickness: 0.002,
    });
    assert.equal(profile.fitted, false);
    assert.deepEqual(profile.record, { x: 0.305, y: 0.362, z: 0.305 });
    assert.deepEqual(profile.outer, profile.record);
    assert.ok(vclose(profile.inner, { x: 0.301, y: 0.362, z: 0.301 }, 1e-12));
    assert.equal(profile.wall, 0.002);
    assert.equal(profile.pad, 0);
  });

  test("fits a helmet's padded cavity to the head radius", (): void => {
    const profile: IArmourProfileProfile = profileOf(
      "closedHelmet",
      "met23232",
      { height: 0.292, width: 0.216, depth: 0.286, mass: 2.749, thickness: 0.002, pad: 0.019 },
      BODY,
    );
    const outer: number = 2 * (0.1 + 0.019 + 0.002);
    assert.ok(vclose(profile.outer, { x: outer, y: outer, z: outer }, 1e-12));
    assert.ok(Math.abs(profile.inner.x / 2 - (0.1 + 0.019)) < 1e-12, "cavity");
    assert.deepEqual(profile.record, { x: 0.216, y: 0.292, z: 0.286 });
  });

  test("fits a cuirass across the chest and from waist to shoulders", (): void => {
    const profile: IArmourProfileProfile = profileOf(
      "cuirass",
      "met22359",
      { height: 0.362, width: 0.305, depth: 0.305, mass: 4.536, thickness: 0.002 },
      BODY,
    );
    assert.ok(vclose(profile.outer, { x: 0.344, y: 0.4, z: 0.244 }, 1e-12));
    assert.ok(vclose(profile.inner, { x: 0.34, y: 0.4, z: 0.24 }, 1e-12));
  });

  test("fits each limb piece's radius and covered length", (): void => {
    const dims: Readonly<Partial<Record<AutoMovieArchetypeArmour.Dimension, number>>> = {
      height: 0.3,
      width: 0.12,
      depth: 0.12,
      mass: 0.6,
      thickness: 0.0015,
    };
    const rows: readonly ["gauntlet" | "vambrace" | "greave", number, number][] = [
      ["gauntlet", 0.04, 0.19],
      ["vambrace", 0.04, 0.27],
      ["greave", 0.05, 0.42],
    ];
    for (const [kind, radius, length] of rows) {
      const profile: IArmourProfileProfile = profileOf(
        kind,
        kind === "gauntlet" ? "met23255" : kind === "vambrace" ? "met24896" : "met22970",
        dims,
        BODY,
      );
      const outer: number = 2 * (radius + 0.0015);
      assert.ok(vclose(profile.outer, { x: outer, y: length, z: outer }, 1e-12), kind);
      assert.ok(Math.abs(profile.inner.x - 2 * radius) < 1e-12, kind);
    }
  });

  test("fits mail's cavity to the chest and grows its outer by the mail wall", (): void => {
    const profile: IArmourProfileProfile = profileOf(
      "mail",
      "met34324",
      { height: 0.915, width: 1.43, depth: 0.62, mass: 9.0719 },
      BODY,
    );
    assert.ok(profile.wall > 0);
    assert.ok(Math.abs(profile.inner.x - 0.34) < 1e-12);
    assert.ok(Math.abs(profile.inner.z - 0.24) < 1e-12);
    assert.ok(Math.abs(profile.outer.x - (0.34 + 2 * profile.wall)) < 1e-12);
    assert.equal(profile.outer.y, 0.915);
  });

  test("refuses a plate that leaves no cavity", (): void => {
    const error: ReturnType<typeof requireArchetypeFinding> = requireArchetypeFinding(
      createArmourProfile("cuirass", "met22359", {
        height: 0.362,
        width: 0.305,
        depth: 0.305,
        mass: 4.536,
        thickness: 0.2,
      }),
    );
    assert.ok(isArchetypeError(error));
  });
});
