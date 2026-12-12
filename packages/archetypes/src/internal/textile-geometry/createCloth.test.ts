import type { IAutoMovieResult, IAutoMovieAffordance, IAutoMovieVector3 } from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeCloth } from "../../props/AutoMovieArchetypeCloth";
import { createCloth } from "./createCloth";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

function near(actual: number | undefined, expected: number, label: string): void {
  assert.ok(actual !== undefined && Math.abs(actual - expected) < 1e-12, `${label}: ${actual} is not ${expected}`);
}

function nearVector(actual: IAutoMovieVector3, expected: readonly [number, number, number], label: string): void {
  near(actual.x, expected[0], `${label}.x`);
  near(actual.y, expected[1], `${label}.y`);
  near(actual.z, expected[2], `${label}.z`);
}

/** A cloth's published record. */
function record(cloth: Extract<ReturnType<typeof createCloth>, IAutoMovieResult.ISuccess<unknown>>["value"]): AutoMovieArchetypeCloth.IRecord {
  const published = cloth.record;
  assert.ok(published?.kind === "cloth", "the cloth publishes its record");
  return published;
}

test("lays a towel flat on the floor at its bands' middles, a pinch grip on each corner of its top face", (): void => {
  const towel = requireArchetypeFixture(createCloth({ model: "towel" }));
  // Middles: 0.7 by 1.35 m, 4.5 mm thick, 0.55 kg a square metre.
  const published = record(towel);
  near(published.width, 0.7, "width");
  near(published.length, 1.35, "length");
  near(published.thickness, 0.0045, "thickness");
  near(published.arealMass, 0.55, "areal mass");
  assert.equal(published.hoist, null);
  nearVector(published.panel.translation, [0, 0.00225, 0], "panel centre");
  nearVector(AutoMovieArchetypeFrame.axis(published.panel, "y"), [0, 1, 0], "panel normal");
  nearVector(AutoMovieArchetypeFrame.axis(published.panel, "z"), [0, 0, 1], "panel length");
  assert.deepEqual(
    towel.affordances.map(({ id }: IAutoMovieAffordance): string => id),
    ["frontLeftCorner", "frontRightCorner", "backLeftCorner", "backRightCorner"],
  );
  for (const [id, x, z] of [
    ["frontLeftCorner", 0.35, 0.675],
    ["frontRightCorner", -0.35, 0.675],
    ["backLeftCorner", 0.35, -0.675],
    ["backRightCorner", -0.35, -0.675],
  ] as const) {
    const corner: IAutoMovieAffordance = towel.affordance(id);
    assert.deepEqual([corner.kind, corner.grip], ["handle", "precision"]);
    nearVector(corner.frame.translation, [x, 0.0045, z], id);
    nearVector(AutoMovieArchetypeFrame.axis(corner.frame, "y"), [0, 1, 0], `${id} +Y`);
    near(corner.aperture, 0.0045, `${id} aperture`);
  }
});

test("hangs a flag's panel from its staff's top, the hoist down the staff and the fly out along +X, the clear staff below it a power grip", (): void => {
  const flag = requireArchetypeFixture(createCloth({ model: "flag" }));
  // Middles: a 0.755 m hoist, a 1.215 m fly, a 1.95 m staff 27.5 mm across.
  const published = record(flag);
  const radius: number = 0.0275 / 2;
  assert.ok(published.hoist !== null, "a flag has a hoist");
  nearVector(published.hoist.from, [radius, 1.95, 0], "hoist top");
  nearVector(published.hoist.to, [radius, 1.95 - 0.755, 0], "hoist bottom");
  nearVector(published.panel.translation, [radius + 1.215 / 2, 1.95 - 0.755 / 2, 0], "panel centre");
  nearVector(AutoMovieArchetypeFrame.axis(published.panel, "x"), [0, 1, 0], "panel width up the hoist");
  nearVector(AutoMovieArchetypeFrame.axis(published.panel, "z"), [1, 0, 0], "panel length out the fly");
  assert.deepEqual(flag.affordances.map(({ id }: IAutoMovieAffordance): string => id), ["grip"]);
  const grip: IAutoMovieAffordance = flag.affordance("grip");
  assert.deepEqual([grip.kind, grip.grip, grip.symmetry], ["handle", "power", "round"]);
  near(grip.length, 1.95 - 0.755, "clear staff");
  near(grip.aperture, 0.0275, "staff diameter");
  nearVector(AutoMovieArchetypeFrame.axis(grip.frame, "x"), [0, 1, 0], "grip up the staff");
});

test("refuses a dimension outside its model's band and a staff on a loose cloth", (): void => {
  const result = createCloth({ model: "towel", width: 2, staffLength: 2 });
  assert.equal(result.success, false);
  assert.equal(result.value, null);
  assert.deepEqual(result.errors.map(({ path }) => path).sort(), ["$input.staffLength", "$input.width"]);
});
