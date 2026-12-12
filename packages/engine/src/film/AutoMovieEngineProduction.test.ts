import { nclose, throwsError, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieChannelValueType,
  type AutoMovieGuidePass,
  IAutoMovieChannel,
  IAutoMovieClip,
  IAutoMovieLight,
  IAutoMovieProductionLighting,
  type IAutoMovieProductionRenderLayer,
  type IAutoMovieProductionRenderLayersForPass,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieEngineProduction, AutoMovieEngineQuaternion } from "../index";
import { namedFacts } from "../internal/test/archetypes/namedFacts";
import { IDENTITY_TRANSFORM } from "../internal/test/engine/IDENTITY_TRANSFORM";
import {
  sameFilmProductionRenderLayers,
} from "../internal/test/engine/sameFilmProductionRenderLayers";

describe("AutoMovieEngineProduction", (): void => {
  test("canonicalProductionFrameRate is the exact rational identity of a frame rate", (): void => {
    assert.deepEqual(
      [
        AutoMovieEngineProduction.canonicalProductionFrameRate(24),
        AutoMovieEngineProduction.canonicalProductionFrameRate({
          numerator: 48,
          denominator: 2,
        }),
        AutoMovieEngineProduction.canonicalProductionFrameRate({
          numerator: 30000,
          denominator: 1001,
        }),
      ],
      [
        { numerator: 24, denominator: 1 },
        { numerator: 24, denominator: 1 },
        { numerator: 30000, denominator: 1001 },
      ],
      "each rate's reduced identity",
    );
    assert.equal(
      throwsError(
        () => AutoMovieEngineProduction.canonicalProductionFrameRate(0),
        "positive integer",
      ) &&
        throwsError(
          () =>
            AutoMovieEngineProduction.canonicalProductionFrameRate({
              numerator: 24,
              denominator: 0,
            }),
          "positive integer terms",
        ),
      true,
      "nonpositive rates are refused",
    );
  });

  test("productionFrameBoundaryToGridTick puts a frame boundary on a destination clock exactly", (): void => {
    const ntsc = { numerator: 30000, denominator: 1001 };
    const two = { numerator: 2, denominator: 1 };
    assert.deepEqual(
      [
        AutoMovieEngineProduction.productionFrameBoundaryToGridTick({
          frame: 1,
          frameRate: ntsc,
          ticksPerSecond: 48000,
          rounding: "floor",
        }),
        AutoMovieEngineProduction.productionFrameBoundaryToGridTick({
          frame: 1,
          frameRate: ntsc,
          ticksPerSecond: 48000,
          rounding: "ceiling",
        }),
        AutoMovieEngineProduction.productionFrameBoundaryToGridTick({
          frame: 1,
          frameRate: ntsc,
          ticksPerSecond: 48000,
          rounding: "nearest",
        }),
        AutoMovieEngineProduction.productionFrameBoundaryToGridTick({
          frame: 1,
          frameRate: two,
          ticksPerSecond: 3,
          rounding: "nearest",
        }),
        AutoMovieEngineProduction.productionFrameBoundaryToGridTick({
          frame: 1,
          frameRate: two,
          ticksPerSecond: 3,
          rounding: "floor",
        }),
        AutoMovieEngineProduction.productionFrameBoundaryToGridTick({
          frame: 0,
          frameRate: ntsc,
          ticksPerSecond: 48000,
          rounding: "ceiling",
        }),
      ],
      [1601, 1602, 1602, 2, 1, 0],
      "each boundary's tick",
    );
    assert.equal(
      throwsError(
        () =>
          AutoMovieEngineProduction.productionFrameBoundaryToGridTick({
            frame: -1,
            frameRate: two,
            ticksPerSecond: 3,
            rounding: "floor",
          }),
        "nonnegative",
      ) &&
        throwsError(
          () =>
            AutoMovieEngineProduction.productionFrameBoundaryToGridTick({
              frame: 1,
              frameRate: two,
              ticksPerSecond: 0,
              rounding: "floor",
            }),
          "positive safe integer",
        ),
      true,
      "a negative frame and a zero clock are refused",
    );
  });

  test("resolves exact film rates and rejects inconsistent declarations", (): void => {
    const ntsc = { numerator: 30000, denominator: 1001 };
    assert.deepEqual(
      [
        AutoMovieEngineProduction.resolveProductionFrameRate({ fps: 24 }),
        AutoMovieEngineProduction.resolveProductionFrameRate({
          fps: 30,
          frameRate: { numerator: 60, denominator: 2 },
        }),
        AutoMovieEngineProduction.resolveProductionFrameRate({
          fps: 30000 / 1001,
          frameRate: ntsc,
        }),
      ],
      [{ numerator: 24, denominator: 1 }, { numerator: 30, denominator: 1 }, ntsc],
      "the exact rate of each production",
    );
    assert.equal(
      throwsError(
        () =>
          AutoMovieEngineProduction.resolveProductionFrameRate({
            fps: 29.97,
            frameRate: ntsc,
          }),
        "does not equal",
      ),
      true,
      "a rational rate disagreeing with fps is refused",
    );
  });
});

/** Half an hour of story time, in seconds: the span the film runs across. */
const SPAN: number = 1800;

function pointer(
  target: string,
  valueType: AutoMovieChannelValueType,
): IAutoMovieChannel {
  return { kind: "pointer", pointer: target, valueType };
}

/** A one-track clip on the STORY clock, which is as long as the span it covers. */
function storyClip(
  id: string,
  channel: IAutoMovieChannel,
  times: number[],
  values: number[],
): IAutoMovieClip {
  return {
    id,
    name: null,
    duration: SPAN,
    loop: "none",
    tracks: [{ channel, times, values, interpolation: "linear" }],
  };
}

function keyed(q: IAutoMovieQuaternion): number[] {
  return [q.x, q.y, q.z, q.w];
}

function directionOf(light: IAutoMovieLight): IAutoMovieVector3 {
  return AutoMovieEngineQuaternion.rotateVector(light.transform.rotation, {
    x: 0,
    y: 0,
    z: -1,
  });
}

/** The authored directional source turns a quarter turn and fades over the span. */
const daylight: IAutoMovieLight = {
  id: "daylight",
  type: "directional",
  transform: IDENTITY_TRANSFORM,
  color: { r: 1, g: 1, b: 1, a: null, hex: null },
  intensity: 3,
};

const moon: IAutoMovieLight = {
  id: "moon",
  type: "directional",
  transform: IDENTITY_TRANSFORM,
  color: { r: 0.6, g: 0.7, b: 1, a: null, hex: null },
  intensity: 0.2,
};

function lighting(): IAutoMovieProductionLighting {
  const aboutY = AutoMovieEngineQuaternion.prepareAxisAngle({
    x: 0,
    y: 1,
    z: 0,
  });
  return {
    id: "production-light",
    name: null,
    lights: [daylight],
    motions: [
      storyClip(
        "daylightTurns",
        pointer("/lights/daylight/rotation", "quaternion"),
        [0, SPAN],
        [...keyed(aboutY(0)), ...keyed(aboutY(90))],
      ),
      storyClip(
        "daylightFades",
        pointer("/lights/daylight/intensity", "scalar"),
        [0, SPAN],
        [3, 0.5],
      ),
    ],
  };
}

/** A scene light of the shot's own, which the production never addresses. */
const practical: IAutoMovieLight = {
  id: "practical",
  type: "point",
  transform: IDENTITY_TRANSFORM,
  color: { r: 1, g: 0.8, b: 0.5, a: null, hex: null },
  intensity: 1.4,
  range: 4,
};

/**
 * A scene's own copy of the production source: a reference, not a restaging.
 *
 * It faces +Z at intensity .1 while the source opens facing -Z at intensity 3,
 * distinguishing inherited state from an unchanged staged copy.
 */
const stagedDaylight: IAutoMovieLight = {
  id: "daylight",
  type: "directional",
  transform: {
    ...IDENTITY_TRANSFORM,
    rotation: { x: 0, y: 1, z: 0, w: 0 },
  },
  color: { r: 1, g: 1, b: 1, a: null, hex: null },
  intensity: 0.1,
};

function lightOf(lights: IAutoMovieLight[], id: string): IAutoMovieLight {
  return lights.find((light: IAutoMovieLight): boolean => light.id === id)!;
}

function frame(
  layers: IAutoMovieProductionRenderLayer[],
): IAutoMovieProductionRenderLayersForPass.IFrame<IAutoMovieProductionRenderLayer> {
  return { layers };
}

describe("AutoMovieEngineProduction.inheritProductionLighting", (): void => {
  function readInheritedLighting(
    input: Parameters<typeof AutoMovieEngineProduction.inheritProductionLighting>[0],
  ): IAutoMovieLight[] {
    const result = AutoMovieEngineProduction.inheritProductionLighting(input);
    assert.ok(result.success);
    return result.value;
  }

  /**
   * Resolves inherited story-clock lights and checks endpoint/midpoint direction
   * and intensity, rate mapping, missing lighting/pin pass-through identity and
   * ordered replacement/append.
   *
   * Scenarios:
   *
   * 1. Resolve start, midpoint and end against deliberately different staged state.
   * 2. Compress the authored story span into two shot seconds.
   * 3. Preserve staged element identity/order/count when production or pin is
   *    absent.
   * 4. Replace production ids in place, retain practical identity and append the
   *    untouched moon.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios identify the story-clock transition, rate change, optional pass-through and ordered replacement or addition of light identities.
   * @evidence contracts/development/testing.md#behavioral-verification The test resolves inherited lighting for prepared production pins, checks direction and intensity along the actual blend, and compares output object order and identity for omitted and merged inputs.
   * @evidence contracts/development/testing.md#independent-expectations The original and replacement staged data deliberately differ, so the authored production keys determine endpoint and midpoint light values. The selected pin maps the story interval into two shot seconds. The declared repeated IDs identify replacements while the moon has no prior slot.
   */
  test("resolves inherited story-clock lights and checks endpoint/midpoint direction and intensity, rate mapping, missing lighting/pin pass-through identity and ordered replacement/append", (): void => {
    const staged: IAutoMovieLight[] = [practical, stagedDaylight];
    const authored: IAutoMovieProductionLighting = lighting();
    function at(originSeconds: number, seconds: number = 0): IAutoMovieLight {
      return lightOf(
        readInheritedLighting({
          lighting: authored,
          lights: staged,
          pin: { originSeconds },
          seconds,
        }),
        "daylight",
      );
    }

    // 1. one source, three story moments, three lightings.
    const opening: IAutoMovieLight = at(0);
    const midday: IAutoMovieLight = at(SPAN / 2);
    const closing: IAutoMovieLight = at(SPAN);
    assert.ok(vclose(directionOf(opening), { x: 0, y: 0, z: -1 }) &&
        nclose(opening.intensity, 3) &&
        vclose(directionOf(midday), {
          x: -Math.SQRT1_2,
          y: 0,
          z: -Math.SQRT1_2,
        }) &&
        nclose(midday.intensity, 1.75) &&
        vclose(directionOf(closing), { x: -1, y: 0, z: 0 }) &&
        nclose(closing.intensity, 0.5), "shots pinned at different story times inherit different states from one source");

    // 2. a compressed shot crosses the whole span from inside two seconds.
    function compressed(seconds: number): IAutoMovieLight {
      return lightOf(
        readInheritedLighting({
          lighting: authored,
          lights: staged,
          pin: { originSeconds: 0, rate: SPAN / 2 },
          seconds,
        }),
        "daylight",
      );
    }
    assert.ok(nclose(compressed(1).intensity, 1.75) &&
        vclose(directionOf(compressed(2)), { x: -1, y: 0, z: 0 }), "a shot that compresses story time carries the source at its own rate");

    // 3. nothing declared, or nothing pinned: unchanged, element by element.
    const undeclared: IAutoMovieLight[] =
      readInheritedLighting({
        lighting: null,
        lights: staged,
        pin: { originSeconds: SPAN },
        seconds: 0,
      });
    const unpinned: IAutoMovieLight[] =
      readInheritedLighting({
        lighting: authored,
        lights: staged,
        pin: null,
        seconds: 0,
      });
    assert.deepEqual(namedFacts([
        [
          "undeclaredIsTheStagedList",
          (): boolean =>
            undeclared.every(
              (light: IAutoMovieLight, i: number): boolean => light === staged[i],
            ),
        ],
        [
          "undeclaredAddsNothing",
          (): boolean => undeclared.length === staged.length,
        ],
        [
          "unpinnedIsTheStagedList",
          (): boolean =>
            unpinned.every(
              (light: IAutoMovieLight, i: number): boolean => light === staged[i],
            ),
        ],
        ["unpinnedAddsNothing", (): boolean => unpinned.length === staged.length],
      ]), {
        undeclaredIsTheStagedList: true,
        undeclaredAddsNothing: true,
        unpinnedIsTheStagedList: true,
        unpinnedAddsNothing: true,
      }, "a production declaring no lighting, and an unpinned shot, are unchanged from today");

    // 4. replace by id in place, keep the rest by identity, append the unstaged.
    const merged: IAutoMovieLight[] =
      readInheritedLighting({
        lighting: { ...authored, lights: [daylight, moon] },
        lights: staged,
        pin: { originSeconds: SPAN },
        seconds: 0,
      });
    assert.deepEqual(merged.map((light: IAutoMovieLight): string => light.id), ["practical", "daylight", "moon"], "the merge replaces by id in staging order and appends an unstaged source last");
    assert.deepEqual(namedFacts([
        ["practicalByIdentity", (): boolean => merged[0] === practical],
        ["daylightIsInherited", (): boolean => merged[1] !== stagedDaylight],
        ["moonByIdentity", (): boolean => merged[2] === moon],
      ]), {
        practicalByIdentity: true,
        daylightIsInherited: true,
        moonByIdentity: true,
      }, "an unaddressed staged light and an untouched source retain identity");
    assert.ok(nclose(merged[1]!.intensity, 0.5), "the merged daylight carries its closing intensity");
  });

  test("retains inherited light values and the source of a refused production channel", (): void => {
    const authored: IAutoMovieProductionLighting = lighting();
    const channel = { kind: "pointer", pointer: "/lights/missing/intensity", valueType: "scalar" } as const;
    const result = AutoMovieEngineProduction.inheritProductionLighting({
      lighting: {
        ...authored,
        motions: [...authored.motions, {
          id: "missing-light",
          name: null,
          duration: SPAN,
          loop: "none",
          tracks: [{ channel, times: [0], values: [4], interpolation: "step" }],
        }],
      },
      lights: [practical, stagedDaylight],
      pin: { originSeconds: SPAN },
      seconds: 0,
    });
    assert.ok(!result.success);
    assert.equal(result.value[0], practical);
    assert.ok(nclose(result.value[1]!.intensity, 0.5));
    assert.deepEqual(
      result.errors.map(({ path, value }) => [path, value]),
      [[`$production.lighting.motions[${authored.motions.length}].tracks[0].channel`, channel]],
    );
  });
});

describe("AutoMovieEngineProduction.productionRenderLayersForPass", (): void => {
  /**
   * Selects render layers for beauty and all five structural passes, checking
   * copy isolation, heavier-layer selection, incoming tie precedence and fade
   * preservation/full structural weight.
   *
   * Scenarios:
   *
   * 1. Preserve beauty blend weights after mutating the earlier returned copy.
   * 2. Select outgoing/incoming heavier neighbours for all five structural passes.
   * 3. Select the incoming layer at an exact mask-pass tie.
   * 4. Keep singleton fade weight for beauty and full weight for depth.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios describe copy isolation, complementary beauty layers, structural winner and tie selection, and singleton fade weights.
   * @evidence contracts/development/testing.md#behavioral-verification The test calls productionRenderLayersForPass for beauty and each structural pass. It mutates one returned beauty layer and reads later output, then checks both weight orders, equal weights and a singleton fade.
   * @evidence contracts/development/testing.md#independent-expectations Authored weights directly identify the larger layer. At a tie the incoming layer wins the structural mask. Beauty keeps the supplied fade and blend weights, while the selected structural layer is represented at full weight.
   */
  test("selects render layers for beauty and all five structural passes, checking copy isolation, heavier-layer selection, incoming tie precedence and fade preservation/full structural weight", (): void => {
    const outgoingHeavy: IAutoMovieProductionRenderLayersForPass.IFrame<IAutoMovieProductionRenderLayer> = frame([
      { shot: "a", sourceFrame: 20, weight: 0.75 },
      { shot: "b", sourceFrame: 3, weight: 0.25 },
    ]);
    const beauty: IAutoMovieProductionRenderLayer[] =
      AutoMovieEngineProduction.productionRenderLayersForPass(
        outgoingHeavy,
        "beauty",
      );
    beauty[0]!.weight = 0;
    assert.ok(sameFilmProductionRenderLayers(
        AutoMovieEngineProduction.productionRenderLayersForPass(
          outgoingHeavy,
          "beauty",
        ),
        [
          { shot: "a", sourceFrame: 20, weight: 0.75 },
          { shot: "b", sourceFrame: 3, weight: 0.25 },
        ],
      ) && nclose(beauty[0]!.weight, 0), "beauty keeps the sampled blend and returns a copy");

    const structural: AutoMovieGuidePass[] = [
      "depth",
      "mask",
      "normal",
      "outline",
      "pose",
    ];
    const incomingHeavy: IAutoMovieProductionRenderLayersForPass.IFrame<IAutoMovieProductionRenderLayer> = frame([
      { shot: "a", sourceFrame: 21, weight: 0.25 },
      { shot: "b", sourceFrame: 4, weight: 0.75 },
    ]);
    assert.ok(structural.every(
        (pass: AutoMovieGuidePass): boolean =>
          sameFilmProductionRenderLayers(
            AutoMovieEngineProduction.productionRenderLayersForPass(
              outgoingHeavy,
              pass,
            ),
            [{ shot: "a", sourceFrame: 20, weight: 1 }],
          ) &&
          sameFilmProductionRenderLayers(
            AutoMovieEngineProduction.productionRenderLayersForPass(
              incomingHeavy,
              pass,
            ),
            [{ shot: "b", sourceFrame: 4, weight: 1 }],
          ),
      ), "structural passes select the heavier layer at full weight");
    assert.ok(sameFilmProductionRenderLayers(
        AutoMovieEngineProduction.productionRenderLayersForPass(
          frame([
            { shot: "a", sourceFrame: 20, weight: 0.5 },
            { shot: "b", sourceFrame: 3, weight: 0.5 },
          ]),
          "mask",
        ),
        [{ shot: "b", sourceFrame: 3, weight: 1 }],
      ), "an exact tie selects the incoming layer");
    const fading: IAutoMovieProductionRenderLayersForPass.IFrame<IAutoMovieProductionRenderLayer> = frame([
      { shot: "f", sourceFrame: 9, weight: 0.25 },
    ]);
    assert.ok(sameFilmProductionRenderLayers(
        AutoMovieEngineProduction.productionRenderLayersForPass(fading, "depth"),
        [{ shot: "f", sourceFrame: 9, weight: 1 }],
      ) &&
        sameFilmProductionRenderLayers(
          AutoMovieEngineProduction.productionRenderLayersForPass(fading, "beauty"),
          [{ shot: "f", sourceFrame: 9, weight: 0.25 }],
        ), "a fading layer is full weight for structure and faded for beauty");
  });
});
