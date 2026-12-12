import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieChannel,
  IAutoMovieClip,
  IAutoMovieDirectionalLight,
  IAutoMoviePointLight,
} from "@automovie/interface";

import { IDENTITY_TRANSFORM } from "../../test/engine/IDENTITY_TRANSFORM";
import { resolveShotLighting } from "./resolveShotLighting";

const key: IAutoMoviePointLight = {
  id: "key/blue~fill",
  type: "point",
  transform: IDENTITY_TRANSFORM,
  color: { r: 0.5, g: 0.6, b: 0.7, a: null, hex: null },
  intensity: 3,
  range: 9,
  castShadow: true,
};
const sun: IAutoMovieDirectionalLight = {
  id: "sun",
  type: "directional",
  transform: IDENTITY_TRANSFORM,
  color: { r: 1, g: 1, b: 1, a: null, hex: null },
  intensity: 2,
};

function pointer(pointer: string): IAutoMovieChannel {
  return { kind: "pointer", pointer, valueType: "scalar" };
}

describe("shot lighting resolution", () => {
  test("decodes a canonical light ID and accumulates tracks across seeks", () => {
    const clip: IAutoMovieClip = {
      id: "adjust-key",
      name: null,
      duration: 2,
      loop: "none",
      tracks: [
        {
          channel: pointer("/lights/key~1blue~0fill/intensity"),
          interpolation: "linear",
          times: [0, 2],
          values: [2, 6],
        },
        {
          channel: pointer("/lights/key~1blue~0fill/range"),
          interpolation: "step",
          times: [0, 1],
          values: [8, 5],
        },
      ],
    };
    for (const [seconds, intensity, range] of [
      [2, 6, 5],
      [0, 2, 8],
      [1, 4, 5],
      [0, 2, 8],
    ] as const) {
      const result = resolveShotLighting({
        lights: [sun, key],
        clips: [clip],
        seconds,
      });
      assert.ok(result.success);
      const [unchanged, adjusted] = result.value;
      assert.equal(unchanged, sun);
      assert.ok(adjusted?.type === "point");
      assert.equal(adjusted.id, key.id);
      assert.equal(adjusted.intensity, intensity);
      assert.equal(adjusted.range, range);
      assert.equal(adjusted.transform, key.transform);
      assert.equal(adjusted.color, key.color);
      assert.equal(adjusted.castShadow, true);
    }
    assert.equal(key.intensity, 3);
    assert.equal(key.range, 9);
  });

  const refused: {
    title: string;
    channel: IAutoMovieChannel;
    value: number[];
    message: RegExp;
  }[] = [
    {
      title: "a node channel on the light clock",
      channel: { kind: "node", node: "sun", path: "translation" },
      value: [0, 1, 2],
      message: /track must address \/lights\/<id>\/<property>/,
    },
    {
      title: "a noncanonical escape in a light ID",
      channel: pointer("/lights/key~2blue/intensity"),
      value: [1],
      message: /track must address \/lights\/<id>\/<property>/,
    },
    {
      title: "a light absent from staging",
      channel: pointer("/lights/missing/intensity"),
      value: [1],
      message: /addresses missing light "missing"/,
    },
    {
      title: "a property absent from the staged light kind",
      channel: pointer("/lights/sun/range"),
      value: [1],
      message: /addresses "range".*directional light does not carry/,
    },
  ];
  for (const { title, channel, value, message } of refused)
    test("refuses " + title, () => {
      const clip: IAutoMovieClip = {
        id: "invalid-lamp-target",
        name: null,
        duration: 1,
        loop: "none",
        tracks: [
          { channel, times: [0], values: value, interpolation: "step" },
        ],
      };

      const result = resolveShotLighting({ lights: [sun], clips: [clip], seconds: 0 });
      assert.ok(!result.success);
      assert.equal(result.value[0], sun);
      assert.equal(result.errors.length, 1);
      assert.equal(result.errors[0]!.path, "$shot.lightMotions[0].tracks[0].channel");
      assert.deepEqual(result.errors[0]!.value, channel);
      assert.match(result.errors[0]!.reason, message);
    });

  test("retains an independent sampled write from a clip with a refused channel", () => {
    const valid = pointer("/lights/sun/intensity");
    const missing = pointer("/lights/missing/intensity");
    const result = resolveShotLighting({
      lights: [sun],
      seconds: 0,
      clips: [{
        id: "mixed",
        name: null,
        duration: 1,
        loop: "none",
        tracks: [
          { channel: missing, times: [0], values: [7], interpolation: "step" },
          { channel: valid, times: [0], values: [6], interpolation: "step" },
        ],
      }],
    });
    assert.ok(!result.success);
    assert.equal(result.value[0]!.intensity, 6);
    assert.equal(sun.intensity, 2);
    assert.deepEqual(
      result.errors.map(({ path, value, location }) => [path, value, location]),
      [["$shot.lightMotions[0].tracks[0].channel", missing, { subject: "missing" }]],
    );
  });
});
