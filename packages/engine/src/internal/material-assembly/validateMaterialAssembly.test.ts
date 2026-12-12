import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieMaterialAssembly, IAutoMovieMaterialLayer, IAutoMovieMaterialSubstance } from "@automovie/interface";


import { validateMaterialAssembly } from "./validateMaterialAssembly";

function layer(id: string, thickness: number, finish: boolean = false, wrapsOpening: boolean = false, role: string = id): IAutoMovieMaterialLayer {
  return { id, role, substance: "solid", thickness, material: "brick", finish, wrapsOpening };
}

function assembly(layers: IAutoMovieMaterialLayer[]): IAutoMovieMaterialAssembly {
  return { id: "wall", axis: "z", sense: "positive", offset: 0, faces: { first: "exposed", last: "exposed" }, layers };
}

const WALL: IAutoMovieMaterialLayer[] = [layer("paint", 0.25, true), layer("core", 1), layer("render", 0.25, true)];

function paths(props: Parameters<typeof validateMaterialAssembly>[0]): string[] {
  const result = validateMaterialAssembly(props);
  return result.success ? [] : result.errors.map((v) => v.path);
}

void test("accepts a finished stack that sums to its host", (): void => {
  assert.deepEqual(paths({ assembly: assembly(WALL), host: { thickness: 1.5 } }), []);
});

void test("refuses a repeated id, a zero-thickness solid, a cavity with a substance and an uncited solid", (): void => {
  assert.deepEqual(
    paths({ assembly: assembly([
      layer("paint", 0.25, true),
      { ...layer("core", 0), id: "paint" },
      { ...layer("gap", 0.1), substance: "cavity" },
      { ...layer("render", 0.25, true), material: null },
    ]) }),
    ["$input.layers[1].id", "$input.layers[1].thickness", "$input.layers[2].material", "$input.layers[3].material"],
  );
});

void test("accepts a zero-thickness membrane and refuses a negative thickness", (): void => {
  assert.deepEqual(paths({ assembly: assembly([layer("paint", 0.25, true), { ...layer("vcl", 0), substance: "membrane" }, layer("render", 0.25, true)]) }), []);
  assert.deepEqual(paths({ assembly: assembly([layer("paint", 0.25, true), layer("core", -1), layer("render", 0.25, true)]) }), ["$input.layers[1].thickness"]);
});

void test("resolves cited substances only against a given table", (): void => {
  const substances = [{ id: "lime" }] as IAutoMovieMaterialSubstance[];
  assert.deepEqual(paths({ assembly: assembly(WALL), substances }), [
    "$input.layers[0].material", "$input.layers[1].material", "$input.layers[2].material",
  ]);
});

void test("refuses a non-positive host and a stack that misses the host thickness", (): void => {
  assert.deepEqual(paths({ assembly: assembly(WALL), host: { thickness: 0 } }), ["$input.layers"]);
  const result = validateMaterialAssembly({ assembly: assembly(WALL), host: { thickness: 1.25 } });
  assert.equal(result.success, false);
  if (result.success) return;
  assert.equal(result.errors[0]!.expected, "layer thicknesses must sum to the host thickness 1.25 m, but summed to 1.5 m");
});

void test("refuses an empty stack", (): void => {
  assert.deepEqual(paths({ assembly: assembly([]) }), ["$input.layers"]);
});

void test("refuses a blank role, a zero-thickness cavity and a cavity flagged as a finish", (): void => {
  const cavity: IAutoMovieMaterialLayer = { ...layer("gap", 0), substance: "cavity", material: null };
  assert.deepEqual(
    paths({ assembly: assembly([
      layer("paint", 0.25, true),
      { ...layer("core", 1), role: "" },
      cavity,
      // On the last face, so the finish rules see it as that face's finish.
      { ...cavity, id: "vent", thickness: 0.1, finish: true },
    ]) }),
    ["$input.layers[1].role", "$input.layers[2].thickness", "$input.layers[3].finish"],
  );
});

void test("accepts a stack whose every cited substance the table resolves", (): void => {
  const substances = [{ id: "brick" }] as IAutoMovieMaterialSubstance[];
  assert.deepEqual(paths({ assembly: assembly(WALL), substances }), []);
});
