import assert from "node:assert/strict";
import { test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { drawScenicContainerConstruction } from "./drawScenicContainerConstruction";
import { podScenicContainerConstruction } from "./podScenicContainerConstruction";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

function close(actual: number, expected: number, label: string): void {
  assert.ok(Math.abs(actual - expected) <= 1e-12, `${label}: ${actual} is not ${expected}`);
}

const W: number = 0.5;
const D: number = 0.4;
const H: number = 0.3;

function pod() {
  const { builder } = requireArchetypeFixture(drawScenicContainerConstruction<"top">("cargoPod", {}, 1));
  podScenicContainerConstruction(builder, W, D, H);
  return builder.build(5);
}

test("stacks the tapered base, the shell and the cap from the ground to the height", (): void => {
  const model = pod();
  for (const [id, low, high] of [
    ["base", 0, 0.24 * H],
    ["shell", 0.24 * H, 0.72 * H],
    ["cap", 0.72 * H, H],
  ] satisfies [string, number, number][]) {
    const y = archetypeExtent(model, "y", [id]);
    close(y.low, low, `${id} low`);
    close(y.high, high, `${id} high`);
  }
  close(archetypeExtent(model, "x", ["shell"]).size, W, "shell width");
  close(archetypeExtent(model, "z", ["shell"]).size, D, "shell depth");
});

test("stacks on the square inside the cap's 70 % top outline", (): void => {
  const top = pod().affordance("top");
  close(top.frame.translation.y, H, "top height");
  const corner = top.extent?.[2];
  assert(corner !== undefined);
  close(corner.x, (W * 0.7 * Math.SQRT1_2) / 2, "half width");
  close(corner.z, (D * 0.7 * Math.SQRT1_2) / 2, "half depth");
});
