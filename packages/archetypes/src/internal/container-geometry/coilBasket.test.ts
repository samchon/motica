import assert from "node:assert/strict";
import { test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { coilBasket } from "./coilBasket";
import { drawScenicContainerConstruction } from "./drawScenicContainerConstruction";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

function close(actual: number, expected: number, label: string): void {
  assert.ok(Math.abs(actual - expected) <= 1e-12, `${label}: ${actual} is not ${expected}`);
}

const W: number = 0.36;
const D: number = 0.3;
const H: number = 0.2;

function basket() {
  const { builder } = requireArchetypeFixture(drawScenicContainerConstruction<"top">("coilBasket", {}, 1));
  coilBasket(builder, W, D, H);
  return builder.build(0.5);
}

test("stacks the flared foot, the body and the domed lid from the ground to the height", (): void => {
  const model = basket();
  for (const [id, low, high] of [
    ["foot", 0, 0.22 * H],
    ["body", 0.22 * H, 0.86 * H],
    ["lid", 0.86 * H, H],
  ] satisfies [string, number, number][]) {
    const y = archetypeExtent(model, "y", [id]);
    close(y.low, low, `${id} low`);
    close(y.high, high, `${id} high`);
  }
  close(archetypeExtent(model, "x", ["body"]).size, W, "body width");
  close(archetypeExtent(model, "z", ["body"]).size, D, "body depth");
  close(archetypeExtent(model, "y").high, H, "height");
});

test("stacks on the square inside the lid's 88 % top outline", (): void => {
  const top = basket().affordance("top");
  close(top.frame.translation.y, H, "top height");
  const corner = top.extent?.[2];
  assert(corner !== undefined);
  close(corner.x, (W * 0.88 * Math.SQRT1_2) / 2, "half width");
  close(corner.z, (D * 0.88 * Math.SQRT1_2) / 2, "half depth");
});
