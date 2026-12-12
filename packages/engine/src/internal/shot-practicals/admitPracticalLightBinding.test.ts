import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieLight,
  IAutoMovieModel,
  IAutoMoviePointLight,
  IAutoMoviePracticalLightBinding,
  IAutoMovieSceneNode,
  IAutoMovieTransform,
} from "@automovie/interface";

import { admitPracticalLightBinding } from "./admitPracticalLightBinding";
import type { IPracticalLightPlan } from "./IPracticalLightPlan";
import type { IPracticalLightRefused } from "./IPracticalLightRefused";

const I: IAutoMovieTransform = {
  translation: { x: 0, y: 0, z: 0 },
  rotation: { x: 0, y: 0, z: 0, w: 1 },
  scale: { x: 1, y: 1, z: 1 },
};
const POINT: IAutoMoviePointLight = {
  id: "p",
  type: "point",
  transform: I,
  color: { r: 1, g: 1, b: 1, a: null, hex: null },
  intensity: 8,
  range: 12,
};
const MODEL: IAutoMovieModel = {
  id: "m",
  name: null,
  origin: "generated",
  parts: [],
  skeleton: null,
  body: null,
  materials: [],
  asset: null,
  affordances: [
    { id: "tip", kind: "socket", extent: null, frame: I },
    { id: "rider", kind: "socket", extent: null, frame: I, rides: "x" },
  ],
};
const TORCH: IAutoMovieSceneNode = {
  id: "torch",
  model: "m",
  transform: I,
  motion: null,
  pose: null,
};
const SCENE = {
  lights: new Map<string, IAutoMovieLight>([
    ["p", POINT],
    [
      "sun",
      {
        id: "sun",
        type: "directional",
        transform: I,
        color: POINT.color,
        intensity: 3,
      },
    ],
  ]),
  nodes: new Map<string, IAutoMovieSceneNode>([
    ["torch", TORCH],
    ["ghost", { ...TORCH, id: "ghost", model: "unregistered" }],
  ]),
  models: new Map<string, IAutoMovieModel>([["m", MODEL]]),
  flames: undefined,
  duration: 2,
};

function admit(
  over: Partial<IAutoMoviePracticalLightBinding>,
  scene: Partial<typeof SCENE> = {},
): IPracticalLightPlan | IPracticalLightRefused {
  return admitPracticalLightBinding(
    { id: "b", light: "p", prop: "torch", emitter: "tip", sampleTimes: [1], ...over },
    3,
    { ...SCENE, ...scene },
  );
}

function refusals(
  result: IPracticalLightPlan | IPracticalLightRefused,
): [string, string, unknown][] {
  assert.equal(result.success, false);
  return (result as IPracticalLightRefused).errors.map(
    ({ path, expected, value }): [string, string, unknown] => [path, expected, value],
  );
}

describe("admitPracticalLightBinding", (): void => {
  test("admits a staged point light on a fixed emitter of a registered prop", (): void => {
    const plan = admit({ on: { start: 0.5, end: 1.5 } });
    assert.equal(plan.success, true);
    const admitted: IPracticalLightPlan = plan as IPracticalLightPlan;
    assert.equal(admitted.index, 3);
    assert.equal(admitted.path, "$input.practicalLights[3]");
    assert.equal(admitted.prop, TORCH);
    assert.equal(admitted.input.light, POINT);
    assert.equal(admitted.input.emitter, MODEL.affordances![0]);
    assert.deepEqual(admitted.input.on, { start: 0.5, end: 1.5 });
    assert.equal(admitted.input.duration, 2);
    assert.equal("flicker" in admitted.input, false);
  });

  test("files the light finding before the prop finding", (): void => {
    assert.deepEqual(refusals(admit({ light: "sun", prop: "nope" })), [
      ["$input.practicalLights[3].light", "must name a staged point or spot light", "sun"],
      ["$input.practicalLights[3].prop", "must name a staged prop", "nope"],
    ]);
  });

  test("refuses a prop without a registered model", (): void => {
    assert.deepEqual(refusals(admit({ prop: "ghost" })), [
      ["$input.practicalLights[3].prop", "must name a prop with a registered model", "unregistered"],
    ]);
  });

  test("refuses an unknown or riding emitter", (): void => {
    for (const emitter of ["nope", "rider"])
      assert.deepEqual(refusals(admit({ emitter })), [
        ["$input.practicalLights[3].emitter", "must name a fixed affordance of the prop model", emitter],
      ]);
  });
});
