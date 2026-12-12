import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineVector3 } from "@automovie/engine";

import { drawStickBuild } from "./drawStickBuild";
import { STICK_BUILD_BANDS } from "./STICK_BUILD_BANDS";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

const KINDS = ["iceHockey", "fieldHockey", "lacrosse", "cricketBat"] satisfies ("iceHockey" | "fieldHockey" | "lacrosse" | "cricketBat")[];

function built(kind: (typeof KINDS)[number], id?: string) {
  const { builder, d } = requireArchetypeFixture(drawStickBuild(kind, { id }, 4));
  builder.box("shaft", AutoMovieEngineVector3.create(0.03, 1, 0.03), AutoMovieEngineVector3.create(0, 0.5, 0), {
    color: "#000000",
  });
  const mass: number | undefined = d.mass;
  assert(mass !== undefined, `${kind} mass`);
  return builder.build(mass);
}

describe("drawStickBuild", (): void => {
  test("draws every dimension of each kind inside that kind's band", (): void => {
    for (const kind of KINDS)
      for (let seed: number = 0; seed < 50; ++seed) {
        const values: Map<string, number | undefined> = new Map(Object.entries(requireArchetypeFixture(drawStickBuild(kind, {}, seed)).d));
        for (const [dimension, band] of Object.entries(STICK_BUILD_BANDS[kind])) {
          const value: number | undefined = values.get(dimension);
          assert(value !== undefined && value >= band.minimum && value <= band.maximum, `${kind} ${dimension} ${value}`);
        }
      }
  });

  test("draws only the dimensions its kind has a band for", (): void => {
    assert.equal(requireArchetypeFixture(drawStickBuild("fieldHockey", {}, 1)).d.reach, undefined);
    const reach: number | undefined = requireArchetypeFixture(drawStickBuild("iceHockey", {}, 1)).d.reach;
    const band = STICK_BUILD_BANDS.iceHockey.reach;
    assert.ok(reach !== undefined && band !== undefined && reach >= band.minimum && reach <= band.maximum);
  });

  test("takes an authored dimension exactly and refuses one outside its band", (): void => {
    assert.equal(requireArchetypeFixture(drawStickBuild("lacrosse", { length: 0.95 }, 1)).d.length, 0.95);
    assertArchetypeRefused(drawStickBuild("lacrosse", { length: 1.2 }, 1));
  });

  test("draws the same dimensions for the same seed", (): void => {
    for (const kind of KINDS) assert.deepEqual(requireArchetypeFixture(drawStickBuild(kind, {}, 9)).d, requireArchetypeFixture(drawStickBuild(kind, {}, 9)).d);
  });

  test("names the stick by its kind, sounds the lacrosse shaft as metal and the rest as wood", (): void => {
    const names: (string | null)[] = [];
    for (const kind of KINDS) {
      const stick = built(kind);
      names.push(stick.name);
      assert.equal(stick.acoustic, kind === "lacrosse" ? "metal" : "wood", kind);
    }
    assert.deepEqual(names, ["ice hockey stick", "field hockey stick", "lacrosse crosse", "cricket bat"]);
  });

  test("ids the model as authored", (): void => {
    assert.equal(built("cricketBat", "bat-7").id, "bat-7");
  });
});
