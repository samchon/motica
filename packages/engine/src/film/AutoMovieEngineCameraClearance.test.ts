import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  IAutoMovieCamera,
  IAutoMovieCameraClearanceEnvelope,
  IAutoMovieCameraClearanceEvaluation,
  IAutoMovieCameraClearanceFinding,
  IAutoMovieCameraClearanceReport,
  type IAutoMovieCameraDepthPrecisionConstraint,
  IAutoMovieClip,
  IAutoMovieConstraintViolation,
  IAutoMovieModel,
  type IAutoMoviePerformedShot,
  IAutoMovieScene,
  IAutoMovieSceneNode,
  type IAutoMovieStagedSet,
  IAutoMovieSubjectBox,
  IAutoMovieTransform,
  IAutoMovieVector3,
  type IAutoMovieViolationCollector,
} from "@automovie/interface";

import {
  AutoMovieEngineCameraClearance,
  AutoMovieEngineViolationCollector,
} from "../index";

import { namedFacts } from "../internal/test/archetypes/namedFacts";
import {
  assertFilmCameraClearanceArtifacts,
} from "../internal/test/engine/assertFilmCameraClearanceArtifacts";
import {
  assertFilmCameraClearanceDeformation,
} from "../internal/test/engine/assertFilmCameraClearanceDeformation";
import {
  assertFilmCameraClearanceEvaluation,
} from "../internal/test/engine/assertFilmCameraClearanceEvaluation";
import { createModel } from "../internal/test/engine/createModel";
import { createValidMotion } from "../internal/test/engine/createValidMotion";
import type {
  IFilmCameraClearanceAdapterOverrides,
} from "../internal/test/engine/IFilmCameraClearanceAdapterOverrides";
import type {
  IFilmCameraClearanceAdapterResult,
} from "../internal/test/engine/IFilmCameraClearanceAdapterResult";
import type {
  IFilmCameraClearanceBox,
} from "../internal/test/engine/IFilmCameraClearanceBox";
import type {
  IFilmCameraClearanceEvaluationOverrides,
} from "../internal/test/engine/IFilmCameraClearanceEvaluationOverrides";
import type {
  IFilmCameraClearanceSample,
} from "../internal/test/engine/IFilmCameraClearanceSample";
import { test12ValuesClose } from "../internal/test/engine/test12ValuesClose";

function admittedClearance(
  result: ReturnType<typeof AutoMovieEngineCameraClearance.evaluateCameraClearance>,
): IAutoMovieCameraClearanceReport {
  assert.ok(result.success);
  return result.value;
}

describe("AutoMovieEngineCameraClearance.evaluateCameraClearance", (): void => {
  /**
   * Camera clearance answers for its own work only, addresses a coverage take
   * whose camera is not staged, and orders findings the same on every host.
   *
   * Scenarios:
   *
   * 1. A collector that already holds another stage's violation still receives a
   *    clear report for a clear static take, and gains no item.
   * 2. A coverage take naming a camera the scene does not stage is an addressed
   *    violation at that take's camera, not a thrown `TypeError`.
   * 3. Two contacted obstacles whose ids differ in letter case are reported in
   *    UTF-16 code-unit order, which a locale collation reverses.
   * 4. A zero-duration take has one fixed-clock instant. Nonfinite clock input
   *    reports its own field before sampling, including during a zero-duration
   *    take.
   * 5. Adjacent intervals use each part's placed center once per sample. In the
   *    first interval only the rig hits. In the next both parts hit in order.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios name an existing collector finding, an absent staged camera, code-unit order, zero- or invalid-clock behavior, and placement work across adjacent intervals.
   * @evidence contracts/development/testing.md#behavioral-verification The test compiles coverage reports against the prepared scene and checks changes in the collector. It evaluates direct contacts and clock boundary values and compares sample reads, ordered contacts and diagnostic paths.
   * @evidence contracts/development/testing.md#independent-expectations The initial collector item belongs to another stage, so a clear take contributes no finding. The missing camera is known by its absent scene ID. The literal case-differing keys define UTF-16 order independently of locale. Duration zero has one fixed instant. At unit scale the two distinct part centers cross the literal obstacle positions in their respective intervals, requiring one placement per part at each of three samples.
   */
  test("camera clearance answers for its own work only, addresses a coverage take whose camera is not staged, and orders findings the same on every host", (): void => {
    const hero: IAutoMovieCamera = {
      id: "lens",
      transform: {
        translation: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
        scale: { x: 1, y: 1, z: 1 },
      },
      fovY: 40,
      near: 0.1,
      far: 100,
      depthPrecision: { minimumDepthBits: 24, maximumStepMeters: 1 },
      clearance: {
        body: { center: { x: 0, y: 0, z: 0 }, radius: 0.01 },
        parentRig: null,
      },
    };
    const scene: IAutoMovieScene = {
      id: "studio",
      name: null,
      cameras: [hero],
      lights: [],
      nodes: [],
    };
    function compile(
      out: IAutoMovieViolationCollector,
      coverage: Parameters<
        typeof AutoMovieEngineCameraClearance.compileCameraClearanceReports
      >[0]["coverage"] = [],
      duration: number = 1,
      sampleRate: number = 4,
    ): IAutoMovieCameraClearanceReport[] | undefined {
      return AutoMovieEngineCameraClearance.compileCameraClearanceReports({
        scene,
        hero: { camera: hero, motion: null },
        coverage,
        duration,
        motions: {},
        objectMotions: [],
        models: [],
        runtime: { revision: "r", currentRevision: "r", sampleRate },
        out,
      });
    }

    const foreign: IAutoMovieViolationCollector =
      new AutoMovieEngineViolationCollector();
    foreign.push("type", "$input.elsewhere", "an earlier stage's refusal", null);
    const reports: IAutoMovieCameraClearanceReport[] | undefined =
      compile(foreign);
    assert.deepEqual([
        reports?.map(
          (report: IAutoMovieCameraClearanceReport): string => report.status,
        ),
        foreign.items.length,
      ], [["clear"], 1], "a foreign violation does not suppress a clear report");

    const ghost: IAutoMovieViolationCollector =
      new AutoMovieEngineViolationCollector();
    let thrown: boolean = false;
    try {
      compile(ghost, [
        { camera: "ghost-camera", cameraMotion: null, cameraIntent: [] },
      ]);
    } catch {
      thrown = true;
    }
    assert.deepEqual([
        thrown,
        ghost.items.map(
          (item: IAutoMovieConstraintViolation): string => item.path,
        ),
      ], [false, ["$input.coverage[0].camera"]], "an unstaged coverage camera is addressed");
    const instant: IAutoMovieCameraClearanceReport | undefined = compile(
      new AutoMovieEngineViolationCollector(),
      [],
      0,
    )?.[0];
    const badRate: IAutoMovieViolationCollector =
      new AutoMovieEngineViolationCollector();
    assert.ok(instant?.status === "clear" &&
        instant.intervals === 0 &&
        instant.sampleTimes.length === 1 &&
        nclose(instant.sampleTimes[0]!, 0, 0) &&
        compile(badRate, [], 0, Infinity) === undefined &&
        badRate.items.length === 1 &&
        badRate.items[0]?.path === "$input.cameraClearance.sampleRate", "a valid single instant is preserved and an infinite rate is addressed");

    const identity: IAutoMovieTransform = {
      translation: { x: 0, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      scale: { x: 1, y: 1, z: 1 },
    };
    const post: IAutoMovieSubjectBox = {
      min: { x: -1, y: -1, z: -1 },
      max: { x: 1, y: 1, z: 1 },
    };
    type ISample = Parameters<
      typeof AutoMovieEngineCameraClearance.evaluateCameraClearance
    >[0]["samples"][number];
    const evaluation: IAutoMovieCameraClearanceEvaluation = {
      camera: "camera-main",
      envelope: {
        body: { center: { x: 0, y: 0, z: 0 }, radius: 0.1 },
        parentRig: null,
      },
      revision: "r",
      currentRevision: "r",
      sampleRate: 1,
      duration: 1,
      samples: [0, 1].map(
        (time: number): ISample => ({
          time,
          camera: identity,
          obstacles: [
            { node: "a-post", bounds: post },
            { node: "B-post", bounds: post },
          ],
        }),
      ),
    };
    const ordered: IAutoMovieCameraClearanceReport =
      admittedClearance(AutoMovieEngineCameraClearance.evaluateCameraClearance(evaluation));
    assert.deepEqual(ordered.findings.map(
        (finding: IAutoMovieCameraClearanceFinding): string => finding.obstacle,
      ), ["B-post", "a-post"], "findings follow code-unit order");
    function approach(y: number): IAutoMovieCameraClearanceReport {
      return admittedClearance(AutoMovieEngineCameraClearance.evaluateCameraClearance({
        ...evaluation,
        envelope: {
          body: { center: { x: 0, y: 0, z: 0 }, radius: 0.125 },
          parentRig: null,
        },
        samples: [-2, -1.125].map(
          (x: number, time: number): ISample => ({
            time,
            camera: { ...identity, translation: { x, y, z: 0 } },
            obstacles: [{ node: "post", bounds: post }],
          }),
        ),
      }));
    }
    assert.ok(approach(0).findings.length === 1 && approach(1.25).findings.length === 0, "camera endpoint touch counts, and a parallel outside slab misses");

    const centerReads: number[] = [0, 0, 0];
    function pointObstacle(
      node: string,
      point: IAutoMovieVector3,
    ): ISample["obstacles"][number] {
      return { node, bounds: { min: point, max: point } };
    }
    const obstacles: ISample["obstacles"] = [
      pointObstacle("a-post", { x: 1, y: 0, z: 0 }),
      pointObstacle("B-post", { x: 0.5, y: 0, z: 0 }),
      pointObstacle("rig-post", { x: -1, y: 2, z: 0 }),
      pointObstacle("rig-exit-post", { x: 1, y: 2, z: 0 }),
    ];
    const adjacent: IAutoMovieCameraClearanceReport =
      admittedClearance(AutoMovieEngineCameraClearance.evaluateCameraClearance({
        ...evaluation,
        duration: 2,
        envelope: {
          body: { center: { x: 0, y: 0, z: 0 }, radius: 0.125 },
          parentRig: { center: { x: 0, y: 2, z: 0 }, radius: 0.125 },
        },
        samples: [-2, 0, 2].map(
          (x: number, time: number): ISample => ({
            time,
            camera: {
              ...identity,
              translation: {
                get x(): number {
                  centerReads[time] = centerReads[time]! + 1;
                  return x;
                },
                y: 0,
                z: 0,
              },
            },
            obstacles,
          }),
        ),
      }));
    assert.deepEqual(centerReads, [2, 2, 2], "one placement per part and sample");
    assert.deepEqual(adjacent.findings, [
        { part: "parent-rig", obstacle: "rig-post", start: 0, end: 1 },
        { part: "body", obstacle: "B-post", start: 1, end: 2 },
        { part: "body", obstacle: "a-post", start: 1, end: 2 },
        { part: "parent-rig", obstacle: "rig-exit-post", start: 1, end: 2 },
      ], "the reused endpoint keeps each part's contacts in interval order");
    const invalidDuration: ReturnType<typeof AutoMovieEngineCameraClearance.evaluateCameraClearance> =
      AutoMovieEngineCameraClearance.evaluateCameraClearance({ ...evaluation, duration: Infinity });
    const invalidRate: ReturnType<typeof AutoMovieEngineCameraClearance.evaluateCameraClearance> =
      AutoMovieEngineCameraClearance.evaluateCameraClearance({ ...evaluation, sampleRate: Infinity });
    assert.ok(!invalidDuration.success && !invalidRate.success);
    assert.deepEqual([invalidDuration.errors[0]!.path, invalidRate.errors[0]!.path], ["$input.duration", "$input.sampleRate"]);
  });
});

describe("AutoMovieEngineCameraClearance.evaluateCameraClearance", (): void => {
  function identity(
    x: number = 0,
    y: number = 0,
    z: number = 0,
  ): IAutoMovieTransform {
    return {
      translation: { x, y, z },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      scale: { x: 1, y: 1, z: 1 },
    };
  }

  function box(
    center: IAutoMovieVector3,
    half: number = 0.1,
  ): IFilmCameraClearanceBox {
    return {
      min: { x: center.x - half, y: center.y - half, z: center.z - half },
      max: { x: center.x + half, y: center.y + half, z: center.z + half },
    };
  }

  function envelope(
    body: IAutoMovieCameraClearanceEnvelope["body"] = {
      center: { x: 0, y: 0, z: 0 },
      radius: 0.1,
    },
    parentRig: IAutoMovieCameraClearanceEnvelope["parentRig"] = null,
  ): IAutoMovieCameraClearanceEnvelope {
    return { body, parentRig };
  }

  function evaluate(
    over: IFilmCameraClearanceEvaluationOverrides = {},
  ): ReturnType<typeof AutoMovieEngineCameraClearance.evaluateCameraClearance> {
    return AutoMovieEngineCameraClearance.evaluateCameraClearance({
      camera: "camera-main",
      envelope: over.envelope ?? envelope(),
      revision: over.revision ?? "revision-7",
      currentRevision: over.currentRevision ?? "revision-7",
      sampleRate: over.sampleRate ?? 1,
      duration: over.duration ?? 1,
      samples:
        over.samples ??
        [0, 1].map(
          (time: number): IFilmCameraClearanceSample => ({
            time,
            camera: identity(),
            obstacles: [{ node: "wall", bounds: box({ x: 5, y: 0, z: 0 }) }],
          }),
        ),
    });
  }

  function runtimeModels(): IAutoMovieModel[] {
    return [
      { ...createModel(), id: "stickman" },
      { ...createModel(), id: "knightB" },
    ];
  }

  /**
   * Camera body and parent-rig clearance use sampled interval bounds and a
   * current-revision gate over the represented portable geometry.
   *
   * Scenarios:
   *
   * 1. Exact sphere/box boundary contact blocks a static camera.
   * 2. Clear endpoints do not hide a midpoint wall penetration, including an
   *    authored camera key that does not land on the base fixed clock.
   * 3. A parent rig can collide while the camera body remains clear.
   * 4. A moving subject crossing a fixed camera is compared at the same samples.
   * 5. Rotation of an offset envelope carries the conservative arc, not merely its
   *    endpoint chord.
   * 6. A current clear result is publishable while a stale revision is not.
   * 7. Malformed clocks, boxes, duplicate obstacles, and changing identity sets are
   *    refused at the evaluator boundary.
   * 8. The adapter generates a clear report, while a stale geometry snapshot returns
   *    an addressed refusal.
   * 9. A zero-duration public evaluation still detects contact at its single
   *    fixed-clock instant.
   * 10. Artifact validation requires exactly one clear report per declared take, an
   *     exact carried sample plan, and retention of every base-clock instant.
   * 11. An evaluator throw remains addressed even when the thrown value refuses
   *     diagnostic string coercion.
   * 12. Overshooting interpolation and open loop seams are refused rather than
   *     trusted as endpoint-bounded motion.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios identify static, moving and parent-envelope contacts, clearance reporting, revision gates, malformed inputs and the limits on interpolation.
   * @evidence contracts/development/testing.md#behavioral-verification The test evaluates clearance over the supplied camera and obstacle motions. It observes contact intervals, addressed failures and publishability, and runs the compiled report and artifact checks against those represented inputs.
   * @evidence contracts/development/testing.md#independent-expectations The tangency, midpoint wall and rotated offset positions are fixed by the fixture geometry. Matching revision stamps and fixed-clock samples determine report admission independently. The stale and zero-duration cases change only their clock or revision premise.
   */
  test("camera body and parent-rig clearance use sampled interval bounds and a current-revision gate over the represented portable geometry", (): void => {
    assertFilmCameraClearanceEvaluation({
      identity,
      box,
      envelope,
      evaluate,
    });

    const heroCamera: IAutoMovieCamera = {
      id: "lens",
      transform: identity(2, 1.5, 0.35),
      fovY: 40,
      near: 0.1,
      far: 100,
      depthPrecision: { minimumDepthBits: 24, maximumStepMeters: 1 },
      clearance: envelope({ center: { x: 0, y: 0, z: 0 }, radius: 0.01 }),
    };
    const clearStage: IAutoMovieStagedSet = {
      mounts: [],
      scene: {
        id: "studio",
        name: null,
        cameras: [heroCamera],
        lights: [],
        nodes: [
          {
            id: "actor",
            model: "stickman",
            transform: identity(),
            pose: null,
            motion: null,
          },
          {
            id: "observer",
            model: "knightB",
            transform: identity(0, 0, 0.7),
            pose: null,
            motion: null,
          },
        ],
      },
    };
    const cameraMotion: IAutoMovieClip = {
      id: "camera-placement",
      name: null,
      duration: 2,
      loop: "none",
      tracks: [
        {
          channel: { kind: "node", node: heroCamera.id, path: "translation" },
          times: [0, 2],
          values: [2, 1.5, 0.35, 2, 1.5, 0.35],
          interpolation: "linear",
        },
      ],
    };
    const baseAdapterProps: Omit<
      Parameters<typeof AutoMovieEngineCameraClearance.compileCameraClearanceReports>[0],
      "out" | "runtime"
    > & {
      runtime: NonNullable<
        Parameters<
          typeof AutoMovieEngineCameraClearance.compileCameraClearanceReports
        >[0]["runtime"]
      >;
    } = {
      scene: clearStage.scene,
      hero: { camera: heroCamera, motion: cameraMotion },
      coverage: [],
      duration: 2,
      motions: {},
      objectMotions: [],
      models: runtimeModels(),
      runtime: {
        revision: "current",
        currentRevision: "current",
        sampleRate: 24,
      },
    };

    const accepted: IFilmCameraClearanceAdapterResult = inspectAdapter();
    assert.ok(accepted.out.items.length === 0 &&
        accepted.reports?.length === 1 &&
        accepted.reports[0]?.status === "clear" &&
        accepted.reports[0].intervals === 48 &&
        accepted.reports[0].sampleTimes.length === 49, "a current clear take keeps both endpoints and all 48 film intervals");
    const performed: IAutoMoviePerformedShot.IData = {
      plants: [],
      motions: { actor: createValidMotion() },
      shot: {
        id: "studio-take",
        name: null,
        scene: clearStage.scene.id,
        camera: heroCamera.id,
        duration: 2,
        cameraMotion,
        cameraClearance: accepted.reports,
        performances: [],
        objectMotions: [],
      },
    };
    assertFilmCameraClearanceArtifacts({ performed, clearStage });
    function inspectAdapter(
      over: IFilmCameraClearanceAdapterOverrides = {},
    ): IFilmCameraClearanceAdapterResult {
      const out: IAutoMovieViolationCollector =
        new AutoMovieEngineViolationCollector();
      const reports: ReturnType<
        typeof AutoMovieEngineCameraClearance.compileCameraClearanceReports
      > = AutoMovieEngineCameraClearance.compileCameraClearanceReports({
        ...baseAdapterProps,
        ...over,
        out,
      });
      return { reports, out };
    }

    const plainCamera: IAutoMovieCamera = { ...heroCamera, clearance: undefined };
    const plain: IFilmCameraClearanceAdapterResult = inspectAdapter({
      scene: { ...clearStage.scene, cameras: [plainCamera] },
      hero: { camera: plainCamera, motion: performed.shot.cameraMotion },
      runtime: undefined,
    });
    const noRuntime: IFilmCameraClearanceAdapterResult = inspectAdapter({
      runtime: undefined,
    });
    assert.deepEqual([
        [plain.reports, plain.out.items.length],
        [noRuntime.reports, noRuntime.out.items[0]?.path],
      ], [
        [undefined, 0],
        [undefined, "$input.cameraClearance"],
      ], "legacy camera and missing builder authority remain distinct");

    const missingGeometry: IFilmCameraClearanceAdapterResult = inspectAdapter({
      models: [],
    });
    const emptyGeometry: IFilmCameraClearanceAdapterResult = inspectAdapter({
      models: runtimeModels().map(
        (model: IAutoMovieModel): IAutoMovieModel => ({ ...model, parts: [] }),
      ),
    });
    assert.ok([missingGeometry, emptyGeometry].every(
        ({ reports, out }: IFilmCameraClearanceAdapterResult): boolean =>
          reports === undefined &&
          out.items.length === clearStage.scene.nodes.length &&
          out.items.every((item: IAutoMovieConstraintViolation): boolean =>
            item.path.endsWith(".model"),
          ),
      ), "absent and empty obstacle geometry are addressed rather than skipped");

    const propModel: IAutoMovieModel = { ...createModel(null), id: "prop" };
    const sourceNode: IAutoMovieSceneNode = clearStage.scene.nodes[0]!;
    const staticNode: IAutoMovieSceneNode = {
      ...sourceNode,
      id: "static-prop",
      model: "prop",
      transform: identity(20, 20, 20),
    };
    const movingNode: IAutoMovieSceneNode = {
      ...sourceNode,
      id: "moving-prop",
      model: "prop",
      transform: identity(30, 30, 30),
    };
    const alternateCamera: IAutoMovieCamera = { ...heroCamera, id: "cam-alt" };
    const animated: IFilmCameraClearanceAdapterResult = inspectAdapter({
      scene: {
        ...clearStage.scene,
        nodes: [...clearStage.scene.nodes, staticNode, movingNode],
        cameras: [...clearStage.scene.cameras, alternateCamera],
      },
      coverage: [{ camera: "cam-alt", cameraMotion: null, cameraIntent: [] }],
      models: [...runtimeModels(), propModel],
      objectMotions: [
        {
          id: "moving-prop-transform",
          name: null,
          duration: 2,
          loop: "none",
          tracks: [
            {
              channel: {
                kind: "node",
                node: "moving-prop",
                path: "translation",
              },
              times: [0, 2],
              values: [30, 30, 30, 31, 31, 31],
              interpolation: "linear",
            },
            {
              channel: {
                kind: "node",
                node: "moving-prop",
                path: "rotation",
              },
              times: [0, 2],
              values: [0, 0, 0, 1, 0, 0, 1, 0],
              interpolation: "linear",
            },
            {
              channel: {
                kind: "node",
                node: "moving-prop",
                path: "scale",
              },
              times: [0, 2],
              values: [1, 1, 1, 2, 2, 2],
              interpolation: "linear",
            },
          ],
        },
      ],
    });
    assert.ok(animated.out.items.length === 0 &&
        animated.reports?.length === 2 &&
        animated.reports.every(
          (report: IAutoMovieCameraClearanceReport): boolean =>
            report.status === "clear",
        ), "static and moving obstacles share the clock across hero and coverage takes");

    const contact: IAutoMovieVector3 = staticNode.transform.translation;
    const offClockCameraMotion: IAutoMovieClip = {
      id: "off-clock-camera-contact",
      name: null,
      duration: 2,
      loop: "repeat",
      tracks: [
        {
          channel: {
            kind: "node",
            node: heroCamera.id,
            path: "translation",
          },
          times: [0, 1 / 48, 1 / 24, 2],
          values: [
            contact.x + 100,
            contact.y,
            contact.z,
            contact.x,
            contact.y,
            contact.z,
            contact.x + 100,
            contact.y,
            contact.z,
            contact.x + 100,
            contact.y,
            contact.z,
          ],
          interpolation: "linear",
        },
        {
          channel: {
            kind: "node",
            node: heroCamera.id,
            path: "rotation",
          },
          times: [0, 2],
          values: [0, 0, 0, 1, 0, 0, 0, -1],
          interpolation: "linear",
        },
      ],
    };
    const offClockContact: IFilmCameraClearanceAdapterResult = inspectAdapter({
      scene: {
        ...clearStage.scene,
        nodes: [...clearStage.scene.nodes, staticNode],
      },
      hero: { camera: heroCamera, motion: offClockCameraMotion },
      motions: {},
      objectMotions: [],
      models: [...runtimeModels(), propModel],
    });
    assert.ok(offClockContact.reports === undefined &&
        offClockContact.out.items.some(
          (item: IAutoMovieConstraintViolation): boolean =>
            item.path.endsWith(".clearance.body") &&
            item.expected.includes('obstacle "static-prop"'),
        ), "an unaligned camera key refines the builder clock before interval sweep");
    const hostileCoercionMotion: IAutoMovieClip =
      assertFilmCameraClearanceDeformation({
        performed,
        clearStage,
        heroCamera,
        sourceNode,
        movingNode,
        propModel,
        inspectAdapter,
        runtimeModels,
        identity,
        offClockCameraMotion,
        runtime: baseAdapterProps.runtime,
      });

    const rigCamera: IAutoMovieCamera = {
      ...heroCamera,
      clearance: envelope(
        { center: { x: 0, y: 100, z: 0 }, radius: 0.01 },
        { center: { x: 0, y: 0, z: 0 }, radius: 3 },
      ),
    };
    const rigBlocked: IFilmCameraClearanceAdapterResult = inspectAdapter({
      scene: { ...clearStage.scene, cameras: [rigCamera] },
      hero: { camera: rigCamera, motion: performed.shot.cameraMotion },
    });
    assert.ok(rigBlocked.reports === undefined &&
        rigBlocked.out.items.some(
          (item: IAutoMovieConstraintViolation): boolean =>
            item.path.endsWith(".clearance.parentRig") &&
            item.expected.includes("parent-rig"),
        ), "performance addresses a parent-rig contact at its own member");

    const staleBeforeGeometry: IFilmCameraClearanceAdapterResult = inspectAdapter(
      {
        models: [],
        hero: { camera: heroCamera, motion: hostileCoercionMotion },
        runtime: {
          revision: "old",
          currentRevision: "current",
          sampleRate: 24,
        },
      },
    );
    assert.ok(staleBeforeGeometry.reports === undefined &&
        staleBeforeGeometry.out.items.length === 1 &&
        staleBeforeGeometry.out.items[0]?.path ===
          "$input.cameraClearance.currentRevision", "stale revision is addressed before geometry or motion is read");
  });
});

describe("AutoMovieEngineCameraClearance.evaluateAutoMovieCameraDepthPrecision", (): void => {
  const CONSTRAINT: IAutoMovieCameraDepthPrecisionConstraint = {
    minimumDepthBits: 8,
    maximumStepMeters: 20,
  };

  function evaluate(
    overrides: Partial<
      Parameters<
        typeof AutoMovieEngineCameraClearance.evaluateAutoMovieCameraDepthPrecision
      >[0]
    > = {},
  ): ReturnType<
    typeof AutoMovieEngineCameraClearance.evaluateAutoMovieCameraDepthPrecision
  > {
    return AutoMovieEngineCameraClearance.evaluateAutoMovieCameraDepthPrecision({
      camera: "camera-main",
      time: 1.25,
      near: 1,
      far: 101,
      requiredNear: 2,
      requiredFar: 50,
      constraint: CONSTRAINT,
      ...overrides,
    });
  }

  /**
   * Standard fixed-point depth precision reports an addressed far-end cell.
   *
   * Scenarios:
   *
   * 1. An eight-bit 1..101 clip range reports codes 252/253 and the independently
   *    computed 10.198990198990188 metre gap at required far depth 50.
   * 2. Equality with the measured step passes; halving that maximum fails.
   * 3. Either required endpoint outside the clip range is refused.
   * 4. A million-to-one clip ratio exposes a coarse far-end step at 24 bits.
   * 5. Eleven malformed, absent or unmeasurable inputs report invalid status and
   *    null code/step measurements, and serialize with null fields.
   * 6. A required point on the near plane has codes 0/0 and zero step.
   * 7. Repeated input preserves the report; camera and time remain addressed.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios identify the finite depth-cell measurement, tolerance equality, near and far limits, invalid serialized results and stable camera attribution.
   * @evidence contracts/development/testing.md#behavioral-verification The test calls the depth precision evaluator with controlled bit counts and ranges, then reads addressed depth codes, measured steps and pass states across valid and malformed inputs.
   * @evidence contracts/development/testing.md#independent-expectations The independently derived fixed-point projection for 1 to 101 metres and eight bits brackets depth 50 by codes 252 and 253, with step 10.198990198990188 metres. Equality fits the stated maximum and half the step fails. The near plane is an exact code-zero endpoint.
   */
  test("standard fixed-point depth precision reports an addressed far-end cell", (): void => {
    const valid: ReturnType<typeof evaluate> = evaluate();
    assert.deepEqual(namedFacts([
        ["passed", (): boolean => valid.passed],
        ["status", (): boolean => valid.status === "satisfied"],
        [
          "codes",
          (): boolean => valid.lowerCode === 252 && valid.upperCode === 253,
        ],
        [
          "step",
          (): boolean =>
            valid.measuredStepMeters !== null &&
            nclose(valid.measuredStepMeters, 10.198990198990188, 1e-12),
        ],
        ["metric", (): boolean => valid.metric === "maximum-adjacent-depth-step"],
        ["unit", (): boolean => valid.unit === "meters"],
      ]), {
        passed: true,
        status: true,
        codes: true,
        step: true,
        metric: true,
        unit: true,
      }, "hand-computable far-end cell is reported in metres");

    const exact: ReturnType<typeof evaluate> = evaluate({
      constraint: {
        ...CONSTRAINT,
        maximumStepMeters: valid.measuredStepMeters!,
      },
    });
    const below: ReturnType<typeof evaluate> = evaluate({
      constraint: {
        ...CONSTRAINT,
        maximumStepMeters: valid.measuredStepMeters! / 2,
      },
    });
    assert.deepEqual([exact.status, exact.passed, below.status, below.passed], ["satisfied", true, "insufficient-precision", false], "exact threshold passes and the precision negative twin fails");

    const outsideNear: ReturnType<typeof evaluate> = evaluate({
      requiredNear: 0.5,
    });
    const outsideFar: ReturnType<typeof evaluate> = evaluate({
      requiredFar: 102,
    });
    assert.deepEqual([outsideNear.status, outsideFar.status], ["outside-clipping-range", "outside-clipping-range"], "either required-range edge outside the clip range is refused");

    const extreme: ReturnType<typeof evaluate> = evaluate({
      near: 1,
      far: 1_000_000,
      requiredNear: 2,
      requiredFar: 1_000_000,
      constraint: { minimumDepthBits: 24, maximumStepMeters: 1000 },
    });
    assert.ok(extreme.status === "insufficient-precision" &&
        extreme.measuredStepMeters !== null &&
        nclose(extreme.measuredStepMeters, 56251.727617006865, 1e-6), "extreme far-to-near ratio exposes its coarse far-end step");

    const invalid: ReturnType<typeof evaluate>[] = [
      evaluate({ time: -1 }),
      evaluate({ near: 0 }),
      evaluate({ far: 1 }),
      evaluate({ requiredNear: 51, requiredFar: 50 }),
      evaluate({ constraint: { ...CONSTRAINT, minimumDepthBits: 0 } }),
      evaluate({ constraint: { ...CONSTRAINT, minimumDepthBits: 54 } }),
      evaluate({ constraint: { ...CONSTRAINT, minimumDepthBits: 7.5 } }),
      evaluate({ constraint: null }),
      evaluate({ requiredNear: null, requiredFar: null }),
      evaluate({ constraint: { ...CONSTRAINT, maximumStepMeters: 0 } }),
      evaluate({
        near: Number.MIN_VALUE,
        far: 1,
        requiredNear: 1,
        requiredFar: 1,
        constraint: { minimumDepthBits: 53, maximumStepMeters: 1 },
      }),
    ];
    assert.ok(invalid.every(
        (report: ReturnType<typeof evaluate>): boolean =>
          report.status === "invalid" &&
          report.passed === false &&
          report.lowerCode === null &&
          report.upperCode === null &&
          report.measuredStepMeters === null,
      ) &&
        invalid.every((report: ReturnType<typeof evaluate>): boolean =>
          JSON.stringify(report).includes("null"),
        ), "malformed and numerically unmeasurable inputs return serializable invalid reports");

    const nearPoint: ReturnType<typeof evaluate> = evaluate({
      requiredNear: 1,
      requiredFar: 1,
    });
    assert.deepEqual([
        nearPoint.lowerCode,
        nearPoint.upperCode,
        nearPoint.measuredStepMeters !== null &&
          nclose(nearPoint.measuredStepMeters, 0),
      ], [0, 0, true], "a degenerate required point exactly on near owns no preceding cell");

    assert.deepEqual(namedFacts([
        ["same", (): boolean => test12ValuesClose(valid, evaluate())],
        [
          "camera",
          (): boolean => evaluate({ camera: "alternate" }).camera === "alternate",
        ],
        ["time", (): boolean => nclose(evaluate({ time: 2 }).time, 2)],
      ]), { same: true, camera: true, time: true }, "same input is structurally stable while camera and time remain addressed");
  });
});
