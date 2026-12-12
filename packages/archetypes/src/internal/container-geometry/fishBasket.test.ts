import assert from "node:assert/strict";
import { test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { drawScenicContainerConstruction } from "./drawScenicContainerConstruction";
import { fishBasket } from "./fishBasket";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

function close(actual: number, expected: number, label: string): void {
  assert.ok(Math.abs(actual - expected) <= 1e-12, `${label}: ${actual} is not ${expected}`);
}

const W: number = 0.5;
const D: number = 0.4;
const H: number = 0.45;
const PANELS: readonly string[] = Array.from({ length: 8 }, (_, i: number): string => `willow-panel-${i}`);

function basket() {
  const { builder } = requireArchetypeFixture(drawScenicContainerConstruction<"inside">("woodenFishBasket", {}, 1));
  fishBasket(builder, W, D, H);
  return builder.build(1.5);
}

test("flares eight willow panels from a 62 % floor to the full rim", (): void => {
  const model = basket();
  const floor = archetypeExtent(model, "y", ["floor"]);
  close(floor.low, 0, "floor foot");
  close(floor.high, 0.1 * H, "floor top");
  close(archetypeExtent(model, "x", ["floor"]).size, 0.62 * W, "floor width");
  for (const panel of PANELS) {
    const y = archetypeExtent(model, "y", [panel]);
    close(y.low, 0.1 * H, `${panel} foot`);
    close(y.high, H, `${panel} rim`);
  }
  close(archetypeExtent(model, "x", PANELS).size, W, "rim width");
  close(archetypeExtent(model, "z", PANELS).size, D, "rim depth");
});

test("opens the inside on the square within the panels' inner floor outline", (): void => {
  const inside = basket().affordance("inside");
  close(inside.frame.translation.y, 0.1 * H, "inside height");
  const corner = inside.extent?.[2];
  assert(corner !== undefined);
  close(corner.x, (W * 0.62 * 0.88 * Math.SQRT1_2) / 2, "half width");
  close(corner.z, (D * 0.62 * 0.88 * Math.SQRT1_2) / 2, "half depth");
});
