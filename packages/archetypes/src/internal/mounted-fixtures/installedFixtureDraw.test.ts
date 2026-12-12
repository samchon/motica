import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieModelPart } from "@automovie/interface";

import { AutoMovieArchetypeBand } from "../../core/AutoMovieArchetypeBand";
import type { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../../core/IAutoMovieArchetypeBand";
import { installedFixtureDraw } from "./installedFixtureDraw";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

type Dimension = "width" | "depth" | "mass";

const UNITS: Readonly<Record<Dimension, AutoMovieArchetypeDrawSession.Unit>> = { width: "m", depth: "m", mass: "kg" };
const NARROW: Readonly<Partial<Record<Dimension, IAutoMovieArchetypeBand>>> = {
  width: AutoMovieArchetypeBand.metres(0.5, 0.5, "test"),
  mass: AutoMovieArchetypeBand.of("kg", 2, 2, "test"),
};
const DEEP: Readonly<Partial<Record<Dimension, IAutoMovieArchetypeBand>>> = {
  width: AutoMovieArchetypeBand.metres(0.5, 0.5, "test"),
  depth: AutoMovieArchetypeBand.metres(0.3, 0.3, "test"),
  mass: AutoMovieArchetypeBand.of("kg", 2, 2, "test"),
};
const FAMILY: Readonly<Record<string, Readonly<Partial<Record<Dimension, IAutoMovieArchetypeBand>>>>> = { narrow: NARROW, deep: DEEP };

describe("installedFixtureDraw", (): void => {
  test("hands the construction the measured bands and weighs the fixture at the drawn mass", (): void => {
    const seen: Partial<Record<Dimension, number>>[] = [];
    const fixture = requireArchetypeFixture(installedFixtureDraw<"top", Dimension>("appliance", "test fixture", UNITS, NARROW, FAMILY, { id: "unit" }, 1, (builder, dimensions): void => {
      seen.push(dimensions);
      const width: number = dimensions.width ?? NaN;
      builder.box("body", AutoMovieEngineVector3.create(width, 1, 1), AutoMovieEngineVector3.create(0, 0.5, 0));
    }));
    assert.deepEqual(seen, [{ width: 0.5, mass: 2 }]);
    assert.equal(fixture.id, "unit");
    assert.equal(fixture.name, "test fixture");
    assert.equal(fixture.properties.mass, 2);
    const body: IAutoMovieModelPart | undefined = fixture.parts.find((part): boolean => part.id === "body");
    assert.ok(body && body.geometry.type === "primitive" && body.geometry.shape.type === "box");
    assert.equal(body.geometry.shape.width, 0.5);
  });

  test("refuses a fixed dimension that only another variant's bands carry", (): void => {
    assertArchetypeRefused(installedFixtureDraw<"top", Dimension>("appliance", "test fixture", UNITS, NARROW, FAMILY, { depth: 0.3 }, 1, (builder): void => {
        builder.box("body", AutoMovieEngineVector3.create(1, 1, 1), AutoMovieEngineVector3.create(0, 0.5, 0));
      }));
  });
});
