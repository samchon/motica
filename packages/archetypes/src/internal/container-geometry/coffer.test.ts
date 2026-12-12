import assert from "node:assert/strict";
import { test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { coffer } from "./coffer";
import { drawScenicContainerConstruction } from "./drawScenicContainerConstruction";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

function close(actual: number, expected: number, label: string): void {
  assert.ok(Math.abs(actual - expected) <= 1e-12, `${label}: ${actual} is not ${expected}`);
}

const W: number = 0.8;
const D: number = 0.45;
const H: number = 0.4;
const LID: number = 0.15 * H;

function made() {
  const { builder } = requireArchetypeFixture(drawScenicContainerConstruction<"top">("plankCoffer", {}, 1));
  coffer(builder, W, D, H);
  return builder.build(10);
}

test("stacks three equal planks under a lid that overhangs them", (): void => {
  const model = made();
  const plank: number = (H - LID) / 3;
  for (const index of [0, 1, 2]) {
    const y = archetypeExtent(model, "y", [`plank-${index}`]);
    close(y.low, plank * index, `plank ${index} foot`);
    close(y.high, plank * (index + 1), `plank ${index} top`);
    close(archetypeExtent(model, "x", [`plank-${index}`]).size, 0.94 * W, `plank ${index} width`);
    close(archetypeExtent(model, "z", [`plank-${index}`]).size, 0.9 * D, `plank ${index} depth`);
  }
  const lid = archetypeExtent(model, "y", ["lid"]);
  close(lid.low, H - LID, "lid foot");
  close(lid.high, H, "lid top");
  close(archetypeExtent(model, "x", ["lid"]).size, W, "lid width");
});

test("stacks on the lid's whole top", (): void => {
  const top = made().affordance("top");
  close(top.frame.translation.y, H, "top");
  const corner = top.extent?.[2];
  assert(corner !== undefined);
  close(corner.x, W / 2, "half width");
  close(corner.z, D / 2, "half depth");
});
