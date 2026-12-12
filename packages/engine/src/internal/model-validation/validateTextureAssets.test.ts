import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieConstraintViolation, IAutoMovieTextureClosureInput } from "@automovie/interface";

import { validateTextureAssets } from "./validateTextureAssets";

const PNG = { mediaType: "image/png", width: 512, height: 512 };

const use = (kind: string, id: string, production: string = "film"): object => ({
  production,
  consumer: { kind, id },
});

// Every registered asset reads as a 512 px PNG, so checkAsset only answers
// for registration and the consumer ledger.
function run(input: object): string[] {
  const props = {
    production: "film",
    assets: [],
    models: [],
    scenes: [],
    facts: (): object => PNG,
    ...input,
  } as unknown as IAutoMovieTextureClosureInput;
  const result = validateTextureAssets(props);
  const all: IAutoMovieConstraintViolation[] = [...(result.success ? [] : result.errors), ...(result.warnings ?? [])];
  return all.map((v) => v.path);
}

describe("validateTextureAssets", (): void => {
  test("a registered texture with its exact consumer use passes", (): void => {
    assert.deepEqual(
      run({
        assets: [{ path: "oak.png", uses: [use("material-texture", "table")] }],
        models: [{ id: "table", materials: [{ id: "oak", baseColorTexture: "oak.png" }] }],
      }),
      [],
    );
  });

  test("a carried image needs no ledger row", (): void => {
    assert.deepEqual(
      run({
        models: [{ id: "table", images: [{ id: "oak.png" }], materials: [{ id: "oak", baseColorTexture: "oak.png" }] }],
      }),
      [],
    );
  });

  test("the same bytes bound as a colour and as a measurement are refused at every binding", (): void => {
    assert.deepEqual(
      run({
        assets: [{ path: "oak.png", uses: [use("material-texture", "table")] }],
        models: [
          { id: "table", materials: [{ id: "oak", baseColorTexture: "oak.png", normalTexture: "oak.png" }] },
        ],
      }),
      ["$input.models[0].materials[0].baseColorTexture", "$input.models[0].materials[0].normalTexture"],
    );
  });

  test("a ledger use of this production that nothing binds any more is stale", (): void => {
    assert.deepEqual(
      run({
        assets: [
          {
            path: "oak.png",
            uses: [
              use("material-texture", "table"),
              use("material-texture", "chair"),
              use("material-texture", "chair", "other"),
              use("audio", "chair"),
            ],
          },
        ],
        models: [{ id: "table", materials: [{ id: "oak", baseColorTexture: "oak.png" }] }],
      }),
      ["$input.assets[0].uses[1]"],
    );
  });

  test("environment and surface images are claimed for their shot", (): void => {
    assert.deepEqual(
      run({
        assets: [
          { path: "sky.png", uses: [use("scene-environment", "s1")] },
          { path: "logo.png", uses: [use("surface-graphic", "s1")] },
        ],
        scenes: [{ shot: "s1", environment: { image: "sky.png" } }, { shot: "s2", environment: null }],
        surfaceImages: [{ shot: "s1", model: "sign", asset: "logo.png" }],
      }),
      [],
    );
  });

  test("an unregistered texture is refused at its slot", (): void => {
    assert.deepEqual(run({ models: [{ id: "table", materials: [{ id: "oak", baseColorTexture: "oak.png" }] }] }), [
      "$input.models[0].materials[0].baseColorTexture",
    ]);
  });
});
