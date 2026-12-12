import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMoviePrimitiveShape } from "@automovie/interface";

import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import type { AutoMovieArchetypeClub } from "../../weapons/AutoMovieArchetypeClub";
import { createClubArchetype } from "./createClubArchetype";
import { requireArchetypeFixture } from "./requireArchetypeFixture";

const INCH: number = AutoMovieArchetypeUnits.INCH;

test("swings each measured maple bat within a tenth of its moment about the 6 in point", (): void => {
  // Nathan, Smith and Russell 2026 give the moments in ounce square inches.
  const ounceSquareInch: number = AutoMovieArchetypeUnits.OUNCE * INCH * INCH;
  for (const [model, measured] of [
    ["s154", 13354],
    ["s155", 13302],
    ["t153", 13117],
    ["t156", 13527],
  ] satisfies [AutoMovieArchetypeClub.IKindModels["bat"], number][]) {
    const bat: NonNullable<ReturnType<typeof createClubArchetype>["value"]> = requireArchetypeFixture(
      createClubArchetype({ kind: "bat", model }),
    );
    const swing: number = requireArchetypeFixture(bat.moment({ x: 0, y: 6 * INCH, z: 0 }, { x: 1, y: 0, z: 0 }));
    const expected: number = measured * ounceSquareInch;
    assert.ok(Math.abs(swing - expected) <= 0.1 * expected, `${model}: ${swing} kg m^2, not ${expected}`);
  }
});

test("balances a one-wood bat at its bars' volume-weighted mean height on its axis", (): void => {
  const bat = requireArchetypeFixture(createClubArchetype({ kind: "bat", model: "s154" }));
  let volume: number = 0;
  let moment: number = 0;
  for (const part of bat.parts) {
    const shape: IAutoMoviePrimitiveShape | null = part.geometry.type === "primitive" ? part.geometry.shape : null;
    assert.ok(shape?.type === "cylinder", `bat part ${part.id} is not a plain bar`);
    const bar: number = shape.radius * shape.radius * shape.height;
    volume += bar;
    moment += bar * part.transform!.translation.y;
  }
  const centre = bat.properties.centerOfMass;
  assert.ok(Math.abs(centre.y - moment / volume) <= 1e-9, `${centre.y} m, not ${moment / volume} m`);
  assert.ok(Math.abs(centre.x) <= 1e-12 && Math.abs(centre.z) <= 1e-12);
});
