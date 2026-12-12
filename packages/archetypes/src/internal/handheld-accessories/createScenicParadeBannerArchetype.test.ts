import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { assertArchetypeSurface } from "../test/archetypes/assertArchetypeSurface";
import { createScenicParadeBannerArchetype } from "./createScenicParadeBannerArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

/** The stage's positioned-contact tolerance, metres. */
const MILLIMETRE: number = 0.001;

function close(actual: number, expected: number, label: string): void {
  assert.ok(Math.abs(actual - expected) <= MILLIMETRE, `${label}: ${actual} is not ${expected}`);
}

describe("createScenicParadeBannerArchetype", (): void => {
  test("lays its upright face on the banner's outer face", (): void => {
    for (const seed of [1, 2, 3])
      assertArchetypeSurface(
        requireArchetypeFixture(createScenicParadeBannerArchetype({}, seed)),
        "face",
        "upright",
      );
  });

  test("grips each pole on its own panel edge along the pole's bare length below the panel", (): void => {
    const model = requireArchetypeFixture(createScenicParadeBannerArchetype({ width: 1.8, panelHeight: 0.5, depth: 0.012, poleHeight: 1.4, poleDiameter: 0.034 }));
    const shapes = model.shapes();
    const panelX = archetypeExtent(shapes, "x", ["panel"]);
    const panelY = archetypeExtent(shapes, "y", ["panel"]);
    close(panelX.size, 1.8, "panel width");
    close(panelY.size, 0.5, "panel height");
    close(archetypeExtent(shapes, "z", ["panel"]).size, 0.012, "panel depth");
    for (const [pole, site, edge] of [
      ["leftPole", "leftGrip", panelX.low],
      ["rightPole", "rightGrip", panelX.high],
    ] satisfies [string, "leftGrip" | "rightGrip", number][]) {
      const poleX = archetypeExtent(shapes, "x", [pole]);
      const poleY = archetypeExtent(shapes, "y", [pole]);
      const grip = model.affordance(site);
      assert.equal(grip.kind, "handle");
      close(poleX.size, 0.034, `${pole} diameter`);
      close((poleX.low + poleX.high) / 2, edge, `${pole} on its panel edge`);
      close(poleY.low, 0, `${pole} grounded`);
      close(poleY.high, 1.4, `${pole} height`);
      close(panelY.high, poleY.high, `${pole} tops the panel`);
      close(grip.frame.translation.x, edge, `${site} x`);
      close(grip.frame.translation.z, 0, `${site} z`);
      close(grip.aperture!, poleX.size, `${site} aperture`);
      close(grip.frame.translation.y - grip.length! / 2, poleY.low, `${site} low end`);
      close(grip.frame.translation.y + grip.length! / 2, panelY.low, `${site} high end`);
    }
  });

  test("refuses a pole shorter than its panel, which would bury the grips", (): void => {
    assertArchetypeRefused(createScenicParadeBannerArchetype({ poleHeight: 0.4, panelHeight: 0.5 }));
  });
});
