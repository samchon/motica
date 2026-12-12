import assert from "node:assert/strict";
import { test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { crate } from "./crate";
import { drawScenicContainerConstruction } from "./drawScenicContainerConstruction";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

function close(actual: number, expected: number, label: string): void {
  assert.ok(Math.abs(actual - expected) <= 1e-12, `${label}: ${actual} is not ${expected}`);
}

const W: number = 0.36;
const D: number = 0.32;
const H: number = 0.28;
const FLOOR: number = 0.12 * H;
const RAIL: number = 0.1 * H;
// The wall is 6 % of the shorter side.
const WALL: number = 0.06 * D;

function made() {
  const { builder } = requireArchetypeFixture(drawScenicContainerConstruction<"inside">("moldedCrate", {}, 1));
  crate(builder, W, D, H);
  return builder.build(1);
}

test("fills the footprint from the floor slab to the rim rails", (): void => {
  const model = made();
  close(archetypeExtent(model, "x").size, W, "width");
  close(archetypeExtent(model, "z").size, D, "depth");
  close(archetypeExtent(model, "y").low, 0, "ground");
  close(archetypeExtent(model, "y").high, H, "rim");
  close(archetypeExtent(model, "y", ["floor"]).high, FLOOR, "floor");
  for (const rim of ["rim-x--1", "rim-x-1", "rim-z--1", "rim-z-1"]) close(archetypeExtent(model, "y", [rim]).low, H - RAIL, rim);
});

test("stands six ribs along each long side and four between the corners of each short side, floor to rail", (): void => {
  const model = made();
  const ribs = model.parts.filter((part) => part.id.startsWith("rib-"));
  assert.equal(ribs.filter((part) => part.id.startsWith("rib-x-")).length, 12);
  assert.equal(ribs.filter((part) => part.id.startsWith("rib-z-")).length, 8);
  for (const rib of ribs) {
    const y = archetypeExtent(model, "y", [rib.id]);
    close(y.low, FLOOR, `${rib.id} foot`);
    close(y.high, H - RAIL, `${rib.id} top`);
  }
});

test("opens the inside on the floor between the walls", (): void => {
  const inside = made().affordance("inside");
  close(inside.frame.translation.y, FLOOR, "inside height");
  const corner = inside.extent?.[2];
  assert(corner !== undefined);
  close(corner.x, (W - 2 * WALL) / 2, "half width");
  close(corner.z, (D - 2 * WALL) / 2, "half depth");
});
