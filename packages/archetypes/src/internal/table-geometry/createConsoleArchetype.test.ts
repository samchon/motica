import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieModelPart } from "@automovie/interface";

import { createConsoleArchetype } from "./createConsoleArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

/** A box part's axis-aligned extent. */
function extent(parts: readonly IAutoMovieModelPart[], id: string) {
  const part = parts.find((candidate) => candidate.id === id);
  assert.ok(part?.transform && part.geometry.type === "primitive" && part.geometry.shape.type === "box", id);
  const { x, y, z } = part.transform.translation;
  const { width, height, depth } = part.geometry.shape;
  return { minX: x - width / 2, maxX: x + width / 2, minY: y - height / 2, maxY: y + height / 2, minZ: z - depth / 2, maxZ: z + depth / 2 };
}

const close = (a: number, b: number, what: string): void => assert.ok(Math.abs(a - b) <= 1e-12, `${what}: ${a} is not ${b}`);

test("abuts the work surface on the equipment bay and hangs it on two full-width side panels", (): void => {
  for (const seed of [1, 2, 3]) {
    const station = requireArchetypeFixture(createConsoleArchetype({}, seed));
    const { height, width } = station.dimensions;
    assert.ok(height !== undefined && width !== undefined);
    const surface = extent(station.parts, "surface");
    const equipment = extent(station.parts, "equipment");
    close(equipment.minZ, 0, "bay back");
    close(surface.minZ, equipment.maxZ, "surface on bay");
    close(surface.maxY, height, "work height");
    close(equipment.maxY, height, "bay height");
    for (const [id, side] of [["panel-left", 1], ["panel-right", -1]] satisfies [string, number][]) {
      const panel = extent(station.parts, id);
      close(side > 0 ? panel.maxX : panel.minX, (side * width) / 2, `${id} outer face`);
      close(panel.minY, 0, `${id} foot`);
      close(panel.maxY, surface.minY, `${id} under the surface`);
      close(panel.minZ, surface.minZ, `${id} back`);
      close(panel.maxZ, surface.maxZ, `${id} front`);
    }
    // The operator's edge runs along the surface's front, the work surface contact at its middle.
    const edge = station.affordance("edge");
    close(edge.frame.translation.y, height, "edge height");
    close(edge.frame.translation.z, surface.maxZ, "edge at front");
    close(station.affordance("surface").frame.translation.z, (surface.minZ + surface.maxZ) / 2, "surface middle");
  }
});
