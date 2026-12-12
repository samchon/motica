import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  type IAutoMovieActionTarget,
  type IAutoMovieCameraIntent,
  type IAutoMovieClip,
  type IAutoMovieModel,
  type IAutoMoviePerformedShot,
  type IAutoMoviePerformShotProps,
  type IAutoMoviePointLight,
  type IAutoMoviePracticalLightBinding,
  type IAutoMovieSceneNode,
  type IAutoMovieSkeleton,
  type IAutoMovieTrack,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieEngineShot,
  AutoMovieEngineViolationCollector,
} from "../index";
import { createSkeleton } from "../internal/test/archetypes/createSkeleton";
import { createDoorPropSpec } from "../internal/test/engine/createDoorPropSpec";
import { createModel } from "../internal/test/engine/createModel";
import { IDENTITY_TRANSFORM } from "../internal/test/engine/IDENTITY_TRANSFORM";
import {
  performMarkerMotion,
} from "../internal/test/engine/performMarkerMotion";
import { swingClip } from "../internal/test/engine/swingClip";

describe("AutoMovieEngineShot.performShot", (): void => {
  /**
   * A focus pull samples its moving marks on the shot clock.
   *
   * Scenarios:
   * 1. One moving mark and two moving marks read the clip duration equally often.
   *    The marks still sample at different times, including the group centroid.
   * 2. A live resolver can override a mark or change the clip before a fallback.
   * 3. An absent group member still refuses the destination at its own path.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios identify the preparation being shared and distinguish live resolution from fallback and refusal.
   * @evidence contracts/development/testing.md#behavioral-verification Performs a staged shot with a native translation clip and records its duration reads, lens intent, and located violations.
   * @evidence contracts/development/testing.md#independent-expectations At 1/4 and 3/4 seconds x = 4t. The destination averages its marker with an anchor at x = 7, z = -8. If the live resolver sets the final key to x = 12, the marker reaches 9 m at the second mark.
   */
  test("a focus pull samples its moving marks on the shot clock", (): void => {
    let durationReads: number = 0;
    const values: number[] = [0, 0, -4, 4, 0, -4];
    const clip: IAutoMovieClip = {
      id: "slide",
      name: null,
      get duration(): number {
        ++durationReads;
        return 1;
      },
      loop: "none",
      tracks: [
        {
          channel: { kind: "node", node: "marker", path: "translation" },
          times: [0, 1],
          values,
          interpolation: "linear",
        },
      ],
    };
    const marker: IAutoMovieActionTarget = { kind: "node", node: "marker" };
    const group: IAutoMovieActionTarget = {
      kind: "group",
      nodes: ["marker", "anchor"],
    };
    const point: IAutoMovieActionTarget = {
      kind: "point",
      point: { x: 0, y: 0, z: -4 },
    };

    function perform(
      to: IAutoMovieActionTarget,
      targetAt?: IAutoMoviePerformShotProps["targetAt"],
    ): IAutoMoviePerformedShot {
      durationReads = 0;
      return AutoMovieEngineShot.performShot({
        script: {
          logline: "A camera follows two focus marks.",
          theme: "Focus",
          cast: [],
          beats: [
            {
              id: "focus",
              name: "Focus",
              summary: "Read both marks.",
              durationHint: 1,
            },
          ],
        },
        staged: {
          mounts: [],
          scene: {
            id: "studio",
            name: null,
            lights: [],
            cameras: [
              {
                id: "camera",
                transform: IDENTITY_TRANSFORM,
                fovY: 45,
                near: 0.1,
                far: 100,
                depthPrecision: { minimumDepthBits: 24, maximumStepMeters: 1 },
              },
            ],
            nodes: ["marker", "anchor"].map((id): IAutoMovieSceneNode => ({
              id,
              model: id,
              transform: {
                ...IDENTITY_TRANSFORM,
                translation:
                  id === "marker" ? { x: 0, y: 0, z: -4 } : { x: 7, y: 0, z: -8 },
              },
              motion: null,
              pose: null,
            })),
          },
        },
        performance: {
          beat: "focus",
          plan: "Pull focus across the slide.",
          draft: [
            {
              verb: "frame",
              actor: "camera",
              start: 0,
              duration: "auto",
              framing: "medium",
              move: "static",
              on: point,
              focus: marker,
              focusPull: { start: 0.25, duration: 0.5, to },
            },
          ],
          revise: { review: "Keep both marks on the shot clock.", final: null },
          duration: 1,
        },
        synthesize: () => null,
        skeleton: () => null,
        objectMotions: [clip],
        targetAt,
      });
    }

    function intent(result: IAutoMoviePerformedShot): IAutoMovieCameraIntent {
      if (!result.success) throw new Error(JSON.stringify(result.errors));
      assert.ok(result.value !== null);
      return result.value.shot.cameraIntent![0]!;
    }

    const single: IAutoMovieCameraIntent = intent(perform(point));
    const singleReads: number = durationReads;
    const pair: IAutoMovieCameraIntent = intent(perform(group));
    assert.ok(singleReads > 0, "reads the authored clip");
    assert.deepEqual(durationReads, singleReads, "same clip reads for one or two moving marks");
    assert.ok(vclose(single.focusPull!.to, point.point, 1e-12), "literal destination");
    assert.ok(
      nclose(pair.focusPull!.start, 0.25, 1e-12) &&
        nclose(pair.focusPull!.end, 0.75, 1e-12),
      "shot-local mark times",
    );
    assert.ok(vclose(pair.focus!, { x: 1, y: 0, z: -4 }, 1e-12), "marker at start");
    assert.ok(vclose(pair.focusPull!.to, { x: 5, y: 0, z: -6 }, 1e-12), "group at end");

    const override: IAutoMovieCameraIntent = intent(
      perform(group, (target) =>
        target.kind === "group" ? { x: -3, y: 2, z: -7 } : null,
      ),
    );
    assert.ok(vclose(override.focusPull!.to, { x: -3, y: 2, z: -7 }, 1e-12), "live mark wins");
    const changed: IAutoMovieCameraIntent = intent(
      perform(group, (target) => {
        if (target.kind === "group") values[3] = 12;
        return null;
      }),
    );
    assert.ok(vclose(changed.focus!, { x: 1, y: 0, z: -4 }, 1e-12), "first mark kept");
    assert.ok(vclose(changed.focusPull!.to, { x: 8, y: 0, z: -6 }, 1e-12), "fresh fallback after the live callback");

    const missing: IAutoMoviePerformedShot = perform({
      kind: "group",
      nodes: ["marker", "missing"],
    });
    assert.ok(!missing.success &&
        missing.errors.some(
          ({ path }) => path === "$input.draft[0].focusPull.to.nodes[1]",
        ), "missing group member refuses the destination");
  });

  /**
   * A realized shot retains baked attachments and its registered object clips.
   *
   * Scenarios:
   *
   * 1. A tracking marker attached to a keeper contributes its baked clip without any
   *    authored clip.
   * 2. Two registered transforms reach the shot beside that same baked marker,
   *    including the door's lowered hinge.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The numbered cases name the generated marker attachment clip and the two registered object transforms that must share the compiled shot.
   * @evidence contracts/development/testing.md#behavioral-verification The test compiles prepared shot actions, reads its clip payload and compares the marker's baked track and registered door transform with the authored track requests.
   * @evidence contracts/development/testing.md#independent-expectations The declaration supplies an attached marker without a separate clip, so it needs a baked contribution. Each explicitly registered transform remains present beside that clip, and the authored door hinge determines its lowered part identity.
   */
  test("a realized shot retains baked attachments and its registered object clips", (): void => {
    const nodes: IAutoMovieSceneNode[] = ["doorway", "panel"].map(
      (id: string): IAutoMovieSceneNode => ({
        id,
        model: id === "doorway" ? "door" : id,
        transform: IDENTITY_TRANSFORM,
        motion: null,
        pose: null,
      }),
    );
    const clips: IAutoMovieClip[] = [
      swingClip("hinge", "doorway/hinge", 90),
      swingClip("panel", "panel", 45),
    ];
    for (const registered of [[], clips]) {
      const result: IAutoMoviePerformedShot = performMarkerMotion(
        nodes,
        registered,
        [createDoorPropSpec()],
      );
      if (!result.success) assert.fail(JSON.stringify(result.errors));
      assert.ok(result.value !== null);
      const [baked, ...authored]: IAutoMovieClip[] = result.value.shot.objectMotions;
      assert.equal(baked?.id, "attach:tag");
      assert.deepEqual(
        baked.tracks.map(
          (
            track: IAutoMovieClip["tracks"][number],
          ): IAutoMovieClip["tracks"][number]["channel"] => track.channel,
        ),
        [
          { kind: "node", node: "tag", path: "translation" },
          { kind: "node", node: "tag", path: "rotation" },
        ],
      );
      assert.deepEqual(authored, registered);
    }
  });

  /**
   * Practical lights share the preparation of their moving prop in a shot.
   *
   * Scenarios:
   * 1. A second light on the same prop does not reread its clip duration. Both
   *    emitters follow the prop while retaining their own keys and offsets.
   * 2. An already prepared prop still requires explicit samples for a later light.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the shared preparation, separate emitters, and moving-prop refusal.
   * @evidence contracts/development/testing.md#behavioral-verification Performs the same shot with one and two practical bindings, observes a real authored clip accessor, and checks the produced light tracks and binding-specific refusal.
   * @evidence contracts/development/testing.md#independent-expectations The staged prop stands at x = 10 before the motion starts at 1/4, then at x = 2. Each fixed emitter adds its own constant local offset to those positions.
   */
  test("practical lights share the preparation of their moving prop in a shot", (): void => {
    const first: IAutoMoviePracticalLightBinding = {
      id: "near-light",
      light: "near",
      prop: "torch",
      emitter: "tip",
      sampleTimes: [0.5],
    };
    const second: IAutoMoviePracticalLightBinding = {
      id: "far-light",
      light: "far",
      prop: "torch",
      emitter: "base",
      sampleTimes: [0.25, 0.75],
    };
    const near: IAutoMoviePointLight = {
      id: "near",
      type: "point",
      transform: IDENTITY_TRANSFORM,
      color: { r: 1, g: 1, b: 1, a: null, hex: null },
      intensity: 8,
      range: 12,
    };
    const torch: IAutoMovieModel = {
      ...createModel(null),
      affordances: [
        {
          id: "tip",
          kind: "socket",
          extent: null,
          frame: { ...IDENTITY_TRANSFORM, translation: { x: 0, y: 0.5, z: 0 } },
        },
        {
          id: "base",
          kind: "socket",
          extent: null,
          frame: { ...IDENTITY_TRANSFORM, translation: { x: 1, y: 0, z: 0 } },
        },
      ],
    };
    const props: IAutoMoviePerformShotProps = {
      script: {
        logline: "Two lamps follow a torch.",
        theme: "Practical lighting",
        cast: [],
        beats: [
          {
            id: "lighting",
            name: "Lighting",
            summary: "Move both emitters with the torch.",
            durationHint: 1,
          },
        ],
      },
      staged: {
        mounts: [],
        scene: {
          id: "studio",
          name: null,
          lights: [near, { ...near, id: "far" }],
          cameras: [
            {
              id: "camera",
              transform: IDENTITY_TRANSFORM,
              fovY: 45,
              near: 0.1,
              far: 100,
              depthPrecision: { minimumDepthBits: 24, maximumStepMeters: 1 },
            },
          ],
          nodes: [
            {
              id: "torch",
              model: torch.id,
              transform: {
                ...IDENTITY_TRANSFORM,
                translation: { x: 10, y: 0, z: 0 },
              },
              motion: null,
              pose: null,
            },
          ],
        },
      },
      models: [torch],
      performance: {
        beat: "lighting",
        plan: "Keep the camera fixed.",
        draft: [],
        revise: { review: "The torch carries the lamps.", final: null },
        duration: 1,
      },
      synthesize: () => null,
      skeleton: () => null,
    };
    let reads: number = 0;
    const motion: IAutoMovieClip = {
      id: "torch-motion",
      name: null,
      get duration(): number {
        ++reads;
        return 1;
      },
      loop: "none",
      tracks: [
        {
          channel: { kind: "node", node: "torch", path: "translation" },
          times: [0.25, 1],
          values: [2, 0, 0, 2, 0, 0],
          interpolation: "linear",
        },
      ],
    };
    function perform(
      bindings: readonly IAutoMoviePracticalLightBinding[],
    ): IAutoMoviePerformedShot {
      reads = 0;
      return AutoMovieEngineShot.performShot({
        ...props,
        practicalLights: bindings,
        objectMotions: [motion],
      });
    }

    const single: IAutoMoviePerformedShot = perform([first]);
    const singleReads: number = reads;
    const pair: IAutoMoviePerformedShot = perform([first, second]);
    if (!single.success || !pair.success)
      throw new Error(JSON.stringify([single, pair]));
    assert.ok(pair.value !== null);
    assert.ok(singleReads > 0, "the shot reads the authored motion");
    assert.deepEqual(reads, singleReads, "same authored motion reads for one or two emitters");
    const clips: IAutoMovieClip[] = pair.value.shot.lightMotions ?? [];
    assert.deepEqual(clips.map(({ id }) => id), [first.id, second.id], "light order");
    const nearTrack: IAutoMovieTrack = clips[0]!.tracks[0]!;
    const farTrack: IAutoMovieTrack = clips[1]!.tracks[0]!;
    const times = (actual: readonly number[], expected: number[]): boolean =>
      actual.length === expected.length &&
      actual.every((t: number, k: number): boolean =>
        nclose(t, expected[k]!, 1e-12),
      );
    assert.ok(times(nearTrack.times, [0, 0.5, 1]), "near light's times");
    assert.ok(times(farTrack.times, [0, 0.25, 0.75, 1]), "far light's times");
    const nearPositions: number[] = [10, 0.5, 0, 2, 0.5, 0, 2, 0.5, 0];
    const farPositions: number[] = [11, 0, 0, 3, 0, 0, 3, 0, 0, 3, 0, 0];
    assert.ok(nearTrack.values.length === nearPositions.length &&
        farTrack.values.length === farPositions.length &&
        nearTrack.values.every((value, i) => nclose(value, nearPositions[i]!, 1e-12)) &&
        farTrack.values.every((value, i) => nclose(value, farPositions[i]!, 1e-12)), "each light follows its own emitter at its own times");

    const missing: IAutoMoviePerformedShot = perform([
      first,
      { ...second, sampleTimes: undefined },
    ]);
    assert.ok(!missing.success &&
        missing.errors.some(
          ({ path, expected }) =>
            path === "$input.practicalLights[1].sampleTimes" &&
            expected === "practical light sample times are required for a moving prop",
        ), "later binding still requires explicit samples");
  });
});

describe("AutoMovieEngineShot.resolvePerformShotTarget", (): void => {
  /**
   * Positional target admission checks every referenced subject before a live
   * lookup and uses a staged placement when the live lookup returns no point.
   *
   * Scenarios:
   *
   * 1. A camera id and a group containing that camera use staged placements. A live
   *    bone on a staged actor receives its requested shot second.
   * 2. Missing nodes and bones, incomplete groups, and relative directions never
   *    invoke the live lookup.
   * 3. A formation-only group requires a framing request and a staged formation.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios identify live lookups with their shot clock, stage fallback and the incomplete target references that never reach a reader.
   * @evidence contracts/development/testing.md#behavioral-verification The test calls positional target resolution with staged cameras, a moving bone and group forms, using observed reader calls and returned values to check both accepted and refused inputs.
   * @evidence contracts/development/testing.md#independent-expectations The staged records fix which subjects, joints and formations exist. The valid bone receives the requested shot second, while missing or incomplete references cannot yield a live lookup. The fixture enables a formation-only group only for the framing route.
   */
  test("positional target admission checks every referenced subject before a live lookup and uses a staged placement when the live lookup returns no point", (): void => {
    const out: AutoMovieEngineViolationCollector =
      new AutoMovieEngineViolationCollector();
    const liveReads: [IAutoMovieActionTarget["kind"], number][] = [];
    const context: Parameters<
      typeof AutoMovieEngineShot.resolvePerformShotTarget
    >[0] = {
      out,
      nodeIds: new Set<string>(["performer"]),
      nodePositions: new Map<string, IAutoMovieVector3>([
        ["performer", { x: 0, y: 0, z: 0 }],
        ["lens", { x: 2, y: 4, z: 6 }],
      ]),
      formationById: new Map(),
      formationPoints: new Map(),
      skeleton: (): IAutoMovieSkeleton => createSkeleton(),
      hasActorContext: (node: string): boolean => node === "performer",
      targetAt: (
        target: IAutoMovieActionTarget,
        seconds: number,
      ): IAutoMovieVector3 | null => {
        liveReads.push([target.kind, seconds]);
        return target.kind === "bone" ? { x: 1, y: 3, z: 5 } : null;
      },
    };
    const address: string = "$input.draft[0].to";
    function resolve(
      target: IAutoMovieActionTarget,
      formationsFramed: boolean = false,
    ): IAutoMovieVector3 | null {
      return AutoMovieEngineShot.resolvePerformShotTarget(context, {
        target,
        path: address,
        label: "look target",
        subject: "a look target",
        seconds: 0.625,
        formationsFramed,
      });
    }
    assert.deepEqual([
        resolve({ kind: "bone", node: "performer", bone: "leftHand" }),
        resolve({ kind: "node", node: "lens" }),
        resolve({ kind: "group", nodes: ["performer", "lens"] }),
      ], [
        { x: 1, y: 3, z: 5 },
        { x: 2, y: 4, z: 6 },
        { x: 1, y: 2, z: 3 },
      ], "live bone placement, static camera placement and a dyadic group centroid");
    const invalid: IAutoMovieActionTarget[] = [
      { kind: "node", node: "missing" },
      { kind: "bone", node: "lens", bone: "leftHand" },
      { kind: "bone", node: "performer", bone: "rightHand" },
      { kind: "group", nodes: ["performer", "missing"] },
      { kind: "group", nodes: [] },
      { kind: "direction", headingDeg: 90 },
      { kind: "offscreen", edge: "right" },
      { kind: "group", nodes: [], formations: ["ensemble"] },
    ];
    assert.ok(invalid.every(
        (target: IAutoMovieActionTarget): boolean => resolve(target) === null,
      ) &&
        resolve({ kind: "group", nodes: [], formations: ["ensemble"] }, true) ===
          null, "structurally typed but unresolved targets fail before live sampling");
    assert.deepEqual(liveReads, [
        ["bone", 0.625],
        ["node", 0.625],
        ["group", 0.625],
      ], "live lookup reads only admitted targets at the requested second");
    assert.deepEqual(out.items.map(({ path }) => path), [
        address,
        `${address}.node`,
        `${address}.bone`,
        `${address}.nodes[1]`,
        address,
        address,
        address,
        address,
        `${address}.formations[0]`,
      ], "refusals point to their exact source fields");
  });
});

describe("AutoMovieEngineShot.resolveTargetPoint", (): void => {
  /**
   * Positional resolution preserves every authored group member.
   *
   * Scenarios:
   * 1. Node and literal-point targets resolve; an absent node returns null.
   * 2. Complete singleton and multi-member groups return equal-weight centroids.
   * 3. Empty, all-missing and partially missing groups return null, including a missing formation table or formation member.
   * 4. Formations carry one member's weight beside each node, regardless of mass.
   * 5. Large finite same-sign coordinates average without summation overflow.
   * 6. Relative direction/offscreen goals and live bones need other context.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Directly calls resolveTargetPoint and asserts complete-group centroids and null for every missing member; catches silently discarded nodes/formations and overflow of a finite centroid while allowing staged and literal point resolution.
   * @evidence contracts/development/testing.md#independent-expectations Hand-authored x coordinates 1 and 3 average to 2, and adding a formation at 8 yields 4 under equal member weights; identical 1e308 coordinates average to that same finite value without relying on the implementation's accumulation order. Original vclose component tolerance remains; the unit does not check vector alias identity, malformed/nonfinite shape admission or a different accumulation-rounding bound.
   * @evidence contracts/development/common.md#meaningful-documentation Lists the 6 numbered scenarios it runs, each sentence naming the input and the behavior it pins (first: Node and literal-point targets resolve; an absent node returns null.).
   */
  test("positional resolution preserves every authored group member", (): void => {
    const nodes: Map<string, IAutoMovieVector3> = new Map([
      ["a", { x: 1, y: 0, z: 0 }],
      ["b", { x: 3, y: 0, z: 0 }],
    ]);
    function assertPoint(
      title: string,
      actual: IAutoMovieVector3 | null,
      expected: IAutoMovieVector3,
    ): void {
      assert.ok(actual !== null && vclose(actual, expected), title);
    }
    assertPoint(
      "a staged node resolves",
      AutoMovieEngineShot.resolveTargetPoint({ kind: "node", node: "a" }, nodes),
      { x: 1, y: 0, z: 0 },
    );
    assert.equal(AutoMovieEngineShot.resolveTargetPoint({ kind: "node", node: "z" }, nodes), null, "an absent node is unresolved");
    assertPoint(
      "literal coordinates resolve",
      AutoMovieEngineShot.resolveTargetPoint(
        { kind: "point", point: { x: 5, y: 1, z: 5 } },
        nodes,
      ),
      { x: 5, y: 1, z: 5 },
    );
    assertPoint(
      "a singleton keeps its member's position",
      AutoMovieEngineShot.resolveTargetPoint(
        { kind: "group", nodes: ["a"] },
        nodes,
      ),
      { x: 1, y: 0, z: 0 },
    );
    assertPoint(
      "a complete group takes its centroid",
      AutoMovieEngineShot.resolveTargetPoint(
        { kind: "group", nodes: ["a", "b"] },
        nodes,
      ),
      { x: 2, y: 0, z: 0 },
    );
    for (const members of [[], ["z"], ["a", "z"], ["z", "a"]])
      assert.equal(AutoMovieEngineShot.resolveTargetPoint({ kind: "group", nodes: members }, nodes), null, "any absent group member prevents a partial centroid");
    const formations: Map<string, IAutoMovieVector3> = new Map([
      ["mass", { x: 8, y: 0, z: 0 }],
    ]);
    assertPoint(
      "a compact mass has one member's weight",
      AutoMovieEngineShot.resolveTargetPoint(
        { kind: "group", nodes: ["a", "b"], formations: ["mass"] },
        nodes,
        formations,
      ),
      { x: 4, y: 0, z: 0 },
    );
    assertPoint(
      "a formation-only group resolves with its table",
      AutoMovieEngineShot.resolveTargetPoint(
        { kind: "group", nodes: [], formations: ["mass"] },
        nodes,
        formations,
      ),
      { x: 8, y: 0, z: 0 },
    );
    assert.equal(AutoMovieEngineShot.resolveTargetPoint(
        { kind: "group", nodes: ["a"], formations: ["mass"] },
        nodes,
      ), null, "an unavailable formation table cannot drop a member");
    assert.equal(AutoMovieEngineShot.resolveTargetPoint(
        { kind: "group", nodes: ["a"], formations: ["absent"] },
        nodes,
        formations,
      ), null, "a missing formation cannot drop a member");
    const large: Map<string, IAutoMovieVector3> = new Map([
      ["a", { x: 1e308, y: 0, z: 0 }],
      ["b", { x: 1e308, y: 0, z: 0 }],
    ]);
    assertPoint(
      "finite centroids do not overflow a raw sum",
      AutoMovieEngineShot.resolveTargetPoint(
        { kind: "group", nodes: ["a", "b"] },
        large,
      ),
      { x: 1e308, y: 0, z: 0 },
    );
    assert.equal(AutoMovieEngineShot.resolveTargetPoint(
        { kind: "direction", headingDeg: 90 },
        nodes,
      ), null, "direction needs facing context");
    assert.equal(AutoMovieEngineShot.resolveTargetPoint(
        { kind: "offscreen", edge: "left" },
        nodes,
      ), null, "offscreen needs camera context");
    assert.equal(AutoMovieEngineShot.resolveTargetPoint(
        { kind: "bone", node: "a", bone: "leftHand" },
        nodes,
      ), null, "bone needs live rig context");
  });
});
