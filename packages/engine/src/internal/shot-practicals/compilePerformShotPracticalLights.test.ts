import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  AutoMovieViolationKind,
  IAutoMovieClip,
  IAutoMovieConstraintViolation,
  IAutoMovieModel,
  IAutoMoviePerformShotProps,
  IAutoMoviePointLight,
  IAutoMoviePracticalLightBinding,
  IAutoMovieTrack,
  IAutoMovieTransform,
  IAutoMovieVector3,
  IAutoMovieViolationCollector,
} from "@automovie/interface";

import { compilePerformShotPracticalLights } from "./compilePerformShotPracticalLights";

const IDENTITY_TRANSFORM: IAutoMovieTransform = {
  translation: { x: 0, y: 0, z: 0 },
  rotation: { x: 0, y: 0, z: 0, w: 1 },
  scale: { x: 1, y: 1, z: 1 },
};

/** A collector that keeps each pushed error; this compiler only pushes. */
function collector(): IAutoMovieViolationCollector {
  const items: IAutoMovieConstraintViolation[] = [];
  function unused(): never {
    throw new Error("the practical light compiler only pushes findings");
  }
  return {
    items,
    push(
      kind: AutoMovieViolationKind,
      path: string,
      expected: string,
      value: unknown,
    ): void {
      items.push({ kind, severity: "error", path, expected, value });
    },
    warn: unused,
    range: unused,
    nonEmpty: unused,
    direction: unused,
    positive: unused,
    unitQuaternion: unused,
    toValidation: unused,
  };
}

const near: IAutoMoviePracticalLightBinding = {
  id: "near-binding",
  light: "near",
  prop: "torch",
  emitter: "tip",
  sampleTimes: [0.5, 0.25, 0.5],
};
const far: IAutoMoviePracticalLightBinding = {
  id: "far-binding",
  light: "far",
  prop: "torch",
  emitter: "base",
  sampleTimes: [0.75, 0.5],
};

test("samples the shared prop once per distinct second while retaining each light's clip", (): void => {
  const lone: IBake = fixture().bake([near]);
  assert.deepEqual(lone.violations, []);
  assert.equal(lone.worldReads, 4, "one light has four canonical seconds");
  assertPositions(lone.clips[1]!, "near", [0, 0.25, 0.5, 1], [11, 11.5, 12, 13]);

  const shared: IBake = fixture().bake([near, far]);
  assert.deepEqual(shared.violations, []);
  assert.deepEqual(shared.clips.map((clip: IAutoMovieClip): string => clip.id), [
    "authored-intensity", "near-binding", "far-binding",
  ]);
  assert.deepEqual(shared.clips[0], lone.clips[0]);
  assert.deepEqual(shared.clips[1], lone.clips[1]);
  assertPositions(shared.clips[2]!, "far", [0, 0.5, 0.75, 1], [12, 14, 15, 16]);
  // The two grids share 0, 0.5, and 1 and each adds one other second.
  assert.equal(shared.worldReads, 5, "one prop sample for each unique second");

  const reversed: IBake = fixture().bake([far, near]);
  assert.deepEqual(reversed.violations, []);
  assert.deepEqual(reversed.clips, [
    shared.clips[0], shared.clips[2], shared.clips[1],
  ]);
  assert.equal(reversed.worldReads, 5);
});

test("does not share a sample across separately staged props", (): void => {
  const separate: IBake = fixture().bake([near, { ...far, prop: "lantern" }]);
  assert.deepEqual(separate.violations, []);
  assert.equal(separate.worldReads, 8);
  assertPositions(separate.clips[1]!, "near", [0, 0.25, 0.5, 1], [11, 11.5, 12, 13]);
  assertPositions(separate.clips[2]!, "far", [0, 0.5, 0.75, 1], [102, 104, 105, 106]);
});

test("refuses a later moving binding without samples without rereading the prop", (): void => {
  const baked: IBake = fixture().bake([near, { ...far, sampleTimes: [] }]);
  assert.equal(baked.worldReads, 4);
  assert.deepEqual(baked.clips.map((clip: IAutoMovieClip): string => clip.id), [
    "authored-intensity", "near-binding",
  ]);
  assert.deepEqual(
    baked.violations.map(({ path, expected }): [string, string] => [
      path, expected,
    ]),
    [[
      "$input.practicalLights[1].sampleTimes",
      "practical light sample times are required for a moving prop",
    ]],
  );
});

test("sampling the same staged prop in a new bake reads its new placement", (): void => {
  const shot: IFixture = fixture();
  const before: IBake = shot.bake([near, far]);
  assert.equal(before.worldReads, 5);

  shot.place(20);
  const after: IBake = shot.bake([far, near]);
  assert.deepEqual(after.violations, []);
  assert.equal(after.worldReads, 5);
  assertPositions(after.clips[1]!, "far", [0, 0.5, 0.75, 1], [22, 24, 25, 26]);
  assertPositions(after.clips[2]!, "near", [0, 0.25, 0.5, 1], [21, 21.5, 22, 23]);
  assertPositions(before.clips[1]!, "near", [0, 0.25, 0.5, 1], [11, 11.5, 12, 13]);
});

interface IBake {
  clips: IAutoMovieClip[];
  violations: IAutoMovieConstraintViolation[];
  worldReads: number;
}

interface IFixture {
  bake(bindings: readonly IAutoMoviePracticalLightBinding[]): IBake;
  place(x: number): void;
}

function fixture(): IFixture {
  let base: number = 10;
  let worldReads: number = 0;
  function stagedTransform(x: () => number): IAutoMovieTransform {
    return {
      ...IDENTITY_TRANSFORM,
      // Every real prop-world read takes staged translation when only scale is keyed.
      get translation(): IAutoMovieVector3 {
        ++worldReads;
        return { x: x(), y: 0, z: 0 };
      },
    };
  }
  const model: IAutoMovieModel = {
    id: "torch-model",
    name: null,
    origin: "generated",
    parts: [],
    skeleton: null,
    body: null,
    materials: [],
    asset: null,
    affordances: [
      {
        id: "tip",
        kind: "socket",
        extent: null,
        frame: { ...IDENTITY_TRANSFORM, translation: { x: 1, y: 0, z: 0 } },
      },
      {
        id: "base",
        kind: "socket",
        extent: null,
        frame: { ...IDENTITY_TRANSFORM, translation: { x: 2, y: 0, z: 0 } },
      },
    ],
  };
  const light: IAutoMoviePointLight = {
    id: "near",
    type: "point",
    transform: IDENTITY_TRANSFORM,
    color: { r: 1, g: 1, b: 1, a: null, hex: null },
    intensity: 8,
    range: 12,
  };
  const props: IAutoMoviePerformShotProps = {
    script: { logline: "", theme: "", cast: [], beats: [] },
    staged: {
      mounts: [],
      scene: {
        id: "studio",
        name: null,
        lights: [light, { ...light, id: "far" }],
        cameras: [],
        nodes: [
          {
            id: "torch",
            model: model.id,
            transform: stagedTransform(() => base),
            motion: null,
            pose: null,
          },
          {
            id: "lantern",
            model: model.id,
            transform: stagedTransform(() => 100),
            motion: null,
            pose: null,
          },
        ],
      },
    },
    performance: {
      beat: "lighting",
      plan: "",
      draft: [],
      revise: { review: "", final: null },
      duration: 1,
    },
    models: [model],
    synthesize: () => null,
    skeleton: () => null,
  };
  const moving: IAutoMovieClip = {
    id: "torch-scale",
    name: null,
    duration: 1,
    loop: "none",
    tracks: ["torch", "lantern"].map((node: string): IAutoMovieTrack => ({
      channel: { kind: "node", node, path: "scale" },
      times: [0, 1],
      values: [1, 1, 1, 3, 1, 1],
      interpolation: "linear",
    })),
  };
  const known: IAutoMovieClip = {
    id: "authored-intensity",
    name: null,
    duration: 1,
    loop: "none",
    tracks: [
      {
        channel: {
          kind: "pointer",
          pointer: "/lights/near/intensity",
          valueType: "scalar",
        },
        times: [0, 1],
        values: [8, 8],
        interpolation: "linear",
      },
    ],
  };
  return {
    bake(bindings: readonly IAutoMoviePracticalLightBinding[]): IBake {
      worldReads = 0;
      const out: IAutoMovieViolationCollector = collector();
      const clips: IAutoMovieClip[] | undefined =
        compilePerformShotPracticalLights(
          { ...props, practicalLights: bindings },
          [moving],
          [known],
          out,
        );
      assert(clips);
      return { clips, violations: out.items, worldReads };
    },
    place(x: number): void {
      base = x;
    },
  };
}

function assertPositions(
  clip: IAutoMovieClip,
  light: string,
  times: readonly number[],
  x: readonly number[],
): void {
  assert.deepEqual(clip.tracks, [
    {
      channel: {
        kind: "pointer",
        pointer: `/lights/${light}/position`,
        valueType: "vec3",
      },
      times,
      values: x.flatMap((value: number): number[] => [value, 0, 0]),
      interpolation: "linear",
    },
  ]);
}
