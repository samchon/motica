import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieConstraintError,
  IAutoMovieSceneEnvironment,
  IAutoMovieValidateSceneEnvironment,
} from "@automovie/interface";

import { validateSceneEnvironment } from "./validateSceneEnvironment";

const environment = (over: object = {}): IAutoMovieSceneEnvironment =>
  ({
    image: null,
    background: { r: 0.1, g: 0.2, b: 0.3, a: 1, hex: null },
    intensity: 1,
    rotationDeg: 0,
    exposure: 1,
    toneMapping: "aces",
    shadows: { enabled: true, type: "vsm" },
    ...over,
  }) as unknown as IAutoMovieSceneEnvironment;

const paths = (props: IAutoMovieValidateSceneEnvironment.IProps): string[] => {
  const result = validateSceneEnvironment(props);
  return result.success
    ? []
    : result.errors.map((v: IAutoMovieConstraintError): string => v.path);
};

const lights: IAutoMovieValidateSceneEnvironment.IProps["lights"] = [
  { id: "key", type: "directional", castShadow: true },
  { id: "bulb", type: "point", castShadow: true },
];

describe("validateSceneEnvironment", (): void => {
  test("admits a flat background or an image with none", (): void => {
    assert.deepEqual(paths({ environment: environment() }), []);
    assert.deepEqual(paths({ environment: environment({ image: "sky.hdr", background: null }) }), []);
  });

  test("an image beside a flat background refuses the background", (): void => {
    assert.deepEqual(paths({ environment: environment({ image: "sky.hdr" }) }), ["$input.background"]);
  });

  test("intensity may be zero but exposure must be positive", (): void => {
    assert.deepEqual(paths({ environment: environment({ intensity: 0 }) }), []);
    assert.deepEqual(paths({ environment: environment({ intensity: -1, exposure: 0 }) }), [
      "$input.intensity",
      "$input.exposure",
    ]);
  });

  test("a shadowed point light under VSM keeps its scene-light path", (): void => {
    assert.deepEqual(paths({ environment: environment(), lights }), ["$input.lights[1].castShadow"]);
    assert.deepEqual(
      paths({ environment: environment({ shadows: { enabled: true, type: "pcf" } }), lights }),
      [],
    );
    assert.deepEqual(
      paths({ environment: environment({ shadows: { enabled: false, type: "vsm" } }), lights }),
      [],
    );
  });

  test("retains each unsupported shadow and the independent exposure error", (): void => {
    const result = validateSceneEnvironment({
      environment: environment({ exposure: 0 }),
      lights: [...lights, { id: "fill", type: "point", castShadow: true }],
    });
    assert.ok(result.success === false);
    assert.deepEqual(result.errors.map(({ domain, path }) => [domain, path]), [
      ["constraint", "$input.exposure"],
      ["constraint", "$input.lights[1].castShadow"],
      ["constraint", "$input.lights[2].castShadow"],
    ]);
  });
});
