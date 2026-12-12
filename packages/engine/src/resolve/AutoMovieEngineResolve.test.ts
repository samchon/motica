import assert from "node:assert/strict";
import { nclose, qclose, throwsError, vclose } from "@automovie/config";
import { AutoMovieChannelValueType, IAutoMovieChannel, IAutoMovieChannelLimit, IAutoMovieClip, IAutoMovieCopyDriver, IAutoMovieDrivenDriver, type IAutoMovieDriver, IAutoMovieIKDriver, IAutoMovieLight, IAutoMovieLightShadow, IAutoMovieModel, type IAutoMovieMotion, type IAutoMovieMotionClipBridge, IAutoMovieNode, type IAutoMoviePose, IAutoMovieProfile, IAutoMovieProfileBinding, type IAutoMoviePropPlacement, type IAutoMoviePropSpec, IAutoMovieQuaternion, type IAutoMovieResolvedBone, type IAutoMovieResolveOutput, type IAutoMovieSampledChannel, IAutoMovieScene, type IAutoMovieSkeleton, IAutoMovieTrack, IAutoMovieTransform, IAutoMovieVector3 } from "@automovie/interface";
import { describe, test } from "vitest";
import { createSkeleton } from "../internal/test/archetypes/createSkeleton";
import { namedFacts } from "../internal/test/archetypes/namedFacts";
import { createDoorPropSpec } from "../internal/test/engine/createDoorPropSpec";
import { createModel } from "../internal/test/engine/createModel";
import { IDENTITY_TRANSFORM } from "../internal/test/engine/IDENTITY_TRANSFORM";
import { joint } from "../internal/test/engine/joint";
import { keyframe } from "../internal/test/engine/keyframe";
import { makeMotion } from "../internal/test/engine/makeMotion";
import { makePose } from "../internal/test/engine/makePose";
import { resolveScene } from "../internal/test/resolve/resolveScene";
import { AutoMovieEngineKinematics } from "../kinematics/AutoMovieEngineKinematics";
import { AutoMovieEngineMatrix4 } from "../math/AutoMovieEngineMatrix4";
import { AutoMovieEngineQuaternion } from "../math/AutoMovieEngineQuaternion";
import { AutoMovieEngineMotionClip } from "../motion/AutoMovieEngineMotionClip";
import { AutoMovieEngineResolve } from "./AutoMovieEngineResolve";

function readShotLighting(
  input: Parameters<typeof AutoMovieEngineResolve.resolveShotLighting>[0],
): IAutoMovieLight[] {
  const result = AutoMovieEngineResolve.resolveShotLighting(input);
  assert.ok(result.success);
  return result.value;
}

function hasLightRefusal(
  input: Parameters<typeof AutoMovieEngineResolve.resolveShotLighting>[0],
  fragment: string,
): boolean {
  const result = AutoMovieEngineResolve.resolveShotLighting(input);
  return !result.success &&
    result.value.every((light, index) => light === input.lights[index]) &&
    result.errors.some((finding) =>
      finding.path === "$shot.lightMotions[0].tracks[0].channel" &&
      finding.reason.includes(fragment)
    );
}

describe("AutoMovieEngineResolve.applyLightOverride", (): void => {
  /** A point light with every other field at rest. */
  const POINT: IAutoMovieLight = {
    id: "lamp",
    type: "point",
    transform: {
      translation: { x: 0, y: 2, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      scale: { x: 1, y: 1, z: 1 },
    },
    color: { r: 1, g: 1, b: 1, a: null, hex: null },
    intensity: 1,
    range: 5,
  };

  /**
   * Light overrides replace selected point light fields and preserve the tested
   * identity and transform fields.
   *
   * Scenarios:
   *
   * 1. An intensity and range override replace those fields and keep the id, color
   *    and transform records.
   * 2. A position override changes the tested Y coordinate and keeps rotation
   *    and scale.
   * 3. A directional light receives the intensity override and retains its type
   *    and identifier when a range also appears in the override.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the observed point-light intensity, range and position overrides, retained transform fields, and directional-light identity.
   * @evidence contracts/development/testing.md#behavioral-verification Calls `applyLightOverride` with typed point and directional lights. It reads the replaced scalars, the Y coordinate of the replacement position, and retained color, transform, rotation, and scale references where asserted.
   * @evidence contracts/development/testing.md#independent-expectations The point light receives intensity 0.25 and range 9. A separate position override supplies Y 5 with the same rotation and scale, and a directional light named sun retains its type and ID with intensity 3.
   */
  test("light overrides replace selected point light fields and preserve the tested identity and transform fields", (): void => {
    const dimmed: IAutoMovieLight = AutoMovieEngineResolve.applyLightOverride(
      POINT,
      {
        intensity: 0.25,
        range: 9,
      },
    );
    assert.ok(dimmed.type === "point" &&
        dimmed.range === 9 &&
        dimmed.intensity === 0.25 &&
        dimmed.id === "lamp" &&
        dimmed.color === POINT.color &&
        dimmed.transform === POINT.transform, "replaced and carried");
    const moved: IAutoMovieLight = AutoMovieEngineResolve.applyLightOverride(
      POINT,
      {
        position: { x: 4, y: 5, z: 6 },
      },
    );
    assert.ok(moved.transform.translation.y === 5 &&
        moved.transform.rotation === POINT.transform.rotation &&
        moved.transform.scale === POINT.transform.scale, "a position");
    const sun: IAutoMovieLight = AutoMovieEngineResolve.applyLightOverride(
      {
        id: "sun",
        type: "directional",
        transform: POINT.transform,
        color: POINT.color,
        intensity: 1,
      },
      { range: 9, intensity: 3 },
    );
    assert.ok(sun.type === "directional" && sun.intensity === 3 && sun.id === "sun", "a directional light takes the intensity and stays directional");
  });
});

describe("AutoMovieEngineResolve.applyLightOverride shadow folding", (): void => {
  /** Order field names by their UTF-16 code units, independent of object insertion order. */
  function fieldOrder(a: string, b: string): number {
    return a < b ? -1 : a > b ? 1 : 0;
  }

  const SHADOW: IAutoMovieLightShadow = {
    mapSize: 2048,
    bias: -0.0005,
    normalBias: 0.03,
    near: 0.5,
    far: 120,
  };

  const KEY: IAutoMovieLight = {
    id: "key",
    type: "spot",
    transform: {
      translation: { x: 0, y: 4, z: 2 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      scale: { x: 1, y: 1, z: 1 },
    },
    color: { r: 1, g: 0.96, b: 0.9, a: null, hex: null },
    intensity: 8,
    range: 0,
    coneAngle: 35,
    castShadow: true,
    shadow: SHADOW,
  };

  /**
   * Folding animated light values preserves staged shadow policy.
   *
   * Reconstructing a light must retain unanimated castShadow and shadow fields rather than silently losing them when intensity changes. This test observes the returned records and references, not rendered occlusion.
   *
   * Scenarios:
   *
   * 1. A shadow-casting key whose intensity a clip drives keeps `castShadow` and the
   *    exact staged shadow settings, by identity rather than by copy.
   * 2. A light staged without either keeps both keys absent while its range
   *    changes from 6 to 9. This checks optional-key shape, not serialized bytes
   *    or a content digest.
   * 3. Calling the direct helper with an empty override rebuilds the same staged
   *    field values. Untouched whole-light identity is a shot-resolver contract
   *    tested by test_resolve_shot_lighting, not this direct helper.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls applyLightOverride and checks intensity/cone values, staged shadow reference preservation, optional-key absence and all staged field values under an empty override.
   * @evidence contracts/development/testing.md#independent-expectations A dimmer writes only intensity, so unrelated staged shadow/cone policy remains; absent optional keys stay absent and an empty override preserves authored numerical fields. This is output semantics, not a serialization digest experiment.
   * @evidence contracts/development/common.md#meaningful-documentation Animating intensity retains authored shadow settings. Omitted options stay absent, and a direct empty override retains the original staged values.
   */
  test("folding animated light values preserves staged shadow policy", (): void => {
    const dimmed: IAutoMovieLight = AutoMovieEngineResolve.applyLightOverride(
      KEY,
      { intensity: 2 },
    );
    assert.deepEqual(namedFacts([
        ["dimmed", (): boolean => nclose(dimmed.intensity, 2, 0)],
        ["casts", (): boolean => dimmed.castShadow === true],
        ["sameSettings", (): boolean => dimmed.shadow === SHADOW],
        ["stillSpot", (): boolean => dimmed.type === "spot"],
        [
          "coneKept",
          (): boolean =>
            dimmed.type === "spot" && nclose(dimmed.coneAngle, 35, 0),
        ],
      ]), {
        dimmed: true,
        casts: true,
        sameSettings: true,
        stillSpot: true,
        coneKept: true,
      }, "an animated key keeps casting exactly the shadow it was staged with");

    const legacy: IAutoMovieLight = {
      id: "lamp",
      type: "point",
      transform: KEY.transform,
      color: KEY.color,
      intensity: 1,
      range: 6,
    };
    const folded: IAutoMovieLight = AutoMovieEngineResolve.applyLightOverride(
      legacy,
      { range: 9 },
    );
    assert.deepEqual(Object.keys(folded).sort(fieldOrder), ["color", "id", "intensity", "range", "transform", "type"], "a legacy light gains neither optional key");
    assert.ok(folded.type === "point" && nclose(folded.range, 9, 0), "legacy range override applies");

    const empty: IAutoMovieLight = AutoMovieEngineResolve.applyLightOverride(
      KEY,
      {},
    );
    assert.deepEqual([
        empty.id,
        empty.type,
        empty.castShadow,
        empty.color.a,
        empty.color.hex,
        Object.keys(empty).sort(fieldOrder),
        Object.keys(empty.transform).sort(fieldOrder),
        Object.keys(empty.color).sort(fieldOrder),
        Object.keys(empty.shadow ?? {}).sort(fieldOrder),
        empty.shadow?.mapSize,
      ], [
        KEY.id,
        KEY.type,
        KEY.castShadow,
        KEY.color.a,
        KEY.color.hex,
        Object.keys(KEY).sort(fieldOrder),
        Object.keys(KEY.transform).sort(fieldOrder),
        Object.keys(KEY.color).sort(fieldOrder),
        Object.keys(SHADOW).sort(fieldOrder),
        SHADOW.mapSize,
      ], "empty override retains staged discrete fields and keys");
    assert.deepEqual([
        Object.keys(empty.transform.translation).sort(fieldOrder),
        Object.keys(empty.transform.rotation).sort(fieldOrder),
        Object.keys(empty.transform.scale).sort(fieldOrder),
      ], [
        Object.keys(KEY.transform.translation).sort(fieldOrder),
        Object.keys(KEY.transform.rotation).sort(fieldOrder),
        Object.keys(KEY.transform.scale).sort(fieldOrder),
      ], "empty override retains transform component keys");
    assert.ok(empty.type === "spot" &&
        vclose(empty.transform.translation, KEY.transform.translation, 0) &&
        vclose(empty.transform.scale, KEY.transform.scale, 0) &&
        nclose(empty.transform.rotation.x, KEY.transform.rotation.x, 0) &&
        nclose(empty.transform.rotation.y, KEY.transform.rotation.y, 0) &&
        nclose(empty.transform.rotation.z, KEY.transform.rotation.z, 0) &&
        nclose(empty.transform.rotation.w, KEY.transform.rotation.w, 0) &&
        nclose(empty.color.r, KEY.color.r, 0) &&
        nclose(empty.color.g, KEY.color.g, 0) &&
        nclose(empty.color.b, KEY.color.b, 0) &&
        nclose(empty.intensity, 8, 0) &&
        nclose(empty.range, 0, 0) &&
        nclose(empty.coneAngle, 35, 0) &&
        empty.shadow !== undefined &&
        nclose(empty.shadow.bias!, SHADOW.bias!, 0) &&
        nclose(empty.shadow.normalBias!, SHADOW.normalBias!, 0) &&
        nclose(empty.shadow.near!, SHADOW.near!, 0) &&
        nclose(empty.shadow.far!, SHADOW.far!, 0), "empty override retains all staged numerical fields");
  });
});

describe("AutoMovieEngineResolve.composeScene", (): void => {
  const IDENTITY: IAutoMovieTransform = {
    translation: { x: 0, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 0, w: 1 },
    scale: { x: 1, y: 1, z: 1 },
  };

  function node(id: string, parent: string | null, tx: number): IAutoMovieNode {
    return {
      id,
      name: null,
      parent,
      kind: "group",
      transform: { ...IDENTITY, translation: { x: tx, y: 0, z: 0 } },
      mesh: null,
      camera: null,
      light: null,
      skin: null,
    };
  }

  /** Translation column of a column-major world matrix. */
  function tx(m: number[]): number {
    return m[12]!;
  }

  /**
   * Compose flat nodes into world matrices, resolving and memoizing each parent
   * before its children.
   *
   * Scenarios:
   *
   * 1. A lone root with no overrides composes from its own rest transform: a +1
   *    translation lands at x=1 in the world matrix.
   * 2. A child listed _before_ its parent still composes correctly: the parent is
   *    pulled in on demand, then the later loop iteration over the parent hits
   *    the memo cache. With an override on the child only (parent falls back to
   *    its rest transform), the child's world x is parent(10) + childOverride(2)
   *    = 12.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls composeScene on parent-local nodes and explicit overrides, observing world coefficients and graph refusals rather than checking source arrangement.
   * @evidence contracts/development/testing.md#independent-expectations A root translation gives world x=1, and parent x=10 plus overridden child x=2 gives12 independently of composeScene output; these translation-only examples do not establish rotated/scaled/sheared hierarchies or arbitrary depth/overflow behavior.
   * @evidence contracts/development/common.md#meaningful-documentation An unoverridden root keeps its rest transform. A child listed before its parent still receives the parent's world composition.
   */
  test("compose flat nodes into world matrices, resolving and memoizing each parent before its children", (): void => {
    // 1. lone root, no overrides
    const root: Map<string, number[]> = AutoMovieEngineResolve.composeScene([
      node("r", null, 1),
    ]);
    assert.ok(nclose(tx(root.get("r")!), 1), "root world translation");

    // 2. child-before-parent ordering + override on child only
    const overrides: Map<string, IAutoMovieTransform> = new Map<
      string,
      IAutoMovieTransform
    >([["c", { ...IDENTITY, translation: { x: 2, y: 0, z: 0 } }]]);
    const world: Map<string, number[]> = AutoMovieEngineResolve.composeScene(
      [node("c", "p", 1), node("p", null, 10)],
      overrides,
    );
    assert.ok(nclose(tx(world.get("p")!), 10), "parent world from rest transform");
    assert.ok(nclose(tx(world.get("c")!), 12), "child world = parent rest + child override");
    assert.ok(throwsError(
        (): Map<string, number[]> =>
          AutoMovieEngineResolve.composeScene([
            node("dup", null, 1),
            node("dup", null, 2),
          ]),
        ['node id "dup"', "nodes[1].id"],
      ), "duplicate node ids reject ambiguous graph");
    assert.ok(throwsError(
        (): Map<string, number[]> =>
          AutoMovieEngineResolve.composeScene([node("child", "missing", 1)]),
        ['node "child" references missing parent "missing"', "nodes[0].parent"],
      ), "missing parent rejects dangling graph");
    assert.ok(throwsError(
        (): Map<string, number[]> =>
          AutoMovieEngineResolve.composeScene([
            node("a", "b", 1),
            node("b", "a", 2),
          ]),
        'node parent cycle includes "a"',
      ), "parent cycle rejects recursive graph");
  });
});

describe("AutoMovieEngineResolve.resolveDrivers weights", (): void => {
  function node(id: string): IAutoMovieNode {
    return {
      id,
      name: null,
      parent: null,
      kind: "mesh",
      transform: {
        translation: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
        scale: { x: 1, y: 1, z: 1 },
      },
      mesh: "m",
      camera: null,
      light: null,
      skin: null,
    };
  }

  function weightsChannel(id: string): IAutoMovieChannel {
    return {
      kind: "node",
      node: id,
      path: "weights",
    };
  }

  function driven(over: Partial<IAutoMovieDrivenDriver>): IAutoMovieDrivenDriver {
    return {
      type: "driven",
      output: weightsChannel("k"),
      source: { kind: "pointer", pointer: "/in", valueType: "scalar" },
      inRange: { from: 0, to: 1 },
      outRange: { from: 0.6, to: 1 },
      clamp: false,
      ...over,
    };
  }

  /**
   * A driven scalar may create or replace singleton node weights, which
   * resolveFrame publishes as morph output. Existing multiple weights and TRS
   * channels reject a scalar write rather than losing components.
   *
   * Scenarios:
   *
   * 1. End-to-end: a driven driver writing `node:k:weights` with no sampled weights
   *    creates the scalar channel (exactly as a width-1 clip track would) and
   *    `resolveFrame` folds it into `weights`: the classic corrective-morph
   *    driver works again.
   * 2. A sampled width-1 weights channel is overwritten in place (the driver
   *    replaces the clip's value).
   * 3. Negative twin: sampled three-morph weights refuse the scalar write, naming
   *    the narrowing.
   * 4. Negative twin: a TRS output still rejects with the NaN-poisoning rationale.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Runs resolveDrivers and resolveFrame, observing scalar weights creation/replacement and refusal of narrowing a three-weight channel or writing one scalar into TRS.
   * @evidence contracts/development/testing.md#independent-expectations An absent source uses the authored input `from` endpoint, which maps to outRange.from=0.6; a width-one morph channel can carry that scalar while three-component scale cannot.
   * @evidence contracts/development/common.md#meaningful-documentation An absent or scalar weights sample accepts the driven value through frame resolution. A three-morph sample and a transform channel reject the scalar write.
   */
  test("A driven scalar may create or replace singleton node weights, which resolveFrame publishes as morph output", (): void => {
    // 1. unsampled weights: the driver creates the scalar channel and it folds
    const out: IAutoMovieResolveOutput = AutoMovieEngineResolve.resolveFrame({
      nodes: [node("k")],
      clip: null,
      limits: [],
      drivers: [driven({})],
      seconds: 0,
    });
    assert.ok(out.weights.get("k")?.length === 1 &&
        nclose(out.weights.get("k")![0]!, 0.6, 0), "a driven weights output folds into resolveFrame's weights");

    // 2. sampled width-1 weights are overwritten in place
    const single: Map<string, IAutoMovieSampledChannel> = new Map<
      string,
      IAutoMovieSampledChannel
    >([["node:k:weights", { channel: weightsChannel("k"), value: [0.2] }]]);
    AutoMovieEngineResolve.resolveDrivers(
      [driven({})],
      single,
      new Map([["k", node("k")]]),
    );
    assert.ok(single.get("node:k:weights")!.value.length === 1 &&
        nclose(single.get("node:k:weights")!.value[0]!, 0.6, 0), "a width-1 sampled weights channel takes the driven value");

    // 3. negative twin: multi-morph weights refuse the narrowing write
    const multi: Map<string, IAutoMovieSampledChannel> = new Map<
      string,
      IAutoMovieSampledChannel
    >([
      ["node:k:weights", { channel: weightsChannel("k"), value: [0.2, 0.5, 1] }],
    ]);
    assert.ok(throwsError(
        (): IAutoMovieDriver[] =>
          AutoMovieEngineResolve.resolveDrivers(
            [driven({})],
            multi,
            new Map([["k", node("k")]]),
          ),
        ["node:k:weights", "3 morph targets", "narrow"],
      ), "multi-morph sampled weights refuse a scalar driven write");

    // 4. negative twin: TRS outputs keep the NaN-poisoning ban
    assert.ok(throwsError(
        (): IAutoMovieDriver[] =>
          AutoMovieEngineResolve.resolveDrivers(
            [driven({ output: { kind: "node", node: "k", path: "scale" } })],
            new Map(),
            new Map([["k", node("k")]]),
          ),
        ["driven driver output", "scalar", "scale", "NaN-poison"],
      ), "a TRS output still rejects as non-scalar");
  });
});

describe("AutoMovieEngineResolve.resolveFrame", (): void => {
  const IDENTITY: IAutoMovieTransform = {
    translation: { x: 0, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 0, w: 1 },
    scale: { x: 1, y: 1, z: 1 },
  };

  function node(id: string): IAutoMovieNode {
    return {
      id,
      name: null,
      parent: null,
      kind: "group",
      transform: IDENTITY,
      mesh: null,
      camera: null,
      light: null,
      skin: null,
    };
  }

  function nodeChannel(
    id: string,
    path: "translation" | "rotation" | "scale" | "weights",
  ): IAutoMovieChannel {
    return { kind: "node", node: id, path };
  }

  function track(
    channel: IAutoMovieChannel,
    times: number[],
    values: number[],
  ): IAutoMovieTrack {
    return { channel, times, values, interpolation: "linear" };
  }

  function tx(m: number[]): number {
    return m[12]!;
  }

  /**
   * Resolve a frame through sampling, constraints and composition, including
   * morph weights and a null-clip rest pose.
   *
   * Five nodes exercise translation/rotation, rotation-only, scale-only, morph
   * and static paths. Assertions check world X translation, one scale coefficient
   * and morph values; they do not establish every world coefficient or channel
   * combination.
   *
   * Scenarios:
   *
   * 1. A null clip keeps the translation+rotation node's world x at rest, and no
   *    weights or violations are produced.
   * 2. With the clip, the translation+rotation node animates (translation and
   *    rotation channels present, scale absent → kept from rest), the scale node
   *    animates scale only, and rotation-only/static nodes keep their world x at
   *    rest. Full rotation and rest-scale preservation are not checked here.
   * 3. A channel limit on the translation channel clamps the sampled overshoot
   *    (x=100 → 50) and reports exactly one violation tagged with that channel;
   *    the clamped value flows through to the composed world matrix.
   * 4. A limit on a channel the clip does not animate is skipped (no sample to
   *    clamp), producing no violation.
   * 5. The morph-weights channel populates the weights map for that node only; the
   *    static and TRS nodes never appear in it.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Runs resolveFrame and observes clamped world translation, scale/rest fallback, morph output and original overshoot diagnostics; missing sampled nodes and non-scalar driven outputs must reject.
   * @evidence contracts/development/testing.md#independent-expectations Authored endpoint x=100 exceeds max50, so projection yields world x=50 while reporting actual100; the scale and singleton-weight endpoints are literal input values, independent of resolver output.
   * @evidence contracts/development/common.md#meaningful-documentation Rest and sampled transform frames distinguish the clip path. Limits clamp sampled overshoot, skip a dormant channel and leave the weights map keyed to the authored morph target.
   */
  test("resolve a frame through sampling, constraints and composition, including morph weights and a null-clip rest pose", (): void => {
    const nodes: IAutoMovieNode[] = [
      node("trs"),
      node("rot"),
      node("scl"),
      node("morph"),
      node("static"),
    ];
    const clip: IAutoMovieClip = {
      id: "c",
      name: null,
      duration: 1,
      loop: "none",
      tracks: [
        track(nodeChannel("trs", "translation"), [0, 1], [0, 0, 0, 100, 0, 0]),
        track(nodeChannel("trs", "rotation"), [0, 1], [0, 0, 0, 1, 0, 0, 0, 1]),
        track(nodeChannel("rot", "rotation"), [0, 1], [0, 0, 0, 1, 0, 0, 0, 1]),
        track(nodeChannel("scl", "scale"), [0, 1], [1, 1, 1, 2, 2, 2]),
        track(nodeChannel("morph", "weights"), [0, 1], [0, 1]),
      ],
    };
    const limits: IAutoMovieChannelLimit[] = [
      {
        channel: nodeChannel("trs", "translation"),
        min: null,
        max: [50, null, null],
      },
      // a limit on a channel the clip never animates → skipped
      {
        channel: nodeChannel("ghost", "translation"),
        min: [0, 0, 0],
        max: null,
      },
    ];

    // 1. null clip → rest pose
    const rest: IAutoMovieResolveOutput = AutoMovieEngineResolve.resolveFrame({
      nodes,
      clip: null,
      limits,
      seconds: 1,
    });
    assert.ok(nclose(tx(rest.world.get("trs")!), 0), "null clip leaves node at rest");
    assert.deepEqual(rest.weights.size, 0, "null clip: no weights");
    assert.deepEqual(rest.violations.length, 0, "null clip: no violations");

    // 2-5. resolve the animated frame
    const out: IAutoMovieResolveOutput = AutoMovieEngineResolve.resolveFrame({
      nodes,
      clip,
      limits,
      seconds: 1,
    });

    // 3. translation clamped to 50 and surfaced as one violation
    assert.ok(nclose(tx(out.world.get("trs")!), 50), "translation clamped into the world matrix");
    assert.deepEqual(out.violations.map(
        (
          entry: (typeof out.violations)[number],
        ): { channel: string; component: number; bound: "min" | "max" } => ({
          channel: entry.channel,
          component: entry.component,
          bound: entry.bound,
        }),
      ), [
        {
          channel: "node:trs:translation",
          component: 0,
          bound: "max",
        },
      ], "one violation, tagged with the channel");
    assert.ok(nclose(out.violations[0]!.limit, 50, 0) &&
        nclose(out.violations[0]!.actual, 100, 0), "violation preserves limit and original overshoot");
    assert.deepEqual(Object.keys(out.violations[0]!).sort((a: string, b: string): number =>
        a < b ? -1 : a > b ? 1 : 0,
      ), ["actual", "bound", "channel", "component", "limit"], "violation has only the expected output fields");

    // 2. scale-only node animates scale, keeps rest translation/rotation
    assert.ok(nclose(out.world.get("scl")![0]!, 2), "scale node scaled to 2 on the diagonal");
    // rotation-only node animates rotation, keeps rest translation
    assert.ok(nclose(tx(out.world.get("rot")!), 0), "rotation-only node keeps rest translation");
    // static node keeps rest transform
    assert.ok(nclose(tx(out.world.get("static")!), 0), "static node stays at rest");

    // 5. weights map carries the morph node only
    assert.ok(out.weights.get("morph")?.length === 1 &&
        nclose(out.weights.get("morph")![0]!, 1, 0), "morph weights captured");
    assert.deepEqual(out.weights.has("trs"), false, "trs node not in weights");
    assert.deepEqual(out.weights.has("static"), false, "static node not in weights");

    const ghostClip: IAutoMovieClip = {
      ...clip,
      tracks: [
        track(nodeChannel("ghost", "translation"), [0, 1], [0, 0, 0, 1, 0, 0]),
      ],
    };
    assert.ok(throwsError(
        (): IAutoMovieResolveOutput =>
          AutoMovieEngineResolve.resolveFrame({
            nodes,
            clip: ghostClip,
            limits: [],
            seconds: 0,
          }),
        ['sampled channel "node:ghost:translation"', 'missing node "ghost"'],
      ), "clip channel rejects missing resolve node");

    // a driven output onto a node channel rejects as NON-SCALAR before the
    // missing-node check can even see it (#1055): the ghost-node validator
    // keeps its own pin through the clip-track path above
    const ghostOutput: IAutoMovieDrivenDriver = {
      type: "driven",
      source: { kind: "pointer", pointer: "/input", valueType: "scalar" },
      output: nodeChannel("ghost", "translation"),
      inRange: { from: 0, to: 1 },
      outRange: { from: 0, to: 1 },
      clamp: false,
    };
    assert.ok(throwsError(
        (): IAutoMovieResolveOutput =>
          AutoMovieEngineResolve.resolveFrame({
            nodes,
            clip: null,
            limits: [],
            drivers: [ghostOutput],
            seconds: 0,
          }),
        ["driven driver output", "scalar", 'node "ghost"'],
      ), "driver output rejects a node channel as non-scalar");

    const pointerOutput: IAutoMovieDrivenDriver = {
      ...ghostOutput,
      output: { kind: "pointer", pointer: "/scratch", valueType: "scalar" },
    };
    const pointerOut: IAutoMovieResolveOutput =
      AutoMovieEngineResolve.resolveFrame({
        nodes,
        clip: null,
        limits: [],
        drivers: [pointerOutput],
        seconds: 0,
      });
    assert.deepEqual(pointerOut.violations.length, 0, "pointer driver output does not require a scene node");
  });
});

describe("AutoMovieEngineResolve.resolveFrame drivers", (): void => {
  function node(id: string, x: number): IAutoMovieNode {
    return {
      id,
      name: null,
      parent: null,
      kind: "group",
      transform: {
        translation: { x, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
        scale: { x: 1, y: 1, z: 1 },
      },
      mesh: null,
      camera: null,
      light: null,
      skin: null,
    };
  }

  /**
   * Frame resolution applies value drivers before composition, then applies
   * supported world drivers and returns the remaining descriptors.
   *
   * Scenarios:
   *
   * 1. With no clip, full-influence copying makes node a follow node b's x=5
   *    translation in its world matrix.
   * 2. A twoBone descriptor with only two chain nodes remains deferred because the
   *    analytic solve needs three.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls resolveFrame with a rest-pose copy driver and short twoBone chain, observing the copied translation in world output and one deferred descriptor.
   * @evidence contracts/development/testing.md#independent-expectations Full translation influence copies source x=5; a two-node chain lacks the mid/tip structure required by the analytic three-node solve. The count alone does not assert deferred descriptor identity.
   * @evidence contracts/development/common.md#meaningful-documentation A local copy reaches world composition without a clip. The short two-bone chain remains deferred.
   */
  test("frame resolution applies value drivers before composition, then applies supported world drivers and returns the remaining descriptors", (): void => {
    const nodes: IAutoMovieNode[] = [node("a", 1), node("b", 5)];
    const copy: IAutoMovieCopyDriver = {
      type: "copy",
      owner: "a",
      source: "b",
      translation: true,
      rotation: false,
      scale: false,
      influence: 1,
    };
    const ik: IAutoMovieIKDriver = {
      type: "ik",
      chain: ["a", "b"],
      goal: "b",
      pole: null,
      solver: "twoBone",
      iterations: null,
      influence: 1,
    };

    const out: IAutoMovieResolveOutput = AutoMovieEngineResolve.resolveFrame({
      nodes,
      clip: null,
      limits: [],
      drivers: [copy, ik],
      seconds: 0,
    });

    assert.ok(nclose(out.world.get("a")![12]!, 5), "copy driver reaches the world matrix");
    assert.deepEqual(out.deferredDrivers.length, 1, "ik driver deferred");
  });
});

describe("AutoMovieEngineResolve.resolveFrame profile drivers", (): void => {
  const IDENTITY: IAutoMovieTransform = {
    translation: { x: 0, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 0, w: 1 },
    scale: { x: 1, y: 1, z: 1 },
  };

  function node(
    id: string,
    translation: IAutoMovieVector3 = { x: 0, y: 0, z: 0 },
  ): IAutoMovieNode {
    return {
      id,
      name: null,
      parent: null,
      kind: "group",
      transform: { ...IDENTITY, translation },
      mesh: null,
      camera: null,
      light: null,
      skin: null,
    };
  }

  /** Rotate the prefixed hinge 90° about +Y (quat `(0, sin45, 0, cos45)`). */
  const HINGE_CLIP: IAutoMovieClip = {
    id: "clip",
    name: null,
    duration: 1,
    loop: "none",
    tracks: [
      {
        channel: { kind: "node", node: "actor/hinge", path: "rotation" },
        times: [0],
        values: [0, Math.SQRT1_2, 0, Math.SQRT1_2],
        interpolation: "linear",
      },
    ],
  };

  const COPY_PROFILE: IAutoMovieProfile = {
    id: "mirror-profile",
    name: "mirror",
    drivers: [
      {
        type: "copy",
        owner: "mirror",
        source: "pivot",
        translation: false,
        rotation: true,
        scale: false,
        influence: 1,
      },
    ],
    limits: [],
  };

  const COPY_BINDING: IAutoMovieProfileBinding = {
    profile: "mirror-profile",
    boneMap: { pivot: "hinge", mirror: "handle" },
  };

  const AIM_PROFILE: IAutoMovieProfile = {
    id: "gaze-profile",
    name: "gaze",
    drivers: [
      {
        type: "aim",
        owner: "eye",
        target: "near",
        aimAxis: { x: 1, y: 0, z: 0 },
        upAxis: { x: 0, y: 1, z: 0 },
        worldUp: { x: 0, y: 1, z: 0 },
        influence: 1,
      },
    ],
    limits: [],
  };

  const AIM_BINDING: IAutoMovieProfileBinding = {
    profile: "gaze-profile",
    boneMap: { eye: "eye", near: "posX" },
  };

  /** X-basis column of a column-major world matrix. */
  function basisX(m: number[]): [number, number, number] {
    return [m[0]!, m[1]!, m[2]!];
  }

  /**
   * Bound profile drivers reach prefixed node channels, and directly supplied
   * world drivers apply after profile drivers on the same owner.
   *
   * Scenarios:
   *
   * 1. A profile copy driver, bound with `nodePrefix: "actor/"` onto prefixed nodes,
   *    copies the hinge's 90° rotation onto the handle: both world matrices' X
   *    basis lands at `(0, 0, -1)`.
   * 2. Without the profile the handle stays at rest (X basis `(1, 0, 0)`): the
   *    negative twin proving the profile did it.
   * 3. World-pass precedence: a profile aim driver points the eye's X axis at a +X
   *    target while a direct aim driver on the same owner points it at a −X
   *    target: the direct driver applies after and wins (X basis `(-1, 0, 0)`);
   *    with only the profile aim the X basis stays `(1, 0, 0)` toward +X.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Resolves frames with a prefixed profile rotation-copy driver and profile/direct aim drivers, observing copied X-basis columns, the no-profile rest neighbor and direct aim precedence.
   * @evidence contracts/development/testing.md#independent-expectations A quarter-turn about Y maps X to negative Z, rest leaves X unchanged and literal positive/negative X targets determine aim direction; the later direct aim must win over the profile aim, independently of resolver output.
   * @evidence contracts/development/common.md#meaningful-documentation A bound copy reaches prefixed scene nodes, while omitting the profile leaves rest orientation. A profile aim checks world-pass precedence.
   */
  test("bound profile drivers reach prefixed node channels, and directly supplied world drivers apply after profile drivers on the same owner", (): void => {
    const nodes: IAutoMovieNode[] = [
      node("actor/hinge", { x: 0, y: 1, z: 0 }),
      node("actor/handle"),
    ];
    const driven: IAutoMovieResolveOutput = AutoMovieEngineResolve.resolveFrame({
      nodes,
      clip: HINGE_CLIP,
      limits: [],
      profiles: [
        { profile: COPY_PROFILE, binding: COPY_BINDING, nodePrefix: "actor/" },
      ],
      seconds: 0,
    });
    const hingeX: [number, number, number] = basisX(
      driven.world.get("actor/hinge")!,
    );
    const handleX: [number, number, number] = basisX(
      driven.world.get("actor/handle")!,
    );
    assert.deepEqual(namedFacts([
        ["ncloseHingeX", (): boolean => nclose(hingeX[0], 0)],
        ["ncloseHingeX2", (): boolean => nclose(hingeX[1], 0)],
        ["ncloseHingeX3", (): boolean => nclose(hingeX[2], -1)],
      ]), { ncloseHingeX: true, ncloseHingeX2: true, ncloseHingeX3: true }, "hinge rotated 90° about Y");
    assert.deepEqual(namedFacts([
        ["ncloseHandleX", (): boolean => nclose(handleX[0], 0)],
        ["ncloseHandleX2", (): boolean => nclose(handleX[1], 0)],
        ["ncloseHandleX3", (): boolean => nclose(handleX[2], -1)],
      ]), { ncloseHandleX: true, ncloseHandleX2: true, ncloseHandleX3: true }, "profile copy drove the handle");

    const bare: IAutoMovieResolveOutput = AutoMovieEngineResolve.resolveFrame({
      nodes,
      clip: HINGE_CLIP,
      limits: [],
      seconds: 0,
    });
    const bareHandleX: [number, number, number] = basisX(
      bare.world.get("actor/handle")!,
    );
    assert.deepEqual(namedFacts([
        ["ncloseBareHandleX0", (): boolean => nclose(bareHandleX[0], 1)],
        ["ncloseBareHandleX2", (): boolean => nclose(bareHandleX[2], 0)],
      ]), { ncloseBareHandleX0: true, ncloseBareHandleX2: true }, "without the profile the handle rests");

    const gazeNodes: IAutoMovieNode[] = [
      node("eye"),
      node("posX", { x: 1, y: 0, z: 0 }),
      node("negX", { x: -1, y: 0, z: 0 }),
    ];
    const contested: IAutoMovieResolveOutput =
      AutoMovieEngineResolve.resolveFrame({
        nodes: gazeNodes,
        clip: null,
        limits: [],
        drivers: [
          {
            type: "aim",
            owner: "eye",
            target: "negX",
            aimAxis: { x: 1, y: 0, z: 0 },
            upAxis: { x: 0, y: 1, z: 0 },
            worldUp: { x: 0, y: 1, z: 0 },
            influence: 1,
          },
        ],
        profiles: [{ profile: AIM_PROFILE, binding: AIM_BINDING }],
        seconds: 0,
      });
    const contestedX: [number, number, number] = basisX(
      contested.world.get("eye")!,
    );
    assert.deepEqual(namedFacts([
        ["ncloseContestedX0", (): boolean => nclose(contestedX[0], -1)],
        ["ncloseContestedX2", (): boolean => nclose(contestedX[2], 0)],
      ]), { ncloseContestedX0: true, ncloseContestedX2: true }, "direct aim applies after the profile's and wins");

    const profileOnly: IAutoMovieResolveOutput =
      AutoMovieEngineResolve.resolveFrame({
        nodes: gazeNodes,
        clip: null,
        limits: [],
        profiles: [{ profile: AIM_PROFILE, binding: AIM_BINDING }],
        seconds: 0,
      });
    const profileOnlyX: [number, number, number] = basisX(
      profileOnly.world.get("eye")!,
    );
    assert.deepEqual(namedFacts([
        ["ncloseProfileOnlyX0", (): boolean => nclose(profileOnlyX[0], 1)],
        ["ncloseProfileOnlyX2", (): boolean => nclose(profileOnlyX[2], 0)],
      ]), { ncloseProfileOnlyX0: true, ncloseProfileOnlyX2: true }, "profile aim alone points at +X");
  });
});

describe("AutoMovieEngineResolve.resolveFrame profile limits", (): void => {
  const IDENTITY: IAutoMovieTransform = {
    translation: { x: 0, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 0, w: 1 },
    scale: { x: 1, y: 1, z: 1 },
  };

  function node(id: string): IAutoMovieNode {
    return {
      id,
      name: null,
      parent: null,
      kind: "group",
      transform: IDENTITY,
      mesh: null,
      camera: null,
      light: null,
      skin: null,
    };
  }

  function translation(id: string): IAutoMovieChannel {
    return {
      kind: "node",
      node: id,
      path: "translation",
    };
  }

  function clipTo(x: number): IAutoMovieClip {
    return {
      id: "clip",
      name: null,
      duration: 1,
      loop: "none",
      tracks: [
        {
          channel: translation("slider"),
          times: [0],
          values: [x, 0, 0],
          interpolation: "linear",
        },
      ],
    };
  }

  const PROFILE: IAutoMovieProfile = {
    id: "slider-profile",
    name: "slider",
    drivers: [],
    limits: [
      {
        channel: translation("knob"),
        min: [0, null, null],
        max: [50, null, null],
      },
    ],
  };

  const BINDING: IAutoMovieProfileBinding = {
    profile: "slider-profile",
    boneMap: { knob: "slider" },
  };

  function tx(m: number[]): number {
    return m[12]!;
  }

  /**
   * Bound profile limits clamp sampled channels and report their profile ids;
   * directly supplied limits apply afterward.
   *
   * Scenarios:
   *
   * 1. An overshooting sample (x=100) against the profile's bound limit ([0, 50])
   *    clamps to 50 in the composed world matrix, reporting exactly one violation
   *    tagged `profile: "slider-profile"`.
   * 2. An in-range sample (x=25) passes: no violations, world untouched by the clamp
   *    (the negative twin).
   * 3. A direct limit ([0, 30]) alongside the profile's ([0, 50]) on the same
   *    channel: the value clamps through both (profile first, direct last) to 30,
   *    with two violations in order: the profile-tagged one, then the direct one
   *    carrying no profile tag.
   * 4. Empty and omitted profiles yield the same empty diagnostics and world x
   *    within the existing numerical predicate; full serialized bytes are not
   *    checked.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Runs resolveFrame with semantic profile limits and caller limits, observing concrete world clamps and profile-tagged diagnostics, then compares the empty-profile neighbor with direct resolution.
   * @evidence contracts/development/testing.md#independent-expectations Authored intervals project the sampled translations onto their bounds and direct limits apply afterward; literal semantic/concrete ids determine diagnostic provenance. Empty-profile parity compares two product paths rather than supplying an independent numerical oracle.
   * @evidence contracts/development/common.md#meaningful-documentation Overshooting and in-range samples exercise bound limits. A direct limit changes the outcome, and an empty and an omitted profile produce the same observed frame.
   */
  test("bound profile limits clamp sampled channels and report their profile ids; directly supplied limits apply afterward", (): void => {
    const clamped: IAutoMovieResolveOutput = AutoMovieEngineResolve.resolveFrame({
      nodes: [node("slider")],
      clip: clipTo(100),
      limits: [],
      profiles: [{ profile: PROFILE, binding: BINDING }],
      seconds: 0,
    });
    assert.deepEqual(clamped.violations.length, 1, "one violation");
    assert.deepEqual(clamped.violations[0]!.profile, "slider-profile", "violation tagged with profile id");
    assert.ok(nclose(tx(clamped.world.get("slider")!), 50), "world clamped to the profile bound");

    const inRange: IAutoMovieResolveOutput = AutoMovieEngineResolve.resolveFrame({
      nodes: [node("slider")],
      clip: clipTo(25),
      limits: [],
      profiles: [{ profile: PROFILE, binding: BINDING }],
      seconds: 0,
    });
    assert.deepEqual(inRange.violations.length, 0, "in-range sample passes");
    assert.ok(nclose(tx(inRange.world.get("slider")!), 25), "in-range world unclamped");

    const layered: IAutoMovieResolveOutput = AutoMovieEngineResolve.resolveFrame({
      nodes: [node("slider")],
      clip: clipTo(100),
      limits: [
        {
          channel: translation("slider"),
          min: [0, null, null],
          max: [30, null, null],
        },
      ],
      profiles: [{ profile: PROFILE, binding: BINDING }],
      seconds: 0,
    });
    assert.deepEqual(layered.violations.length, 2, "both limits fire");
    assert.deepEqual(layered.violations[0]!.profile, "slider-profile", "profile-bound limit fires first");
    assert.deepEqual(layered.violations[1]!.profile, undefined, "direct limit carries no profile tag");
    assert.ok(nclose(tx(layered.world.get("slider")!), 30), "direct limit clamps last (final bound 30)");

    const explicit: IAutoMovieResolveOutput = AutoMovieEngineResolve.resolveFrame(
      {
        nodes: [node("slider")],
        clip: clipTo(100),
        limits: [],
        profiles: [],
        seconds: 0,
      },
    );
    const omitted: IAutoMovieResolveOutput = AutoMovieEngineResolve.resolveFrame({
      nodes: [node("slider")],
      clip: clipTo(100),
      limits: [],
      seconds: 0,
    });
    assert.deepEqual([explicit.violations.length, omitted.violations.length], [0, 0], "empty profiles === omitted (violations)");
    assert.ok(nclose(tx(explicit.world.get("slider")!), tx(omitted.world.get("slider")!)), "empty profiles === omitted (world)");
  });
});

describe("AutoMovieEngineResolve.resolveFrame door profile", (): void => {
  const IDENTITY: IAutoMovieTransform = {
    translation: { x: 0, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 0, w: 1 },
    scale: { x: 1, y: 1, z: 1 },
  };

  function node(id: string, parent: string | null = null): IAutoMovieNode {
    return {
      id,
      name: null,
      parent,
      kind: "group",
      transform:
        id === "hinge"
          ? { ...IDENTITY, translation: { x: 0, y: 1, z: 0 } }
          : IDENTITY,
      mesh: null,
      camera: null,
      light: null,
      skin: null,
    };
  }

  const DOOR_NODES: IAutoMovieNode[] = [
    node("door"),
    node("hinge", "door"),
    node("handleMirror"),
  ];

  /** Quat for a rotation of `deg` about +Y. */
  function yQuat(deg: number): [number, number, number, number] {
    const half: number = (deg * Math.PI) / 360;
    return [0, Math.sin(half), 0, Math.cos(half)];
  }

  function doorClip(deg: number): IAutoMovieClip {
    return {
      id: "swing",
      name: null,
      duration: 1,
      loop: "none",
      tracks: [
        {
          channel: { kind: "node", node: "hinge", path: "rotation" },
          times: [0],
          values: [...yQuat(deg)],
          interpolation: "linear",
        },
      ],
    };
  }

  const SIN55: number = Math.sin((55 * Math.PI) / 180);

  const COS55: number = Math.cos((55 * Math.PI) / 180);

  /**
   * A conventional +Y hinge profile caps the tested swing at the 110-degree
   * quaternion corner: x/z are zero, y lies in [0,sin55] and w in [cos55,1]. A
   * copy driver mirrors the sampled hinge rotation onto another node before
   * limits run.
   */
  const DOOR_PROFILE: IAutoMovieProfile = {
    id: "door-profile",
    name: "hinge",
    drivers: [
      {
        type: "copy",
        owner: "mirror",
        source: "pivot",
        translation: false,
        rotation: true,
        scale: false,
        influence: 1,
      },
    ],
    limits: [
      {
        channel: { kind: "node", node: "pivot", path: "rotation" },
        min: [0, 0, 0, COS55],
        max: [0, SIN55, 0, 1],
      },
    ],
  };

  const DOOR_BINDING: IAutoMovieProfileBinding = {
    profile: "door-profile",
    boneMap: { pivot: "hinge", mirror: "handleMirror" },
  };

  function basisX(m: number[]): [number, number, number] {
    return [m[0]!, m[1]!, m[2]!];
  }

  /**
   * Resolve a conventional door profile's admitted and excessive swings, checking
   * bound remapping, profile diagnostics and the copy driver's in-range result.
   * This does not prove that the copied node receives the hinge's later clamp.
   *
   * Scenarios:
   *
   * 1. An in-range 90° swing passes: no violations, the hinge's world X basis lands
   *    at `(0, 0, -1)` under its parent door.
   * 2. The profile's copy driver mirrors the hinge onto the dependent node in the
   *    same frame (same X basis): the declared dependency drives.
   * 3. An over-limit 150° swing clamps to exactly the 110° unit quaternion (the
   *    per-component corner): world X basis `(cos110°, 0, -sin110°)`, with the
   *    y-max and w-min breaches reported as violations tagged `profile:
   *    "door-profile"` on the hinge's rotation channel.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Runs the real frame resolver with a door profile and boneMap, observing allowed swing, copy-driver world orientation and profile-tagged clamping of an excessive swing.
   * @evidence contracts/development/testing.md#independent-expectations Quarter-turn basis mapping gives (0,0,-1); authored quaternion bounds at sin55/cos55 produce the 110-degree corner, whose world X basis follows cosine110/negative sine110 independently of resolver output.
   * @evidence contracts/development/common.md#meaningful-documentation The in-range hinge swing and copied follower reach the expected world axes. A larger swing clamps to the authored 110-degree rotation.
   */
  test("resolve a conventional door profile's admitted and excessive swings, checking bound remapping, profile diagnostics and the copy driver's in-range result", (): void => {
    const open: IAutoMovieResolveOutput = AutoMovieEngineResolve.resolveFrame({
      nodes: DOOR_NODES,
      clip: doorClip(90),
      limits: [],
      profiles: [{ profile: DOOR_PROFILE, binding: DOOR_BINDING }],
      seconds: 0,
    });
    assert.deepEqual(open.violations.length, 0, "90° swing passes");
    const openX: [number, number, number] = basisX(open.world.get("hinge")!);
    assert.deepEqual(namedFacts([
        ["ncloseOpenX", (): boolean => nclose(openX[0], 0)],
        ["ncloseOpenX2", (): boolean => nclose(openX[1], 0)],
        ["ncloseOpenX3", (): boolean => nclose(openX[2], -1)],
      ]), { ncloseOpenX: true, ncloseOpenX2: true, ncloseOpenX3: true }, "hinge world rotated 90°");
    const mirrorX: [number, number, number] = basisX(
      open.world.get("handleMirror")!,
    );
    assert.deepEqual(namedFacts([
        ["ncloseMirrorX0", (): boolean => nclose(mirrorX[0], 0)],
        ["ncloseMirrorX2", (): boolean => nclose(mirrorX[2], -1)],
      ]), { ncloseMirrorX0: true, ncloseMirrorX2: true }, "profile driver mirrors the hinge");

    const slammed: IAutoMovieResolveOutput = AutoMovieEngineResolve.resolveFrame({
      nodes: DOOR_NODES,
      clip: doorClip(150),
      limits: [],
      profiles: [{ profile: DOOR_PROFILE, binding: DOOR_BINDING }],
      seconds: 0,
    });
    assert.deepEqual(slammed.violations.length, 2, "150° swing breaches y-max and w-min");
    for (const violation of slammed.violations) {
      assert.deepEqual(violation.profile, "door-profile", "violation tagged with the door profile");
      assert.deepEqual(violation.channel, "node:hinge:rotation", "violation on the hinge rotation channel");
    }
    const cos110: number = Math.cos((110 * Math.PI) / 180);
    const sin110: number = Math.sin((110 * Math.PI) / 180);
    const slammedX: [number, number, number] = basisX(
      slammed.world.get("hinge")!,
    );
    assert.deepEqual(namedFacts([
        ["ncloseSlammedXCos110", (): boolean => nclose(slammedX[0], cos110)],
        ["ncloseSlammedX", (): boolean => nclose(slammedX[1], 0)],
        ["ncloseSlammedXSin110", (): boolean => nclose(slammedX[2], -sin110)],
      ]), {
        ncloseSlammedXCos110: true,
        ncloseSlammedX: true,
        ncloseSlammedXSin110: true,
      }, "over-swing clamps to exactly 110°");
  });
});

describe("AutoMovieEngineResolve.sceneToNodes prop guards", (): void => {
  function scene(
    placements: ReadonlyArray<readonly [string, string]>,
  ): IAutoMovieScene {
    return {
      id: "scene-pg",
      name: null,
      nodes: placements.map(
        ([id, model]: readonly [string, string]): {
          id: string;
          model: string;
          transform: IAutoMovieTransform;
          motion: null;
          pose: null;
        } => ({
          id,
          model,
          transform: {
            translation: { x: 0, y: 0, z: 0 },
            rotation: { x: 0, y: 0, z: 0, w: 1 },
            scale: { x: 1, y: 1, z: 1 },
          },
          motion: null,
          pose: null,
        }),
      ),
      cameras: [],
      lights: [],
    };
  }

  /**
   * With either registry supplied, each placement must resolve in the model/prop
   * union without contradictory ownership. Omitting both registries permits
   * placement-only lowering.
   *
   * Scenarios:
   *
   * 1. A mixed scene resolves: the door through `props`, the actor through `models`
   *    and both subtrees lower into one graph (the positive twin).
   * 2. An id in both registries throws naming the contradiction.
   * 3. With only `props` supplied, a placement missing from the union throws: the
   *    union rule, not a silent partial lowering.
   * 4. Both registries omitted → placements-only lowering, no throw (the legacy
   *    twin).
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls sceneToNodes with model/prop registries and observes accepted placement/articulation lowering plus refusal of contradictory or missing registry joins.
   * @evidence contracts/development/testing.md#independent-expectations Authored placement.model identifies exactly one source registry, so a duplicate resolution contradicts ownership and an unresolved required reference cannot supply a subtree; expected names come from the existing door fixture.
   * @evidence contracts/development/common.md#meaningful-documentation A mixed prop and model scene resolves both registries. Overlapping IDs and missing references refuse, while omitting both registries preserves placements-only lowering.
   */
  test("with either registry supplied, each placement must resolve in the model/prop union without contradictory ownership", (): void => {
    const door: IAutoMoviePropSpec = createDoorPropSpec();
    const hero: IAutoMovieModel = { ...createModel(), id: "hero" };

    const mixed: IAutoMovieNode[] = AutoMovieEngineResolve.sceneToNodes({
      scene: scene([
        ["frontDoor", "door"],
        ["knight", "hero"],
      ]),
      props: { door },
      models: { hero },
    });
    assert.deepEqual(namedFacts([
        [
          "mixedSomeNode",
          (): boolean =>
            mixed.some(
              (node: IAutoMovieNode): boolean => node.id === "frontDoor/hinge",
            ),
        ],
        [
          "mixedSomeNode2",
          (): boolean =>
            mixed.some(
              (node: IAutoMovieNode): boolean => node.id === "knight/hips",
            ),
        ],
      ]), { mixedSomeNode: true, mixedSomeNode2: true }, "a mixed scene lowers both subtrees into one graph");

    assert.ok(throwsError(
        (): IAutoMovieNode[] =>
          AutoMovieEngineResolve.sceneToNodes({
            scene: scene([["frontDoor", "door"]]),
            props: { door },
            models: { door: { ...createModel(null), id: "door" } },
          }),
        ["BOTH", "door", "frontDoor"],
      ), "an id in both registries throws the contradiction");

    assert.ok(throwsError(
        (): IAutoMovieNode[] =>
          AutoMovieEngineResolve.sceneToNodes({
            scene: scene([
              ["frontDoor", "door"],
              ["knight", "hero"],
            ]),
            props: { door },
          }),
        ["hero", "knight", "scene-pg"],
      ), "a placement outside the union throws");

    assert.deepEqual(AutoMovieEngineResolve.sceneToNodes({
        scene: scene([["frontDoor", "door"]]),
      }).length, 1, "both registries omitted lowers placements only");
  });
});

describe("AutoMovieEngineResolve.sceneToNodes prop lowering", (): void => {
  function placedScene(): IAutoMovieScene {
    return {
      id: "scene-p",
      name: null,
      nodes: [
        {
          id: "frontDoor",
          model: "door",
          transform: {
            translation: { x: 5, y: 0, z: 2 },
            rotation: { x: 0, y: 0, z: 0, w: 1 },
            scale: { x: 1, y: 1, z: 1 },
          },
          motion: null,
          pose: null,
        },
      ],
      cameras: [],
      lights: [],
    };
  }

  /**
   * Lower articulated prop nodes beneath their placement with prefixed ids and
   * parents, checking parent references, hinge translation and node kind. A rigid
   * prop contributes only its placement; articulated cardinality and every copied
   * field are not checked here.
   *
   * Scenarios:
   *
   * 1. The forged door's three joints lower as `frontDoor/root` (parent
   *    `frontDoor`), `frontDoor/hinge` and `frontDoor/handleMirror` (parents
   *    `frontDoor/root`).
   * 2. Transforms carry verbatim (the hinge keeps its authored `(0, 1, 0)` local
   *    translation), and the node kind carries too.
   * 3. A rigid prop (`articulation: null`) lowers only its placement group: the
   *    negative twin of the subtree.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Lowers an existing articulated door prop and rigid neighbor through sceneToNodes, observing prefixed ids, parent references, hinge rest translation/kind and the rigid singleton count; articulated subtree cardinality is not asserted.
   * @evidence contracts/development/testing.md#independent-expectations Literal articulation nodes are rooted beneath their placement and other parent ids take the same prefix; a rigid prop contributes only its placement. Expected ids/counts and offsets are authored fixture facts.
   * @evidence contracts/development/common.md#meaningful-documentation The articulated door creates its named joint hierarchy and keeps local transforms. A rigid prop contributes only its placement root.
   */
  test("lower articulated prop nodes beneath their placement with prefixed ids and parents, checking parent references, hinge translation and node kind", (): void => {
    const base: IAutoMoviePropSpec = createDoorPropSpec();
    // Give the hinge a distinctive local translation so "verbatim" is provable
    // (the fixture's joints are all identity, which any zeroing bug would mimic).
    const spec: {
      articulation: {
        nodes: IAutoMovieNode[];
        profile: IAutoMovieProfile;
        binding: IAutoMovieProfileBinding;
      };
      node: string;
      model: IAutoMovieModel;
      placement?: IAutoMoviePropPlacement;
      modelRef?: string | null;
    } = {
      ...base,
      articulation: {
        ...base.articulation!,
        nodes: base.articulation!.nodes.map(
          (node: IAutoMovieNode): IAutoMovieNode =>
            node.id === "hinge"
              ? {
                  ...node,
                  transform: {
                    ...node.transform,
                    translation: { x: 0, y: 1, z: 0 },
                  },
                }
              : node,
        ),
      },
    };
    const nodes: IAutoMovieNode[] = AutoMovieEngineResolve.sceneToNodes({
      scene: placedScene(),
      props: { door: spec },
    });

    const byId: Map<string, IAutoMovieNode> = new Map(
      nodes.map((node: IAutoMovieNode): [string, IAutoMovieNode] => [
        node.id,
        node,
      ]),
    );
    assert.deepEqual(byId.get("frontDoor/root")?.parent, "frontDoor", "prop root seats under the placement group");
    assert.deepEqual(byId.get("frontDoor/hinge")?.parent, "frontDoor/root", "hinge parent takes the prefix");
    assert.deepEqual(byId.get("frontDoor/handleMirror")?.parent, "frontDoor/root", "mirror parent takes the prefix");

    assert.ok(vclose(byId.get("frontDoor/hinge")!.transform.translation, {
        x: 0,
        y: 1,
        z: 0,
      }), "the hinge transform carries verbatim");
    assert.deepEqual(byId.get("frontDoor/hinge")?.kind, "group", "the node kind carries verbatim");

    const rigid: IAutoMovieNode[] = AutoMovieEngineResolve.sceneToNodes({
      scene: placedScene(),
      props: { door: { ...spec, articulation: null } },
    });
    assert.deepEqual(rigid.length, 1, "a rigid prop lowers only its placement group");
  });
});

describe("AutoMovieEngineResolve.sceneToNodes guards", (): void => {
  function scene(nodeId: string, modelRef: string): IAutoMovieScene {
    return {
      id: "scene-g",
      name: null,
      nodes: [
        {
          id: nodeId,
          model: modelRef,
          transform: {
            translation: { x: 0, y: 0, z: 0 },
            rotation: { x: 0, y: 0, z: 0, w: 1 },
            scale: { x: 1, y: 1, z: 1 },
          },
          motion: null,
          pose: null,
        },
      ],
      cameras: [],
      lights: [],
    };
  }

  /**
   * A supplied model registry must resolve each placement; an omitted registry
   * permits placement-only lowering. ComposeScene rejects duplicated concrete
   * node ids downstream, and independent lowering results must own their
   * synthetic root vectors.
   *
   * Scenarios:
   *
   * 1. Registry omitted → placements-only lowering: no bone subtree, no throw.
   * 2. Registry supplied and the ref resolves → the subtree lowers (the positive
   *    twin of the throw).
   * 3. Registry supplied but the placed model is missing → throws naming the scene,
   *    model, and node.
   * 4. A crafted id collision (a placement literally named like a lowered bone node)
   *    passes the bridge and is rejected by `composeScene` downstream: the
   *    documented division of guard labor.
   * 5. `lowerSkeletonNodes` defaults: no prefix → the bare S1 names, no `rootParent`
   *    → the synthetic root is a graph root (the twin of the bridge paths, which
   *    always pass both).
   * 6. Mutating one returned synthetic root cannot change another lowered root or
   *    later default roots.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls actual sceneToNodes/lowerSkeletonNodes/composeScene; checks registry/namespace refusal and root defaults, then mutates returned root vectors to reject escaped shared private identity storage.
   * @evidence contracts/development/testing.md#independent-expectations Missing registries permit placement-only output, present registries must resolve every model, and duplicate concrete ids are ambiguous. A synthetic motion root starts at zero translation, identity quaternion and unit scale; mutating one owned result must not change independently created results.
   * @evidence contracts/development/common.md#meaningful-documentation Registry presence determines whether skeletons lower and missing references fail. Named collisions, bare defaults and independent synthetic roots exercise identity and ownership.
   */
  test("A supplied model registry must resolve each placement; an omitted registry permits placement-only lowering", (): void => {
    const model: IAutoMovieModel = { ...createModel(), id: "hero" };

    const bare: IAutoMovieNode[] = AutoMovieEngineResolve.sceneToNodes({
      scene: scene("actor", "hero"),
    });
    assert.deepEqual(bare.length, 1, "registry omitted lowers placements only");

    const lowered: IAutoMovieNode[] = AutoMovieEngineResolve.sceneToNodes({
      scene: scene("actor", "hero"),
      models: { hero: model },
    });
    assert.ok(lowered.some((node: IAutoMovieNode): boolean => node.id === "actor/hips"), "resolving ref lowers the subtree");

    assert.ok(throwsError(
        (): IAutoMovieNode[] =>
          AutoMovieEngineResolve.sceneToNodes({
            scene: scene("actor", "ghost"),
            models: { hero: model },
          }),
        ["ghost", "actor", "scene-g"],
      ), "missing model ref throws");

    // A placement literally named like the actor's lowered hip bone node.
    const colliding: IAutoMovieScene = {
      ...scene("actor", "hero"),
      nodes: [
        ...scene("actor", "hero").nodes,
        ...scene("actor/hips", "hero").nodes,
      ],
    };
    const nodes: IAutoMovieNode[] = AutoMovieEngineResolve.sceneToNodes({
      scene: colliding,
      models: { hero: model },
    });
    assert.ok(throwsError(
        (): Map<string, number[]> => AutoMovieEngineResolve.composeScene(nodes),
        ["duplicated"],
      ), "id collisions are rejected downstream by composeScene");

    const defaults: IAutoMovieNode[] = AutoMovieEngineResolve.lowerSkeletonNodes({
      skeleton: model.skeleton!,
    });
    assert.deepEqual(namedFacts([
        [
          "defaultsSomeNode",
          (): boolean =>
            defaults.some(
              (node: IAutoMovieNode): boolean =>
                node.id === "root" && node.parent === null,
            ),
        ],
        [
          "defaultsSomeNode2",
          (): boolean =>
            defaults.some((node: IAutoMovieNode): boolean => node.id === "hips"),
        ],
      ]), { defaultsSomeNode: true, defaultsSomeNode2: true }, "lowerSkeletonNodes defaults to bare names and a graph root");
    const independent: ReturnType<
      typeof AutoMovieEngineResolve.lowerSkeletonNodes
    > = AutoMovieEngineResolve.lowerSkeletonNodes({ skeleton: model.skeleton! });
    defaults[0]!.transform.translation.x = 9;
    defaults[0]!.transform.rotation.w = 0;
    defaults[0]!.transform.scale.y = 7;
    for (const loweredRoots of [
      independent,
      AutoMovieEngineResolve.lowerSkeletonNodes({ skeleton: model.skeleton! }),
    ]) {
      assert.ok(vclose(loweredRoots[0]!.transform.translation, { x: 0, y: 0, z: 0 }, 0) &&
          qclose(
            loweredRoots[0]!.transform.rotation,
            { x: 0, y: 0, z: 0, w: 1 },
            0,
          ) &&
          vclose(loweredRoots[0]!.transform.scale, { x: 1, y: 1, z: 1 }, 0), "root vectors belong to one lowering result");
    }
  });
});

describe("AutoMovieEngineResolve.resolveShotLighting", (): void => {
  const WARM: { r: number; g: number; b: number; a: null; hex: string } = {
    r: 1,
    g: 0.8,
    b: 0.5,
    a: null,
    hex: "#ffcc80",
  };

  const candle: IAutoMovieLight = {
    id: "candleGlow",
    type: "point",
    transform: IDENTITY_TRANSFORM,
    color: WARM,
    intensity: 1.4,
    range: 4,
  };

  const sun: IAutoMovieLight = {
    id: "sun",
    type: "directional",
    transform: IDENTITY_TRANSFORM,
    color: { r: 1, g: 1, b: 1, a: null, hex: null },
    intensity: 3,
  };

  const lamp: IAutoMovieLight = {
    id: "lamp",
    type: "spot",
    transform: IDENTITY_TRANSFORM,
    color: { r: 1, g: 1, b: 1, a: null, hex: null },
    intensity: 2,
    range: 10,
    coneAngle: 40,
  };

  const LIGHTS: IAutoMovieLight[] = [candle, sun, lamp];

  /** A one-track light clip over `channel`, on the beat's three-second clock. */
  function clip(
    id: string,
    channel: IAutoMovieChannel,
    times: number[],
    values: number[],
    interpolation: "step" | "linear" = "step",
  ): IAutoMovieClip {
    return {
      id,
      name: null,
      duration: 3,
      loop: "none",
      tracks: [{ channel, times, values, interpolation }],
    };
  }

  function pointer(
    target: string,
    valueType: AutoMovieChannelValueType,
  ): IAutoMovieChannel {
    return { kind: "pointer", pointer: target, valueType };
  }

  /** A resolved light's falloff range, or `-1` when its kind carries none. */
  function rangeOf(light: IAutoMovieLight): number {
    return light.type === "point" || light.type === "spot" ? light.range : -1;
  }

  /** A resolved light's cone half-angle, or `-1` when it is not a spot. */
  function coneOf(light: IAutoMovieLight): number {
    return light.type === "spot" ? light.coneAngle : -1;
  }

  /** The candle blowout S-03 asked for: warm, then near-black at the cue. */
  const BLOWOUT: IAutoMovieClip = clip(
    "candleOut",
    pointer("/lights/candleGlow/intensity", "scalar"),
    [0, 1.55, 1.6, 3],
    [1.4, 1.4, 0.04, 0.04],
  );

  /** Intensity of one light in a resolved set, by id. */
  function intensityOf(lights: IAutoMovieLight[], id: string): number {
    return lights.find((light: IAutoMovieLight): boolean => light.id === id)!
      .intensity;
  }

  /** Compare array length and finite scalar values with zero absolute tolerance. */
  function sameValues(actual: number[], expected: number[]): boolean {
    return (
      actual.length === expected.length &&
      actual.every((value: number, index: number): boolean =>
        nclose(value, expected[index]!, 0),
      )
    );
  }

  /**
   * Shot-lighting resolution applies authored cue values and preserves
   * unaddressed staged light references.
   *
   * Step interpolation holds the key value from its time until the next key, so
   * the cue instant uses the new value. Linear interpolation at a segment
   * midpoint gives the endpoint mean.
   *
   * Unsupported channels, absent lights and property-kind mismatches must throw
   * rather than silently skipping a track.
   *
   * Scenarios:
   *
   * 1. S-03 realized. The blowout clip evaluates to 1.4 at `t = 0` (the lower
   *    boundary), 1.4 at the key `t = 1.55`, 1.4 at frame 38 of 72 (`38/24`),
   *    0.04 exactly AT the cue `t = 1.6`, 0.04 at frame 39 (`39/24`), and 0.04 at
   *    `t = duration` (the upper boundary). The one-keyframe hold the guide tells
   *    an author to write on the FOLLOWING beat (lighting does not inherit across
   *    a cut the way placement does) reads the same value at every instant.
   * 2. The negative twin the mission requires: a light no clip addresses comes back
   *    by IDENTITY, and so does every light when the shot carries no clips at
   *    all. A film that never changes its light gets the lights it staged,
   *    unchanged.
   * 3. The four authored value properties apply on a kind that carries them: a
   *    linear colour ramp read at its exact midpoint (`(1,0.8,0.5)` → `(0,0,0)`
   *    at `t = 1` of `[0, 2]` is `(0.5, 0.4, 0.25)`), a point light's `range`,
   *    and a spot's `coneAngle`. An animated colour drops the staged `hex` label,
   *    which describes a value the light no longer holds. The three punctual
   *    kinds rebuild with the checked parameters their discriminators carry: a
   *    dimmed directional has no falloff to keep, and a dimmed spot keeps the
   *    range and cone it was staged with rather than losing them to the write.
   * 4. Two tracks on ONE light both land (intensity and range together), so the pass
   *    accumulates per light rather than letting the last track win.
   * 5. Four loud refusals, one per way an artifact can address something the pass
   *    cannot write: a node channel, a pointer that is not a light pointer, a
   *    light the scene does not stage, and `range` on a directional light (a kind
   *    that carries no falloff). Each throws instead of skipping.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Resolves real light clips and observes cue values, untouched reference identity, color/range/cone writes, per-light accumulation and loud refusal of unsupported or absent targets.
   * @evidence contracts/development/testing.md#independent-expectations Authored STEP keys hold1.4 before the1.6-second cue and0.04 from the cue; linear endpoint means give the color midpoint, while untouched staged objects and kind-specific parameters supply identity/preservation expectations.
   * @evidence contracts/development/common.md#meaningful-documentation The cue-time intensity, unchanged unaddressed lights and combined tracks exercise light application. Malformed destinations or values are refused in the authored cases.
   */
  test("Shot-lighting resolution applies authored cue values and preserves unaddressed staged light references", (): void => {
    // 1. S-03, at the instants that decide the beat.
    function at(seconds: number): number {
      return intensityOf(
        readShotLighting({
          lights: LIGHTS,
          clips: [BLOWOUT],
          seconds,
        }),
        "candleGlow",
      );
    }
    assert.ok(sameValues(
        [at(0), at(1.55), at(38 / 24), at(1.6), at(39 / 24), at(3)],
        [1.4, 1.4, 1.4, 0.04, 0.04, 0.04],
      ), "the candle holds warm, then reads dark from the cue instant onward");

    // The hold the guide tells an author to write when a light must STAY changed
    // across a cut: one keyframe, read the same at every instant of the beat.
    const held: IAutoMovieClip = clip(
      "candleStaysOut",
      pointer("/lights/candleGlow/intensity", "scalar"),
      [0],
      [0.04],
    );
    assert.ok(sameValues(
        [0, 1.7, 3].map((seconds: number): number =>
          intensityOf(
            readShotLighting({
              lights: LIGHTS,
              clips: [held],
              seconds,
            }),
            "candleGlow",
          ),
        ),
        [0.04, 0.04, 0.04],
      ), "a one-keyframe track holds its value for the whole beat");

    // 2. the negative twin: untouched lights are the SAME objects.
    const resolved: IAutoMovieLight[] =
      readShotLighting({
        lights: LIGHTS,
        clips: [BLOWOUT],
        seconds: 3,
      });
    assert.deepEqual(namedFacts([
        ["resolvedSun", (): boolean => resolved[1] === sun],
        ["resolvedLamp", (): boolean => resolved[2] === lamp],
        ["resolvedCandle", (): boolean => resolved[0] !== candle],
      ]), { resolvedSun: true, resolvedLamp: true, resolvedCandle: true }, "a light no clip addresses comes back by identity");
    assert.ok(readShotLighting({
        lights: LIGHTS,
        clips: [],
        seconds: 1.7,
      }).every(
        (light: IAutoMovieLight, i: number): boolean => light === LIGHTS[i],
      ), "and a shot with no light clips changes nothing at all");

    // 3. four authored value properties, on kinds that carry them.
    const ramp: IAutoMovieLight = readShotLighting({
      lights: LIGHTS,
      clips: [
        clip(
          "warmToBlack",
          pointer("/lights/candleGlow/color", "vec3"),
          [0, 2],
          [1, 0.8, 0.5, 0, 0, 0],
          "linear",
        ),
      ],
      seconds: 1,
    })[0]!;
    assert.deepEqual(namedFacts([
        ["ncloseRampColor", (): boolean => nclose(ramp.color.r, 0.5)],
        ["ncloseRampColor2", (): boolean => nclose(ramp.color.g, 0.4)],
        ["ncloseRampColor3", (): boolean => nclose(ramp.color.b, 0.25)],
        ["rampColorHex", (): boolean => ramp.color.hex === null],
      ]), {
        ncloseRampColor: true,
        ncloseRampColor2: true,
        ncloseRampColor3: true,
        rampColorHex: true,
      }, "a linear colour ramp reads its midpoint, and drops the stale hex label");
    const widened: IAutoMovieLight[] = readShotLighting(
      {
        lights: LIGHTS,
        clips: [
          clip(
            "candleReach",
            pointer("/lights/candleGlow/range", "scalar"),
            [0, 3],
            [4, 9],
            "linear",
          ),
          clip(
            "lampOpens",
            pointer("/lights/lamp/coneAngle", "scalar"),
            [0, 3],
            [40, 70],
            "linear",
          ),
        ],
        seconds: 3,
      },
    );
    assert.ok(sameValues([rangeOf(widened[0]!), coneOf(widened[2]!)], [9, 70]), "range and coneAngle apply on the kinds that carry them");
    // The directional and spot kinds rebuild, including the one with no falloff at
    // all: a sunset dims the directional light, and a spot dimmed without a cone
    // track keeps the cone it was staged with.
    const dusk: IAutoMovieLight[] = readShotLighting({
      lights: LIGHTS,
      clips: [
        clip(
          "sunset",
          pointer("/lights/sun/intensity", "scalar"),
          [0, 3],
          [3, 0.5],
          "linear",
        ),
        clip(
          "lampDown",
          pointer("/lights/lamp/intensity", "scalar"),
          [0, 3],
          [2, 1],
          "linear",
        ),
      ],
      seconds: 3,
    });
    assert.ok(sameValues(
        [
          dusk[1]!.intensity,
          rangeOf(dusk[1]!),
          dusk[2]!.intensity,
          rangeOf(dusk[2]!),
          coneOf(dusk[2]!),
        ],
        [0.5, -1, 1, 10, 40],
      ), "a directional and a spot rebuild with the parameters their kinds carry");

    // 4. two tracks, one light.
    const both: IAutoMovieLight = readShotLighting({
      lights: LIGHTS,
      clips: [
        BLOWOUT,
        clip(
          "candleReach",
          pointer("/lights/candleGlow/range", "scalar"),
          [0, 3],
          [4, 9],
          "linear",
        ),
      ],
      seconds: 3,
    })[0]!;
    assert.ok(sameValues([both.intensity, rangeOf(both)], [0.04, 9]), "intensity and range both land on the same light");

    // 5. every way to address what the pass cannot write, refused loudly.
    function refusesLightTrack(clips: IAutoMovieClip[], fragment: string): boolean {
      return hasLightRefusal({ lights: LIGHTS, clips, seconds: 1 }, fragment);
    }
    assert.deepEqual(namedFacts([
        [
          "throwsOnClipNodeTrack",
          (): boolean =>
            refusesLightTrack(
              [
                clip(
                  "nodeTrack",
                  { kind: "node", node: "candleGlow", path: "translation" },
                  [0, 3],
                  [0, 0, 0, 1, 0, 0],
                ),
              ],
              "must address /lights/<id>/<property>",
            ),
        ],
        [
          "throwsOnClipMaterialTrack",
          (): boolean =>
            refusesLightTrack(
              [
                clip(
                  "materialTrack",
                  pointer("/materials/2/baseColor", "vec3"),
                  [0, 3],
                  [1, 1, 1, 0, 0, 0],
                ),
              ],
              "must address /lights/<id>/<property>",
            ),
        ],
        [
          "throwsOnClipGhostTrack",
          (): boolean =>
            refusesLightTrack(
              [
                clip(
                  "ghostTrack",
                  pointer("/lights/ghost/intensity", "scalar"),
                  [0, 3],
                  [1, 0],
                ),
              ],
              'addresses missing light "ghost"',
            ),
        ],
        [
          "throwsOnClipSunRange",
          (): boolean =>
            refusesLightTrack(
              [
                clip(
                  "sunRange",
                  pointer("/lights/sun/range", "scalar"),
                  [0, 3],
                  [1, 0],
                ),
              ],
              "which a directional light does not carry",
            ),
        ],
      ]), {
        throwsOnClipNodeTrack: true,
        throwsOnClipMaterialTrack: true,
        throwsOnClipGhostTrack: true,
        throwsOnClipSunRange: true,
      }, "a node channel, a foreign pointer, a missing light, and a kind mismatch all throw");
  });
});

describe("AutoMovieEngineResolve.sceneToNodes", (): void => {
  function T(
    x: number,
    y: number,
    z: number,
    rotY?: { y: number; w: number },
  ): IAutoMovieTransform {
    return {
      translation: { x, y, z },
      rotation:
        rotY === undefined
          ? { x: 0, y: 0, z: 0, w: 1 }
          : { x: 0, y: rotY.y, z: 0, w: rotY.w },
      scale: { x: 1, y: 1, z: 1 },
    };
  }

  /**
   * Lower scene rest structure into placement groups, camera/light payloads and
   * prefixed skeleton subtrees, then play a held pose through clip overrides.
   * Checks cover placement position/rotation, camera/light positions, bone
   * position/rotation parity and the folded root position; full matrix and scale
   * parity are not established.
   *
   * Scenarios:
   *
   * 1. A placement group's world position/rotation match its scene-node transform;
   *    camera and light world positions match authored translations. Full camera,
   *    light and scale parity is not separately checked here.
   * 2. A skeleton-less prop placement lowers no subtree: its group node is the only
   *    node carrying its id prefix.
   * 3. A held pose played as a constant clip (bridged with the placement's
   *    `nodePrefix`) reproduces the specialized path on every bone: world ≡
   *    `placement ∘ resolvePose(pose)` (position and rotation).
   * 4. The actor's synthetic root world position matches `placement ∘ pose.root`
   *    (the fold contract), not the placement alone: the negative twin
   *    distinguishes the two whenever `pose.root` is non-identity.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Lowers existing scene placements/camera/light/skeleton nodes, composes rest worlds and plays a held-pose bridge, observing expected positions/rotations and a nonidentity root fold.
   * @evidence contracts/development/testing.md#independent-expectations Authored scene transforms give rest translations; placement multiplied by specialized resolvePose supplies a parity oracle for held bones, sharing product math rather than an external FK reference. Camera/light assertions here check positions, not every transform coefficient.
   * @evidence contracts/development/common.md#meaningful-documentation The placement group retains its authored world transform. An empty prop group and an articulated pose exercise distinct lowering paths and placement composition.
   */
  test("lower scene rest structure into placement groups, camera/light payloads and prefixed skeleton subtrees, then play a held pose through clip overrides", (): void => {
    const skeleton: IAutoMovieSkeleton = createSkeleton();
    const actorModel: IAutoMovieModel = { ...createModel(skeleton), id: "hero" };
    const propModel: IAutoMovieModel = { ...createModel(null), id: "crate" };
    const scene: IAutoMovieScene = {
      id: "scene-1",
      name: null,
      nodes: [
        {
          id: "actor",
          model: "hero",
          // 90° about +Y at (1, 0, 2).
          transform: T(1, 0, 2, { y: Math.SQRT1_2, w: Math.SQRT1_2 }),
          motion: null,
          pose: null,
        },
        {
          id: "box",
          model: "crate",
          transform: T(-3, 0.5, 0),
          motion: null,
          pose: null,
        },
      ],
      cameras: [
        {
          id: "cam",
          transform: T(0, 1.5, 4),
          fovY: 40,
          near: 0.1,
          far: 100,
          depthPrecision: { minimumDepthBits: 24, maximumStepMeters: 100 },
        },
      ],
      lights: [
        {
          id: "sun",
          type: "directional",
          transform: T(0, 5, 0),
          color: { r: 1, g: 1, b: 1, a: null, hex: null },
          intensity: 1,
        },
      ],
    };
    const models: { hero: IAutoMovieModel; crate: IAutoMovieModel } = {
      hero: actorModel,
      crate: propModel,
    };
    const nodes: IAutoMovieNode[] = AutoMovieEngineResolve.sceneToNodes({
      scene,
      models,
    });

    // 1. rest structure worlds ≡ declared transforms
    const rest: Map<string, number[]> =
      AutoMovieEngineResolve.composeScene(nodes);
    const placement: IAutoMovieTransform = scene.nodes[0]!.transform;
    const placementMatrix: number[] = AutoMovieEngineMatrix4.compose(
      placement.translation,
      placement.rotation,
      placement.scale,
    );
    assert.deepEqual(namedFacts([
        [
          "vcloseMatrix4Position",
          (): boolean =>
            vclose(
              AutoMovieEngineMatrix4.position(rest.get("actor")!),
              placement.translation,
            ),
        ],
        [
          "qcloseMatrix4Decompose",
          (): boolean =>
            qclose(
              AutoMovieEngineMatrix4.decompose(rest.get("actor")!).rotation,
              placement.rotation,
            ),
        ],
      ]), { vcloseMatrix4Position: true, qcloseMatrix4Decompose: true }, "placement group world equals its scene transform");
    assert.ok(vclose(AutoMovieEngineMatrix4.position(rest.get("cam")!), {
        x: 0,
        y: 1.5,
        z: 4,
      }), "camera node world equals the camera transform");
    assert.ok(vclose(AutoMovieEngineMatrix4.position(rest.get("sun")!), {
        x: 0,
        y: 5,
        z: 0,
      }), "light node world equals the light transform");

    // 2. the prop lowers no subtree
    assert.deepEqual(nodes.filter((node: IAutoMovieNode): boolean => node.id.startsWith("box"))
        .length, 1, "skeleton-less prop lowers only its group node");
    assert.deepEqual(namedFacts([
        [
          "nodesSomeNode",
          (): boolean =>
            nodes.some(
              (node: IAutoMovieNode): boolean => node.id === "actor/hips",
            ),
        ],
        [
          "nodesSomeNode2",
          (): boolean =>
            nodes.some(
              (node: IAutoMovieNode): boolean => node.id === "actor/root",
            ),
        ],
      ]), { nodesSomeNode: true, nodesSomeNode2: true }, "the actor lowers its bone subtree under the placement");

    // 3.-4. held pose through the clip path ≡ placement ∘ resolvePose(pose)
    const pose: IAutoMoviePose = makePose(
      [
        joint("leftUpperArm", { flexion: 30, abduction: 45 }),
        joint("leftLowerArm", { flexion: 90 }),
      ],
      T(0.5, 0, 0, { y: Math.SQRT1_2, w: Math.SQRT1_2 }),
    );
    const held: IAutoMovieMotion = makeMotion(
      [keyframe(0, pose), keyframe(1, pose)],
      1,
    );
    const bridge: IAutoMovieMotionClipBridge =
      AutoMovieEngineMotionClip.motionToClip({
        motion: held,
        skeleton,
        nodePrefix: "actor/",
      });
    const world: Map<string, number[]> = AutoMovieEngineResolve.resolveFrame({
      nodes,
      clip: bridge.clip,
      limits: [],
      seconds: 0.5,
    }).world;
    const expected: IAutoMovieResolvedBone[] =
      AutoMovieEngineKinematics.prepareResolvePose(skeleton)(pose);
    let bonesMatch: boolean = true;
    for (const bone of expected) {
      const matrix: number[] | undefined = world.get(`actor/${bone.bone}`);
      if (matrix === undefined) {
        bonesMatch = false;
        break;
      }
      const specialized: number[] = AutoMovieEngineMatrix4.multiply(
        placementMatrix,
        AutoMovieEngineMatrix4.compose(bone.worldPosition, bone.worldRotation, {
          x: 1,
          y: 1,
          z: 1,
        }),
      );
      if (
        !vclose(
          AutoMovieEngineMatrix4.position(matrix),
          AutoMovieEngineMatrix4.position(specialized),
        ) ||
        !qclose(
          AutoMovieEngineMatrix4.decompose(matrix).rotation,
          AutoMovieEngineMatrix4.decompose(specialized).rotation,
        )
      ) {
        bonesMatch = false;
        break;
      }
    }
    assert.ok(bonesMatch, "held pose through the clip path equals placement ∘ resolvePose");

    const rootWorld: number[] = world.get("actor/root")!;
    const folded: number[] = AutoMovieEngineMatrix4.multiply(
      placementMatrix,
      AutoMovieEngineMatrix4.compose(
        pose.root!.translation,
        pose.root!.rotation,
        pose.root!.scale,
      ),
    );
    assert.ok(vclose(
        AutoMovieEngineMatrix4.position(rootWorld),
        AutoMovieEngineMatrix4.position(folded),
      ), "the synthetic root sits at placement ∘ pose.root");
    assert.ok(!vclose(AutoMovieEngineMatrix4.position(rootWorld), placement.translation), "…which differs from the bare placement (the fold is real)");
  });
});

describe("AutoMovieEngineResolve.recompose", (): void => {
  /** Rounding of one matrix product of unit rotations. */
  const ROUNDING: number = 1e-12;

  /** A pure translation. */
  function move(x: number, y: number, z: number): IAutoMovieTransform {
    return {
      translation: { x, y, z },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      scale: { x: 1, y: 1, z: 1 },
    };
  }

  /**
   * `recompose` writes each descendant's world matrix as its parent's world
   * matrix times its own local matrix, walking the children map.
   *
   * Scenarios:
   *
   * 1. A child at (1, 2, 3) of an identity root lands at (1, 2, 3).
   * 2. A grandchild at (0, 1, 0) of that child lands at (1, 3, 3).
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names world composition through a child and a grandchild under an identity root.
   * @evidence contracts/development/testing.md#behavioral-verification Supplies a world map, typed local transforms, and a child index to `recompose`, then reads the updated child and grandchild translation entries.
   * @evidence contracts/development/testing.md#independent-expectations Identity parent plus child offset (1, 2, 3) yields (1, 2, 3). Adding the grandchild's local (0, 1, 0) yields (1, 3, 3), where a traversal that skipped parent accumulation would give (0, 1, 0).
   */
  test("recompose writes each descendant's world matrix as its parent's world matrix times its own local matrix, walking the children map", (): void => {
    const world: Map<string, number[]> = new Map([
      ["root", AutoMovieEngineMatrix4.identity()],
    ]);
    AutoMovieEngineResolve.recompose(
      "root",
      world,
      new Map([
        ["child", move(1, 2, 3)],
        ["grand", move(0, 1, 0)],
      ]),
      new Map([
        ["root", ["child"]],
        ["child", ["grand"]],
      ]),
    );
    const child: number[] = world.get("child")!;
    const grand: number[] = world.get("grand")!;
    assert.ok(nclose(child[12]!, 1, ROUNDING) &&
        nclose(child[13]!, 2, ROUNDING) &&
        nclose(child[14]!, 3, ROUNDING), "child translation");
    assert.ok(nclose(grand[12]!, 1, ROUNDING) &&
        nclose(grand[13]!, 3, ROUNDING) &&
        nclose(grand[14]!, 3, ROUNDING), "grandchild translation");
  });
});

describe("AutoMovieEngineResolve.resolveFrame matrices", (): void => {
  /** Rounding of a few rotations of unit offsets and one interpolation. */
  const ROUNDING: number = 1e-9;

  /** The ball slides 4 m along X in one second, 3 m back along Z. */
  const SLIDE: IAutoMovieClip = {
    id: "slide",
    name: null,
    duration: 1,
    loop: "none",
    tracks: [
      {
        channel: { kind: "node", node: "ball", path: "translation" },
        times: [0, 1],
        values: [0, 0, 3, 4, 0, 3],
        interpolation: "linear",
      },
    ],
  };

  /** The ball's X may not pass 1 m. */
  const CAP: IAutoMovieChannelLimit = {
    channel: { kind: "node", node: "ball", path: "translation" },
    min: null,
    max: [1, null, null],
  };

  /** The world place of a node of a result. */
  function at(result: IAutoMovieResolveOutput, id: string): IAutoMovieVector3 {
    return AutoMovieEngineMatrix4.position(result.world.get(id)!);
  }

  /**
   * `resolveFrame` resolves one frame of a scene: it samples the clip, applies
   * the value drivers and the limits, composes the node hierarchy into world
   * matrices, applies the world drivers and defers the ones it cannot apply.
   *
   * Scenarios, on the arm scene (root -> mid -> tip along +X, goal at (0, 2, 0),
   * ball at (0, 0, 3)):
   *
   * 1. With no clip the world is the scene's own: tip (2, 0, 0), ball (0, 0, 3).
   * 2. The slide clip at 0.5 s puts the ball at (2, 0, 3).
   * 3. With a cap of 1 on the ball's X the ball is at (1, 0, 3) and one violation
   *    names the channel, component 0, the max bound, limit 1 and actual 2.
   * 4. An aim driver turning the root's +X at the goal moves mid to (0, 1, 0) and
   *    tip to (0, 2, 0).
   * 5. A two-bone IK over two nodes is deferred.
   * 6. A clip addressing a node that is not in the scene is refused.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names static, clipped, clamped, aimed, and deferred-chain frames plus an invalid clip target.
   * @evidence contracts/development/testing.md#behavioral-verification Calls `resolveFrame` on the same small typed arm scene with prepared clips, limits, and drivers. It compares world node positions, the whole limit violation, and the deferred short two-bone chain.
   * @evidence contracts/development/testing.md#independent-expectations Two unit links along +X put the tip at (2, 0, 0). Halfway through the slide the ball reaches X 2, then a cap at 1 both moves it to X 1 and records actual 2. Aiming at +Y rotates the unit links to (0, 1, 0) and (0, 2, 0).
   */
  test("resolveFrame resolves one frame of a scene: it samples the clip, applies the value drivers and the limits, composes the node hierarchy into world matrices, applies the world drivers and defers the ones it cannot apply", (): void => {
    const still: IAutoMovieResolveOutput = AutoMovieEngineResolve.resolveFrame({
      nodes: resolveScene(),
      clip: null,
      limits: [],
      seconds: 0,
    });
    assert.ok(vclose(at(still, "tip"), { x: 2, y: 0, z: 0 }, ROUNDING) &&
        vclose(at(still, "ball"), { x: 0, y: 0, z: 3 }, ROUNDING) &&
        still.violations.length === 0, "the scene's own world");
    const slid: IAutoMovieResolveOutput = AutoMovieEngineResolve.resolveFrame({
      nodes: resolveScene(),
      clip: SLIDE,
      limits: [],
      seconds: 0.5,
    });
    assert.ok(vclose(at(slid, "ball"), { x: 2, y: 0, z: 3 }, ROUNDING), "a sampled slide");
    const capped: IAutoMovieResolveOutput = AutoMovieEngineResolve.resolveFrame({
      nodes: resolveScene(),
      clip: SLIDE,
      limits: [CAP],
      seconds: 0.5,
    });
    assert.ok(vclose(at(capped, "ball"), { x: 1, y: 0, z: 3 }, ROUNDING), "a limit clamps the ball");
    assert.deepEqual(capped.violations, [
      {
        channel: "node:ball:translation",
        component: 0,
        bound: "max",
        limit: 1,
        actual: 2,
      },
    ], "and reports the violation");
    const aim: IAutoMovieDriver = {
      type: "aim",
      owner: "root",
      target: "goal",
      aimAxis: { x: 1, y: 0, z: 0 },
      upAxis: { x: 0, y: 0, z: 1 },
      worldUp: { x: 0, y: 0, z: 1 },
      influence: 1,
    };
    const aimed: IAutoMovieResolveOutput = AutoMovieEngineResolve.resolveFrame({
      nodes: resolveScene(),
      clip: null,
      limits: [],
      drivers: [aim],
      seconds: 0,
    });
    assert.ok(vclose(at(aimed, "mid"), { x: 0, y: 1, z: 0 }, ROUNDING) &&
        vclose(at(aimed, "tip"), { x: 0, y: 2, z: 0 }, ROUNDING) &&
        aimed.deferredDrivers.length === 0, "an aim driver");
    const short: IAutoMovieDriver = {
      type: "ik",
      chain: ["mid", "tip"],
      goal: "goal",
      pole: null,
      solver: "twoBone",
      iterations: null,
      influence: 1,
    };
    assert.ok(AutoMovieEngineResolve.resolveFrame({
        nodes: resolveScene(),
        clip: null,
        limits: [],
        drivers: [short],
        seconds: 0,
      }).deferredDrivers[0] === short, "a deferred two-node two-bone chain");
    assert.ok(throwsError(
        (): unknown =>
          AutoMovieEngineResolve.resolveFrame({
            nodes: resolveScene().filter(
              (node: { id: string }): boolean => node.id !== "ball",
            ),
            clip: SLIDE,
            limits: [],
            seconds: 0.5,
          }),
        'missing node "ball"',
      ), "a clip for a node that is not there");
  });
});

describe("AutoMovieEngineResolve.resolveShotLighting transform channels", (): void => {
  /**
   * An offset lamp with nonidentity rotation and nonuniform scale distinguishes
   * retained staged fields from accidental identity defaults.
   */
  const lamp: IAutoMovieLight = {
    id: "lamp",
    type: "spot",
    transform: {
      translation: { x: 2, y: 4, z: 0 },
      rotation: { x: 0, y: 1, z: 0, w: 0 },
      scale: { x: 1.5, y: 0.5, z: 2 },
    },
    color: { r: 1, g: 1, b: 1, a: null, hex: null },
    intensity: 2,
    range: 10,
    coneAngle: 40,
  };

  const sun: IAutoMovieLight = {
    id: "sun",
    type: "directional",
    transform: IDENTITY_TRANSFORM,
    color: { r: 1, g: 1, b: 1, a: null, hex: null },
    intensity: 3,
  };

  const bulb: IAutoMovieLight = {
    id: "bulb",
    type: "point",
    transform: IDENTITY_TRANSFORM,
    color: { r: 1, g: 1, b: 1, a: null, hex: null },
    intensity: 1,
    range: 5,
  };

  const LIGHTS: IAutoMovieLight[] = [lamp, sun, bulb];

  function pointer(
    target: string,
    valueType: AutoMovieChannelValueType,
  ): IAutoMovieChannel {
    return { kind: "pointer", pointer: target, valueType };
  }

  /** A one-track light clip on a four-second beat. */
  function clip(
    id: string,
    channel: IAutoMovieChannel,
    times: number[],
    values: number[],
    interpolation: "step" | "linear" = "linear",
  ): IAutoMovieClip {
    return {
      id,
      name: null,
      duration: 4,
      loop: "none",
      tracks: [{ channel, times, values, interpolation }],
    };
  }

  /** A quaternion as the flat `[x, y, z, w]` a keyframe stores. */
  function keyed(q: IAutoMovieQuaternion): number[] {
    return [q.x, q.y, q.z, q.w];
  }

  /** Rotation of `deg` about world Y, the axis a light swings across a sky on. */
  function aboutY(deg: number): IAutoMovieQuaternion {
    return AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(deg);
  }

  /** The direction a light shines: its local −Z, carried by its rotation. */
  function directionOf(light: IAutoMovieLight): IAutoMovieVector3 {
    return AutoMovieEngineQuaternion.rotateVector(light.transform.rotation, {
      x: 0,
      y: 0,
      z: -1,
    });
  }

  /** Angle in degrees between two unit vectors. */
  function angleBetween(a: IAutoMovieVector3, b: IAutoMovieVector3): number {
    const dot: number = a.x * b.x + a.y * b.y + a.z * b.z;
    return (Math.acos(Math.min(1, Math.max(-1, dot))) * 180) / Math.PI;
  }

  /** One light of a resolved set, by id. */
  function lightOf(lights: IAutoMovieLight[], id: string): IAutoMovieLight {
    return lights.find((light: IAutoMovieLight): boolean => light.id === id)!;
  }

  /** The lamp resolved at `seconds` under `clips`. */
  function lampAt(clips: IAutoMovieClip[], seconds: number): IAutoMovieLight {
    return lightOf(
      readShotLighting({
        lights: LIGHTS,
        clips,
        seconds,
      }),
      "lamp",
    );
  }

  /** A lamp turning a quarter turn about Y across the beat. */
  const SWING: IAutoMovieClip = clip(
    "lampSwings",
    pointer("/lights/lamp/rotation", "quaternion"),
    [0, 4],
    [...keyed(aboutY(0)), ...keyed(aboutY(90))],
  );

  /**
   * Light position and rotation tracks change placement while retaining
   * unaddressed staged values.
   *
   * Existing placement/value tracks accumulate on one light through the
   * shot-lighting pass, and property-kind mismatches must reject.
   *
   * A positive quarter-turn about Y carries local negative Z to negative X, with
   * midpoint direction (-sin45,0,-cos45). Endpoints and the symmetric midpoint
   * also match normalized lerp, so these checks do not independently establish
   * constant angular speed.
   *
   * Scenarios:
   *
   * 1. The declared amount, at two times. A lamp keyed from 0° to 90° about Y faces
   *    `(0, 0, -1)` at the start and `(-1, 0, 0)` at the end — 90° apart, the
   *    amount declared — and passes through exactly 45° at the midpoint.
   * 2. Position travels, and everything the track did not address is left alone: the
   *    lamp keeps the scale it was staged with (a punctual light has no extent,
   *    so scale is deliberately not an axis) and keeps its staged rotation, while
   *    a light whose intensity alone is keyed keeps its staged transform BY
   *    IDENTITY, so nothing downstream can read a re-boxed copy as a move.
   * 3. Position and rotation accumulate onto one light together with the older axes,
   *    since they are entries in the same table and not a second pass.
   * 4. The kind split, refused loudly in both directions: a directional light is
   *    infinitely distant and carries no `position`, a point light radiates every
   *    way and carries no `rotation`. Each throws rather than resolving to
   *    something plausible.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Resolves authored position/rotation tracks and observes transform values, orientation, retained scale/reference ownership and property-kind refusals through the real shot-lighting pass.
   * @evidence contracts/development/testing.md#independent-expectations Linear endpoint arithmetic determines translated positions and sine/cosine of the authored half-angle determines the rotation midpoint; a symmetric midpoint also matches normalized lerp, so this case alone does not distinguish constant speed over the entire arc.
   * @evidence contracts/development/common.md#meaningful-documentation Rotation and position tracks drive the applicable light kinds and accumulate with other properties. Unsupported kind/property combinations refuse.
   */
  test("light position and rotation tracks change placement while retaining unaddressed staged values", (): void => {
    // 1. the declared amount, at two times.
    const start: IAutoMovieVector3 = directionOf(lampAt([SWING], 0));
    const middle: IAutoMovieVector3 = directionOf(lampAt([SWING], 2));
    const end: IAutoMovieVector3 = directionOf(lampAt([SWING], 4));
    assert.deepEqual(namedFacts([
        [
          "startsFacingMinusZ",
          (): boolean => vclose(start, { x: 0, y: 0, z: -1 }),
        ],
        [
          "sweepsHalfwayAtTheMidpoint",
          (): boolean =>
            vclose(middle, {
              x: -Math.SQRT1_2,
              y: 0,
              z: -Math.SQRT1_2,
            }),
        ],
        ["endsFacingMinusX", (): boolean => vclose(end, { x: -1, y: 0, z: 0 })],
        [
          "turnsNinetyDegreesInAll",
          (): boolean => nclose(angleBetween(start, end), 90),
        ],
        [
          "turnsFortyFiveByTheMidpoint",
          (): boolean => nclose(angleBetween(start, middle), 45),
        ],
      ]), {
        startsFacingMinusZ: true,
        sweepsHalfwayAtTheMidpoint: true,
        endsFacingMinusX: true,
        turnsNinetyDegreesInAll: true,
        turnsFortyFiveByTheMidpoint: true,
      }, "a keyed light faces where it was keyed to, and turns by the declared amount");

    // 2. position travels; everything unaddressed is untouched.
    const walked: IAutoMovieLight = lampAt(
      [
        clip(
          "lampWalks",
          pointer("/lights/lamp/position", "vec3"),
          [0, 4],
          [2, 4, 0, 6, 4, -8],
        ),
      ],
      2,
    );
    const dimmed: IAutoMovieLight = lampAt(
      [
        clip(
          "lampDims",
          pointer("/lights/lamp/intensity", "scalar"),
          [0, 4],
          [2, 0.5],
        ),
      ],
      4,
    );
    assert.deepEqual(namedFacts([
        [
          "travelsToTheMidpoint",
          (): boolean =>
            vclose(walked.transform.translation, { x: 4, y: 4, z: -4 }),
        ],
        [
          "keepsStagedRotation",
          (): boolean => vclose(directionOf(walked), { x: 0, y: 0, z: 1 }),
        ],
        [
          "keepsStagedScale",
          (): boolean => vclose(walked.transform.scale, { x: 1.5, y: 0.5, z: 2 }),
        ],
        ["dimmedIsANewLight", (): boolean => dimmed !== lamp],
        [
          "dimmedKeepsTransformByIdentity",
          (): boolean => dimmed.transform === lamp.transform,
        ],
      ]), {
        travelsToTheMidpoint: true,
        keepsStagedRotation: true,
        keepsStagedScale: true,
        dimmedIsANewLight: true,
        dimmedKeepsTransformByIdentity: true,
      }, "a moved light travels, keeps its staged rotation and scale, and an unmoved one keeps its transform by identity");

    // 3. placement accumulates beside the older axes, on one light.
    const both: IAutoMovieLight = lampAt(
      [
        SWING,
        clip(
          "lampWalks",
          pointer("/lights/lamp/position", "vec3"),
          [0, 4],
          [2, 4, 0, 6, 4, -8],
        ),
        clip(
          "lampOpens",
          pointer("/lights/lamp/coneAngle", "scalar"),
          [0, 4],
          [40, 70],
        ),
      ],
      4,
    );
    assert.deepEqual(namedFacts([
        [
          "turned",
          (): boolean => vclose(directionOf(both), { x: -1, y: 0, z: 0 }),
        ],
        [
          "travelled",
          (): boolean =>
            vclose(both.transform.translation, { x: 6, y: 4, z: -8 }),
        ],
        [
          "opened",
          (): boolean => both.type === "spot" && nclose(both.coneAngle, 70),
        ],
      ]), { turned: true, travelled: true, opened: true }, "rotation, position and cone all land on the same light");

    // 4. the kind split, in both directions.
    function refusesLightTrack(clips: IAutoMovieClip[], fragment: string): boolean {
      return hasLightRefusal({ lights: LIGHTS, clips, seconds: 1 }, fragment);
    }
    assert.deepEqual(namedFacts([
        [
          "throwsOnSunPosition",
          (): boolean =>
            refusesLightTrack(
              [
                clip(
                  "sunWalks",
                  pointer("/lights/sun/position", "vec3"),
                  [0, 4],
                  [0, 0, 0, 1, 1, 1],
                ),
              ],
              "which a directional light does not carry",
            ),
        ],
        [
          "throwsOnBulbRotation",
          (): boolean =>
            refusesLightTrack(
              [
                clip(
                  "bulbTurns",
                  pointer("/lights/bulb/rotation", "quaternion"),
                  [0, 4],
                  [...keyed(aboutY(0)), ...keyed(aboutY(90))],
                ),
              ],
              "which a point light does not carry",
            ),
        ],
      ]), { throwsOnSunPosition: true, throwsOnBulbRotation: true }, "a directional light has no position and a point light has no rotation");
  });
});
