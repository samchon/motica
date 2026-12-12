import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieMaterialSubstance } from "@automovie/interface";


import { validateMaterialSubstance } from "./validateMaterialSubstance";

const BRICK: IAutoMovieMaterialSubstance = {
  id: "brick", name: "Clay brick", classification: "masonry",
  density: 1800, thermalConductivity: 0.6, specificHeat: 840,
  soundAbsorption: 0.03, vapourResistance: 10, serviceLife: 100, surface: null,
};

void test("accepts a substance with every present property in range, and every absent one", (): void => {
  assert.equal(validateMaterialSubstance({ substance: BRICK }).success, true);
  assert.equal(validateMaterialSubstance({ substance: {
    ...BRICK, name: null, density: null, thermalConductivity: null, specificHeat: null,
    soundAbsorption: null, vapourResistance: null, serviceLife: null,
  } }).success, true);
});

void test("refuses each out-of-range property at its path, at the documented bounds", (): void => {
  const result = validateMaterialSubstance({ substance: {
    ...BRICK, classification: "", name: "", density: 0, thermalConductivity: -0.1,
    specificHeat: 0, soundAbsorption: 1.5, vapourResistance: 0.5, serviceLife: 0,
  } });
  assert.equal(result.success, false);
  if (result.success) return;
  assert.deepEqual(result.errors.map((v) => v.path), [
    "$input.classification", "$input.name", "$input.density", "$input.thermalConductivity",
    "$input.specificHeat", "$input.soundAbsorption", "$input.vapourResistance", "$input.serviceLife",
  ]);
});

void test("refuses each bound exactly where it breaks and accepts closed endpoints", (): void => {
  const cases: [Partial<IAutoMovieMaterialSubstance>, string | null][] = [
    [{ density: 0 }, "$input.density"],
    [{ density: 1e-9 }, null],
    [{ thermalConductivity: -1e-9 }, "$input.thermalConductivity"],
    [{ thermalConductivity: 0 }, null],
    [{ specificHeat: 0 }, "$input.specificHeat"],
    [{ soundAbsorption: -1e-9 }, "$input.soundAbsorption"],
    [{ soundAbsorption: 0 }, null],
    [{ soundAbsorption: 1 }, null],
    [{ soundAbsorption: 1 + 1e-9 }, "$input.soundAbsorption"],
    [{ vapourResistance: 1 }, null],
    [{ vapourResistance: 1 - 1e-9 }, "$input.vapourResistance"],
    [{ serviceLife: 0 }, "$input.serviceLife"],
    [{ name: " " }, "$input.name"],
    [{ name: null }, null],
    [{ surface: null }, null],
  ];
  for (const [change, path] of cases) {
    const result = validateMaterialSubstance({ substance: { ...BRICK, ...change } });
    assert.deepEqual(result.success ? [] : result.errors.map((v) => v.path), path === null ? [] : [path], Object.keys(change).join());
  }
});
