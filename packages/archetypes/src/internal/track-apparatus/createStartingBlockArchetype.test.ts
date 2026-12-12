import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieModelPart, IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetypeStartingBlock } from "../../sport/AutoMovieArchetypeStartingBlock";
import { createStartingBlockArchetype } from "./createStartingBlockArchetype";
import { STARTING_BLOCK_PLATE_THICKNESS } from "./STARTING_BLOCK_PLATE_THICKNESS";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

const ROUNDING: number = 1e-12;
const THICK: number = STARTING_BLOCK_PLATE_THICKNESS;
// The PBS-01's 0.075 m rail and 0.115 by 0.19 m plates, set 0.2 m and 0.35 m back at 40 degrees.
const PARAMS: AutoMovieArchetypeStartingBlock.IParams = { model: "PBS-01", setback: 0.2, spacing: 0.35, angle: 40 };

/** A point on a placed box, from its local offset. */
function corner(part: IAutoMovieModelPart, local: IAutoMovieVector3): IAutoMovieVector3 {
  assert.ok(part.transform !== null, part.id);
  const turned = AutoMovieEngineQuaternion.rotateVector(part.transform.rotation, local);
  const { x, y, z } = part.transform.translation;
  return { x: x + turned.x, y: y + turned.y, z: z + turned.z };
}

function plate(id: string): IAutoMovieModelPart {
  const found = requireArchetypeFixture(createStartingBlockArchetype(PARAMS, 4)).parts.find((part) => part.id === id);
  assert.ok(found?.geometry.type === "primitive" && found.geometry.shape.type === "box", id);
  return found;
}

test("lays the model's rail from the front end back past the rear plate", (): void => {
  const rail = requireArchetypeFixture(createStartingBlockArchetype(PARAMS, 4)).parts.find(({ id }) => id === "rail");
  assert.ok(rail?.geometry.type === "primitive" && rail.geometry.shape.type === "box");
  assert.deepEqual([rail.geometry.shape.width, rail.geometry.shape.height], [0.075, 0.0375]);
  assert.ok(Math.abs(rail.geometry.shape.depth - (0.2 + 0.35 + 0.19)) <= ROUNDING);
});

test("rests each plate's lowest edge on the rail and its face's foot its setback behind the front", (): void => {
  const tilt: number = (40 * Math.PI) / 180;
  for (const [id, back] of [["frontPlate", 0.2], ["rearPlate", 0.55]] satisfies [string, number][]) {
    const part = plate(id);
    const lowest = corner(part, { x: 0, y: -0.095, z: -THICK / 2 });
    const foot = corner(part, { x: 0, y: -0.095, z: THICK / 2 });
    assert.ok(Math.abs(lowest.y - 0.0375) <= ROUNDING, `${id} lowest edge ${lowest.y}`);
    assert.ok(Math.abs(foot.z + back) <= ROUNDING, `${id} face foot ${foot.z}`);
    assert.ok(Math.abs(foot.y - (0.0375 + THICK * Math.sin(tilt))) <= ROUNDING, `${id} face foot height`);
  }
});

test("pushes each foot off its plate's face, looking forward and up at the set angle", (): void => {
  const tilt: number = (40 * Math.PI) / 180;
  const block = requireArchetypeFixture(createStartingBlockArchetype(PARAMS, 4));
  for (const [id, side] of [["front", -1], ["rear", 1]] satisfies [string, number][]) {
    const pedal = block.affordances.find((contact) => contact.id === id);
    assert.ok(pedal !== undefined && pedal.kind === "pedal");
    const out = AutoMovieEngineQuaternion.rotateVector(pedal.frame.rotation, { x: 0, y: 1, z: 0 });
    assert.ok(Math.hypot(out.x, out.y - Math.sin(tilt), out.z - Math.cos(tilt)) <= ROUNDING, id);
    assert.ok(Math.sign(pedal.frame.translation.x) === side && Math.abs(Math.abs(pedal.frame.translation.x) - (0.075 + 0.115) / 2) <= ROUNDING);
    assert.deepEqual([pedal.width, pedal.depth], [0.115, 0.19]);
  }
  assert.equal(block.body?.mass, 7.7);
});

test("refuses a plate angle outside its band", (): void => {
  assertArchetypeRefused(createStartingBlockArchetype({ ...PARAMS, angle: 60 }), { archetype: "startingBlock", axis: "angle", value: 60 });
});
