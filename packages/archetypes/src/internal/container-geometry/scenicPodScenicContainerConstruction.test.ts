import assert from "node:assert/strict";
import { test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { scenicPodScenicContainerConstruction } from "./scenicPodScenicContainerConstruction";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

function close(actual: number, expected: number, label: string): void {
  assert.ok(Math.abs(actual - expected) <= 1e-12, `${label}: ${actual} is not ${expected}`);
}

function figure(dimensions: Readonly<Partial<Record<string, number>>>, name: string): number {
  const value: number | undefined = dimensions[name];
  assert(value !== undefined, name);
  return value;
}

test("builds the cargo pod at its drawn size and weight with only its top to stack on", (): void => {
  for (const seed of [0, 1, 2]) {
    const pod = requireArchetypeFixture(scenicPodScenicContainerConstruction({ id: "deck/pod" }, seed));
    close(archetypeExtent(pod, "x").size, figure(pod.dimensions, "width"), `width ${seed}`);
    close(archetypeExtent(pod, "z").size, figure(pod.dimensions, "depth"), `depth ${seed}`);
    close(archetypeExtent(pod, "y").high, figure(pod.dimensions, "height"), `height ${seed}`);
    close(pod.body.mass, figure(pod.dimensions, "mass"), `mass ${seed}`);
    assert.deepEqual(pod.affordances.map((affordance) => affordance.id), ["top"]);
    assert.equal(pod.name, "cargo pod");
    assert.equal(pod.id, "deck/pod");
  }
});
