import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineModelValidation } from "@automovie/engine";
import type { IAutoMovieModelPart, IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieArchetypeWindow } from "../../architecture/AutoMovieArchetypeWindow";
import { createWindowArchetype } from "./createWindowArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

const STILL: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
const SIZES: readonly (readonly [number, number])[] = [
  [0.6, 0.9],
  [1.2, 1.2],
];
const SIDES: readonly number[] = [-1, 1];

test("frames a 1/8 in pane in four 80 mm rails at both size ends of every kind", (): void => {
  for (const kind of AutoMovieArchetypeWindow.KINDS)
    for (const [width, height] of SIZES) {
      const window = requireArchetypeFixture(createWindowArchetype({ kind, width, height, fractureEnergy: 50 }));
      const middle: number = defined(window.dimensions.sillHeight, "sillHeight") + height / 2;
      assert.equal(window.parts.length, 10);
      box(window.parts, "pane", [width - 0.16, height - 0.16, 0.003175], { x: 0, y: middle, z: 0 });
      for (const side of SIDES) {
        box(window.parts, side < 0 ? "sash-left" : "sash-right", [0.08, height, 0.03], {
          x: (side * (width - 0.08)) / 2,
          y: middle,
          z: 0,
        });
        box(window.parts, side < 0 ? "sash-bottom" : "sash-top", [width - 0.16, 0.08, 0.03], {
          x: 0,
          y: middle + (side * (height - 0.08)) / 2,
          z: 0,
        });
      }
    }
});

test("breaks only the pane at its authored 50 J, keeping every part and kilogram once", (): void => {
  for (const kind of AutoMovieArchetypeWindow.KINDS)
    for (const [width, height] of SIZES) {
      const window = requireArchetypeFixture(createWindowArchetype({ kind, width, height, fractureEnergy: 50 }));
      assert.equal(window.body.contact?.fracture, 50);
      assert.equal(requireArchetypeFixture(window.broken({ energy: 49, momentum: STILL })), null);
      const broken: ReturnType<typeof window.broken>["value"] = requireArchetypeFixture(
        window.broken({ energy: 50, momentum: STILL }),
      );
      assert.ok(broken !== null && broken.remainder !== null && broken.fragments.length === 1);
      const [shards] = broken.fragments;
      assert.ok(shards);
      assert.equal(shards.id, "shards");
      assert.deepEqual(ids(shards.archetype.parts), ["pane"]);
      assert.deepEqual([...ids(broken.remainder.parts), "pane"].sort(), ids(window.parts));
      assert.ok(Math.abs(broken.remainder.body.mass + shards.archetype.body.mass - window.body.mass) <= 1e-9);
      assert.deepEqual(
        broken.remainder.affordances.map((affordance): string => affordance.id),
        ["sash", "handle", "sill", "aperture"],
      );
      assert.ok(!broken.remainder.affordance("sash").parts?.includes("pane"));
    }
});

test("opens the sash with its pane and handle, and the remaining frame by the same motion after the break", (): void => {
  for (const kind of AutoMovieArchetypeWindow.KINDS)
    for (const [width, height] of SIZES) {
      const window = requireArchetypeFixture(createWindowArchetype({ kind, width, height, fractureEnergy: 50 }));
      const broken: ReturnType<typeof window.broken>["value"] = requireArchetypeFixture(
        window.broken({ energy: 50, momentum: STILL }),
      );
      assert.ok(broken !== null && broken.remainder !== null);
      const { remainder, fragments } = broken;
      const [shards] = fragments;
      assert.ok(shards);
      const travel: number = kind === "casement" ? 90 : defined(window.dimensions.travel, "travel");
      const middle: number = defined(window.dimensions.sillHeight, "sillHeight") + height / 2;
      const opened = requireArchetypeFixture(window.articulate({ sash: travel }));
      const frame = requireArchetypeFixture(remainder.articulate({ sash: travel }));
      // A quarter-turn casement swings its centre to (width / 2, y, -width / 2); a slider runs -X, a hung sash +Y.
      near(
        placed(opened.parts, "pane"),
        kind === "casement"
          ? { x: width / 2, y: middle, z: -width / 2 }
          : { x: kind === "sliding" ? -travel : 0, y: middle + (kind === "hung" ? travel : 0), z: 0 },
      );
      for (const part of frame.parts) near(part.transform?.translation, placed(opened.parts, part.id));
      near(frame.affordance("handle").frame.translation, opened.affordance("handle").frame.translation);
      for (const piece of [window, opened, remainder, frame, shards.archetype])
        assert.ok(AutoMovieEngineModelValidation.validateModel({ model: piece }).success, `${kind} ${piece.id}`);
    }
});

test("keeps an uncalibrated pane whole and refuses a nonpositive calibration", (): void => {
  for (const kind of AutoMovieArchetypeWindow.KINDS) {
    const unknown = requireArchetypeFixture(createWindowArchetype({ kind }));
    assert.equal(unknown.body.contact?.fracture, undefined);
    assert.equal(requireArchetypeFixture(unknown.broken({ energy: 1e6, momentum: STILL })), null);
    for (const fractureEnergy of [0, -1])
      assertArchetypeRefused(createWindowArchetype({ kind, fractureEnergy }), { axis: "fractureEnergy" });
  }
});

test("keeps BREAKING the converted 25 ft-lb historical bag-test reference", (): void => {
  assert.ok(Math.abs(AutoMovieArchetypeWindow.BREAKING - 25 * 0.3048 * 0.45359237 * 9.80665) <= 1e-9);
});

function defined(value: number | undefined, name: string): number {
  assert.ok(value !== undefined, `${name} is drawn`);
  return value;
}

function ids(parts: readonly IAutoMovieModelPart[]): string[] {
  return parts.map((part): string => part.id).sort();
}

function placed(parts: readonly IAutoMovieModelPart[], id: string): IAutoMovieVector3 | undefined {
  return parts.find((part): boolean => part.id === id)?.transform?.translation;
}

/**
 * A part's own box sides and centre, read from its primitive solid.
 */
function box(parts: readonly IAutoMovieModelPart[], id: string, sides: readonly [number, number, number], centre: IAutoMovieVector3): void {
  const part: IAutoMovieModelPart | undefined = parts.find((candidate): boolean => candidate.id === id);
  assert.ok(part && part.geometry.type === "primitive" && part.geometry.shape.type === "box", id);
  const { width, height, depth } = part.geometry.shape;
  for (const [got, wanted] of [
    [width, sides[0]],
    [height, sides[1]],
    [depth, sides[2]],
  ])
    assert.ok(nclose(got, wanted, 1e-12), `${id}: ${got}, ${wanted} expected`);
  near(part.transform?.translation, centre);
}

function near(actual: IAutoMovieVector3 | undefined, expected: IAutoMovieVector3 | undefined): void {
  assert.ok(
    actual !== undefined && expected !== undefined && vclose(actual, expected, 1e-10),
    `Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`,
  );
}
