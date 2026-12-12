import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieAffordance, IAutoMovieVector3 } from "@automovie/interface";

import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import { VESSEL_GRIP } from "./VESSEL_GRIP";
import { VESSEL_HANDLE } from "./VESSEL_HANDLE";
import { VESSEL_WALL } from "./VESSEL_WALL";
import { cookingPotVesselConstruction } from "./cookingPotVesselConstruction";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

function near(actual: IAutoMovieVector3, expected: IAutoMovieVector3): void {
  assert.ok(
    Math.hypot(actual.x - expected.x, actual.y - expected.y, actual.z - expected.z) <= 1e-12,
    `${JSON.stringify(actual)} is not ${JSON.stringify(expected)}`,
  );
}

function close(actual: number, expected: number, label: string): void {
  assert.ok(Math.abs(actual - expected) <= 1e-12, `${label}: ${actual} is not ${expected}`);
}

// The read saucepan: 17 cm across, 10 cm deep; the stockpot 9 in across, 6 in deep.
const SAUCEPAN = { radius: 0.085, height: 0.1 };
const STOCKPOT = { radius: 4.5 * AutoMovieArchetypeUnits.INCH, height: 6 * AutoMovieArchetypeUnits.INCH };

test("runs a saucepan's long handle out from its wall below the rim", (): void => {
  const pan = requireArchetypeFixture(cookingPotVesselConstruction("saucepan", {}, 1));
  const x = archetypeExtent(pan, "x", ["handle"]);
  close(x.low, SAUCEPAN.radius, "root");
  close(x.high, SAUCEPAN.radius + VESSEL_HANDLE, "end");
  const handle: IAutoMovieAffordance = pan.affordance("handle");
  near(handle.frame.translation, { x: SAUCEPAN.radius + VESSEL_HANDLE / 2, y: SAUCEPAN.height - VESSEL_GRIP, z: 0 });
  near(AutoMovieEngineQuaternion.rotateVector(handle.frame.rotation, { x: 1, y: 0, z: 0 }), { x: 1, y: 0, z: 0 });
  assert.equal(handle.length, VESSEL_HANDLE);
  assert.equal(handle.grip, "power");
  assert.equal(pan.affordances.some((affordance) => affordance.id === "leftHandle"), false);
});

test("hangs a stockpot's two hook handles 3 cm off opposite walls, each braced by two arms to the wall", (): void => {
  const pot = requireArchetypeFixture(cookingPotVesselConstruction("stockpot", {}, 1));
  const y: number = STOCKPOT.height - VESSEL_GRIP;
  for (const [id, sign] of [
    ["leftHandle", 1],
    ["rightHandle", -1],
  ] satisfies ["leftHandle" | "rightHandle", number][]) {
    const handle: IAutoMovieAffordance = pot.affordance(id);
    near(handle.frame.translation, { x: sign * (STOCKPOT.radius + 0.03), y, z: 0 });
    near(AutoMovieEngineQuaternion.rotateVector(handle.frame.rotation, { x: 1, y: 0, z: 0 }), { x: 0, y: 0, z: 1 });
    assert.equal(handle.grip, "hook");
    assert.equal(handle.length, 0.1);
    close(archetypeExtent(pot, "z", [id]).size, 0.1, `${id} bar`);
    for (const end of ["Front", "Back"]) {
      const arm = archetypeExtent(pot, "x", [id + end]);
      // An arm runs from mid-wall out to the bar's axis.
      close(sign > 0 ? arm.low : -arm.high, STOCKPOT.radius - VESSEL_WALL / 2, `${id}${end} root`);
      close(sign > 0 ? arm.high : -arm.low, STOCKPOT.radius + 0.03, `${id}${end} end`);
    }
  }
  assert.equal(pot.affordances.some((affordance) => affordance.id === "handle"), false);
});
