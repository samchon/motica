import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieConstraintViolation,
  IAutoMovieValidateTextureScale,
} from "@automovie/interface";

import { validateTextureScale } from "./validateTextureScale";

// A mesh whose UVs span 2 by 0.5: a normalized texture set across it repeats
// twice along u, which validateTextureScale refuses on that axis.
const plank = (material: string | null, uvs: number[] | null = [0, 0, 2, 0.5]): object => ({
  id: "plank",
  material,
  geometry: { type: "mesh", mesh: { uvs } },
});

const normalized = { asset: "oak.png", texCoord: 0, colorSpace: "srgb", coordinateSource: "normalized" };

const paths = (models: object[]): string[] => {
  const result = validateTextureScale({ models } as unknown as IAutoMovieValidateTextureScale.IProps);
  const all: IAutoMovieConstraintViolation[] = [...(result.success ? [] : result.errors), ...(result.warnings ?? [])];
  return all.map((v) => v.path);
};

describe("validateTextureScale", (): void => {
  test("compares each textured slot of a part's material with the part's UV span", (): void => {
    assert.deepEqual(
      paths([{ materials: [{ id: "oak", baseColorTexture: normalized }], parts: [plank("oak")] }]),
      ["$input.models[0].parts[0].material.baseColorTexture.u"],
    );
  });

  test("a bare texture id declares no coordinate source, so it is not compared", (): void => {
    assert.deepEqual(paths([{ materials: [{ id: "oak", baseColorTexture: "oak.png" }], parts: [plank("oak")] }]), []);
  });

  test("a part without UV span, material or a resolving material is skipped", (): void => {
    const materials = [{ id: "oak", baseColorTexture: normalized }];
    assert.deepEqual(paths([{ materials, parts: [plank("oak", null)] }]), []);
    assert.deepEqual(paths([{ materials, parts: [plank(null)] }]), []);
    assert.deepEqual(paths([{ materials, parts: [plank("pine")] }]), []);
  });

  test("findings carry the model and part index", (): void => {
    const model = { materials: [{ id: "oak", baseColorTexture: normalized }], parts: [plank(null), plank("oak")] };
    assert.deepEqual(paths([{ materials: [], parts: [] }, model]), [
      "$input.models[1].parts[1].material.baseColorTexture.u",
    ]);
  });
});
