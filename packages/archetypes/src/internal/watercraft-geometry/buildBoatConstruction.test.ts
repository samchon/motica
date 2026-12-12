import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieAffordance, IAutoMovieModelPart, IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeBoat } from "../../vehicles/AutoMovieArchetypeBoat";
import { buildBoatConstruction } from "./buildBoatConstruction";
import { outfitCanoeHull } from "./outfitCanoeHull";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

type Boat = AutoMovieArchetype<AutoMovieArchetypeBoat.Affordance, AutoMovieArchetypeBoat.Dimension>;

const INCH: number = 0.0254;

function near(actual: number | undefined, expected: number): void {
  assert.ok(actual !== undefined, `${expected} is stated`);
  assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} is not ${expected}`);
}

function nearVector(actual: IAutoMovieVector3, x: number, y: number, z: number): void {
  near(actual.x, x);
  near(actual.y, y);
  near(actual.z, z);
}

function box(boat: Boat, id: string): { size: IAutoMovieVector3; at: IAutoMovieVector3 } | undefined {
  const part: IAutoMovieModelPart | undefined = boat.parts.find(
    (candidate: IAutoMovieModelPart): boolean => candidate.id === id,
  );
  if (part === undefined) return undefined;
  assert.ok(part.geometry.type === "primitive" && part.geometry.shape.type === "box", `${id} is a box`);
  assert.ok(part.transform !== null, `${id} is placed`);
  const { width, height, depth } = part.geometry.shape;
  return { size: { x: width, y: height, z: depth }, at: part.transform.translation };
}

/** The Selway-Fisher Thames skiff: 168 in long, 50 in beam, 18 in deep on a 5 in draft. */
function skiff(): Boat {
  return requireArchetypeFixture(buildBoatConstruction("rowboat", { model: "thamesSkiff" }, 1, (): void => {}));
}

describe("buildBoatConstruction", (): void => {
  test("takes a read hull whole and closes a rowboat's stern with a transom 0.6 of its beam", (): void => {
    const boat: Boat = skiff();
    near(boat.dimensions.length, 168 * INCH);
    near(boat.dimensions.beam, 50 * INCH);
    const transom = box(boat, "transom");
    assert.ok(transom !== undefined, "the stern is a transom");
    nearVector(transom.size, 0.6 * 50 * INCH, 18 * INCH, 0.03);
    nearVector(transom.at, 0, (13 * INCH - 5 * INCH) / 2, -84 * INCH);
    assert.equal(box(boat, "sternpost"), undefined);
  });

  test("derives a rowboat's blades from the oar its span calls for", (): void => {
    // A 50 in span: (0.635 + 0.0508) * 25 / 7 = 2.4493 m, nearest the 8 ft oar.
    const boat: Boat = skiff();
    near(boat.dimensions.bladeLength, 0.6);
    near(boat.dimensions.bladeWidth, 0.115);
  });

  test("floors the hull on its bottom board and rails it at the gunwale", (): void => {
    const boat: Boat = skiff();
    const floor: IAutoMovieAffordance = boat.affordance("floor");
    nearVector(floor.frame.translation, 0, -5 * INCH + 0.05, 0);
    near(floor.width, 0.5 * 50 * INCH);
    near(floor.depth, 0.6 * 168 * INCH);
    const gunwale: IAutoMovieAffordance = boat.affordance("gunwale");
    nearVector(gunwale.frame.translation, 25 * INCH, 13 * INCH, 0);
    near(gunwale.length, 42 * INCH);
  });

  test("ends a rowboat's ledges at the gunwale, the stern's as wide as the transom", (): void => {
    const boat: Boat = skiff();
    nearVector(boat.affordance("bow").frame.translation, 0, 13 * INCH, 84 * INCH - 0.05);
    nearVector(boat.affordance("stern").frame.translation, 0, 13 * INCH, -84 * INCH + 0.05);
    near(boat.affordance("stern").length, 0.6 * 50 * INCH);
  });

  test("points a canoe at both ends, its posts rising to the ends' height, and outfits it", (): void => {
    const canoe: Boat = requireArchetypeFixture(buildBoatConstruction("canoe", { model: "prospector16" }, 1, outfitCanoeHull));
    assert.equal(box(canoe, "transom"), undefined);
    const stem = box(canoe, "stem");
    const post = box(canoe, "sternpost");
    assert.ok(stem !== undefined && post !== undefined, "both ends are posts");
    near(stem.size.y, 23 * INCH);
    near(post.size.y, 23 * INCH);
    near(stem.at.z, 96 * INCH);
    near(post.at.z, -96 * INCH);
    assert.ok(canoe.affordances.some((site: IAutoMovieAffordance): boolean => site.id === "thwart1"), "the outfit ran");
  });
});
