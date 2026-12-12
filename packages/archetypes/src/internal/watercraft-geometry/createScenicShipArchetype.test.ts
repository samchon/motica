import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieAffordance } from "@automovie/interface";

import { createScenicShipArchetype } from "./createScenicShipArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

function near(actual: number | undefined, expected: number): void {
  assert.ok(actual !== undefined, `${expected} is stated`);
  assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} is not ${expected}`);
}

describe("createScenicShipArchetype", (): void => {
  test("runs the walkway a metre wide inside the rail along the middle two-thirds, at the freeboard", (): void => {
    const ship = requireArchetypeFixture(createScenicShipArchetype({ kind: "oared", length: 20, beam: 4.4, freeboard: 0.65 }, 1));
    const deck: IAutoMovieAffordance = ship.affordance("deck");
    near(deck.frame.translation.x, 2.2 - 0.5);
    near(deck.frame.translation.y, 0.65);
    near(deck.width, 1);
    near(deck.depth, 40 / 3);
  });

  test("leaves a 1.4 m boarding gap amidships, clear of the posts", (): void => {
    const boarding: IAutoMovieAffordance = requireArchetypeFixture(createScenicShipArchetype({ kind: "squareSail" }, 1)).affordance("boarding");
    near(boarding.frame.translation.z, 0);
    near(boarding.width, 1.4 - 0.07);
  });

  test("puts a wheelhouse vessel's helm forward and the others' aft", (): void => {
    near(requireArchetypeFixture(createScenicShipArchetype({ kind: "wheelhouse", length: 19 }, 1)).affordance("helm").frame.translation.z, 19 * 0.16);
    near(requireArchetypeFixture(createScenicShipArchetype({ kind: "oared", length: 20 }, 1)).affordance("helm").frame.translation.z, -20 * 0.322);
  });

  test("seats rowers only in the oared ship, four benches a side", (): void => {
    const rowers = (kind: "oared" | "wheelhouse"): number =>
      requireArchetypeFixture(createScenicShipArchetype({ kind }, 1)).affordances.filter((site: IAutoMovieAffordance): boolean =>
        site.id.startsWith("rower-"),
      ).length;
    assert.equal(rowers("oared"), 8);
    assert.equal(rowers("wheelhouse"), 0);
  });
});
